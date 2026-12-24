/**
 * Plays a real shortage on BNB testnet with three wallets: everyone wants out, half the money is locked, and each wallet
 * is paid the same share. Safe to stop and start again: it reads the chain and goes on from there.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { erc20Abi, formatEther, formatUnits, isAddressEqual, parseAbi, zeroHash, type Address } from 'viem'
import { councilAbi, fundAbi } from '../../web/src/fund/abi.ts'
import { openChain } from './fund.ts'
import { LIVE_FUND, PUBLIC_RPC } from './options.ts'
import { openPrivacy } from './private.ts'
import { gasPriceNow, NotEnoughGas, send, type Call, type Client, type Wallet } from './send.ts'
import { cost, JOIN_USDC, LOCK_USDC, neededNow, remaining, tell, type Actor, type Helper, type State, type Step, type StepName } from './shortage-plan.ts'
import { reason, say, unlock } from './terminal.ts'
import { threeAccounts } from './wallets.ts'

const PRIVATE_USDC: Address = '0xbD875FBC6048461f703691793049Da082CeF9e78'
const PUBLIC_USDC: Address = '0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC'
const EVERYTHING = 2n ** 64n - 1n
const ALLOW_SECONDS = 30 * 24 * 60 * 60
const READ_TIME_LIMIT = 90_000
const LONGEST_NAP = 10 * 60
const mintAbi = parseAbi(['function mint(address to, uint256 amount)'])
const privateAbi = parseAbi([
  'function wrap(address to, uint256 amount) returns (bytes32)',
  'function setOperator(address operator, uint48 until)',
  'function isOperator(address holder, address spender) view returns (bool)',
  'function confidentialBalanceOf(address account) view returns (bytes32)',
])

type Diary = { fund: Address; council: Address; firstRound: number; locksBefore: number; transactions: { what: string; hash: string; step: StepName; by: Actor }[] }

const { values: options } = parseArgs({
  options: {
    account: { type: 'string' },
    send: { type: 'boolean', default: false },
    'no-wait': { type: 'boolean', default: false },
    restart: { type: 'boolean', default: false },
    fund: { type: 'string', default: LIVE_FUND },
    rpc: { type: 'string', default: PUBLIC_RPC },
  },
})
const FUND = options.fund as Address
const fund = { address: FUND, abi: fundAbi } as const
const token = { address: PRIVATE_USDC, abi: privateAbi } as const
const folder = join(homedir(), '.parivault')
const diaryFile = join(folder, `shortage-${FUND.toLowerCase()}.json`)

async function main() {
  if (!options.account || !/^[\w-]+$/.test(options.account)) throw new Error('Add --account <wallet name>. It must be on the council of this fund.')
  const key = await unlock(options.account)
  const { client, walletFor } = await openChain(options.rpc)
  const [first, second, third] = threeAccounts(key).map(walletFor)
  const wallets: Record<Actor, Wallet> = { manager: first!, second: second!, third: third! }
  const council = await client.readContract({ ...fund, functionName: 'manager' })
  const members = await client.readContract({ address: council, abi: councilAbi, functionName: 'members' })
  for (const { account } of [wallets.manager, wallets.second]) {
    if (!members.some((member) => isAddressEqual(member, account.address))) {
      throw new Error(`${account.address} is not on the council of this fund, so it cannot help to lock money.`)
    }
  }
  say(`Wallets: ${Object.values(wallets).map((w) => w.account.address).join(', ')}`)

  let diary = await openDiary(client, council)
  while (true) {
    const steps = remaining(await look(client, wallets, diary))
    if (steps.length === 0) return report(client, wallets, diary)
    await budget(client, wallets, steps)
    if (!options.send) {
      steps.forEach((step, i) => console.log(`${String(i + 1).padStart(3)}. ${tell(step)}`))
      return say('Nothing was sent. Add --send to do it.')
    }
    await refuseIfShort(client, wallets, steps)
    save(diary)
    const step = steps[0]!
    if (!await waitFor(client, step)) return
    const hash = await take(client, wallets, step, diary)
    if (hash) diary = { ...diary, transactions: [...diary.transactions, { what: tell(step), hash, step: step.name, by: step.by }] }
    save(diary)
  }
}

async function openDiary(client: Client, council: Address): Promise<Diary> {
  if (!options.restart) {
    try { return JSON.parse(readFileSync(diaryFile, 'utf8')) as Diary } catch { /* No diary yet, so this is the start. */ }
  }
  const [round, locks] = await Promise.all([
    client.readContract({ ...fund, functionName: 'currentEpoch' }),
    client.readContract({ ...fund, functionName: 'trancheCount' }),
  ])
  return { fund: FUND, council, firstRound: Number(round), locksBefore: Number(locks), transactions: [] }
}
function save(diary: Diary) {
  mkdirSync(folder, { recursive: true })
  writeFileSync(diaryFile, JSON.stringify(diary, null, 2))
}

async function look(client: Client, wallets: Record<Actor, Wallet>, diary: Diary): Promise<State> {
  const holder = async (who: Actor) => {
    const h = await client.readContract({ ...fund, functionName: 'holderOf', args: [wallets[who].account.address] })
    return { movedIn: h.position === zeroHash ? -1 : Number(h.requestEpoch), waiting: h.requested !== zeroHash }
  }
  const helper = async (who: Actor): Promise<Helper> => {
    const me = wallets[who].account.address
    const [held, publicUsdc, allowance, privateUsdc, allowsFund] = await Promise.all([
      holder(who),
      client.readContract({ address: PUBLIC_USDC, abi: erc20Abi, functionName: 'balanceOf', args: [me] }),
      client.readContract({ address: PUBLIC_USDC, abi: erc20Abi, functionName: 'allowance', args: [me, PRIVATE_USDC] }),
      client.readContract({ ...token, functionName: 'confidentialBalanceOf', args: [me] }),
      client.readContract({ ...token, functionName: 'isOperator', args: [me, FUND] }),
    ])
    // A balance is encrypted, so after an earlier story it may be empty. Then only a conversion from this story counts.
    const converted = diary.transactions.some(({ step, by }) => step === 'convert' && by === who)
    const hasPrivate = converted || (privateUsdc !== zeroHash && held.movedIn < 0)
    return { ...held, publicUsdc, approved: allowance >= JOIN_USDC, hasPrivate, allowsFund }
  }
  const [block, round, startedAt, length, delay, lockCount, manager, second, third] = await Promise.all([
    client.getBlock(),
    client.readContract({ ...fund, functionName: 'currentEpoch' }),
    client.readContract({ ...fund, functionName: 'epochStartedAt' }),
    client.readContract({ ...fund, functionName: 'epochLength' }),
    client.readContract({ ...fund, functionName: 'disclosureDelay' }),
    client.readContract({ ...fund, functionName: 'trancheCount' }),
    holder('manager'), helper('second'), helper('third'),
  ])
  const [locks, run] = await Promise.all([
    Promise.all(Array.from({ length: Number(lockCount) }, (_, id) => client.readContract({ ...fund, functionName: 'trancheOf', args: [BigInt(id)] }))),
    client.readContract({ ...fund, functionName: 'epochOf', args: [BigInt(diary.firstRound + 1)] }),
  ])
  const proposal = await openProposal(client, wallets.manager.account.address, diary.council, block.timestamp)
  return {
    now: Number(block.timestamp),
    round: Number(round),
    closesAt: Number(startedAt + length),
    manager, second, third,
    firstRound: diary.firstRound,
    locksBefore: diary.locksBefore,
    proposed: proposal !== undefined,
    locks: locks.map((lock) => ({ unlocksAt: Number(lock.unlocksAt), returned: lock.returned })),
    totalsOpenAt: run.sealedAt === 0n ? undefined : Number(run.sealedAt + delay),
    totalsOpen: run.disclosed,
  }
}

/** The newest suggestion of ours that can still be agreed to. */
async function openProposal(client: Client, by: Address, council: Address, now: bigint): Promise<bigint | undefined> {
  const contract = { address: council, abi: councilAbi } as const
  const count = await client.readContract({ ...contract, functionName: 'proposalCount' })
  if (count === 0n) return undefined
  const id = count - 1n
  const { proposer, expiresAt, done } = await client.readContract({ ...contract, functionName: 'proposalOf', args: [id] })
  return isAddressEqual(proposer, by) && !done && expiresAt > now ? id : undefined
}

async function budget(client: Client, wallets: Record<Actor, Wallet>, steps: Step[]) {
  const [price, ...balances] = await Promise.all([
    gasPriceNow(client), ...Object.values(wallets).map((w) => client.getBalance({ address: w.account.address })),
  ])
  const have = balances.reduce((sum, balance) => sum + balance, 0n)
  say(`${steps.length} steps left, about ${short(cost(steps, price))} test BNB. The wallets hold ${short(have)}.`)
}

async function refuseIfShort(client: Client, wallets: Record<Actor, Wallet>, steps: Step[]) {
  const [price, ...balances] = await Promise.all([
    gasPriceNow(client), ...Object.values(wallets).map((w) => client.getBalance({ address: w.account.address })),
  ])
  const needed = neededNow(steps, price)
  const have = balances.reduce((sum, balance) => sum + balance, 0n)
  if (have < needed) {
    throw new NotEnoughGas(`The wallets need ${short(needed)} test BNB to go on safely and hold ${short(have)}. Nothing more was sent. Get more from the faucet and run this again.`)
  }
}

/** Says when to come back if the wait is long. Returns whether the time has come. */
async function waitFor(client: Client, step: Step): Promise<boolean> {
  if (step.notBefore === undefined) return true
  const left = step.notBefore - Number((await client.getBlock()).timestamp)
  if (left <= 0) return true
  const when = new Date(Date.now() + left * 1000).toTimeString().slice(0, 5)
  if (options['no-wait'] || left > LONGEST_NAP) {
    say(`Next: ${tell(step)}, not before ${when}. Run the same command again then.`)
    return false
  }
  say(`Waiting until ${when}: ${tell(step)}`)
  await sleep((left + 3) * 1000)
  return true
}

async function take(client: Client, wallets: Record<Actor, Wallet>, step: Step, diary: Diary): Promise<string | undefined> {
  const wallet = wallets[step.by]
  const call = await callFor(client, wallets, step, diary)
  const topUp = step.by === 'manager' ? undefined : (missing: bigint) => pass(client, wallets.manager, wallet.account.address, missing)
  const result = await send(client, wallet, call, tell(step), topUp)
  if (result.status === 'sent') {
    say(`${tell(step)}: done, gas ${result.gasUsed}, ${result.hash}`)
    return result.hash
  }
  throw new Error(`${tell(step)}: ${result.status}, ${result.reason}`)
}

/** Sends an extra wallet the fee it is missing, and no more. */
async function pass(client: Client, from: Wallet, to: Address, value: bigint) {
  const [gasPrice, balance] = await Promise.all([gasPriceNow(client), client.getBalance({ address: from.account.address })])
  const needed = value + 21_000n * gasPrice
  if (balance < needed) throw new NotEnoughGas(`The next step needs ${short(needed)} test BNB. Wallet 1 has ${short(balance)}. Get more from the faucet and run this again.`)
  const hash = await from.sendTransaction({ to, value, gas: 21_000n, gasPrice })
  await client.waitForTransactionReceipt({ hash, timeout: 120_000 })
}

async function callFor(client: Client, wallets: Record<Actor, Wallet>, step: Step, diary: Diary): Promise<Call> {
  const wallet = wallets[step.by]
  const me = wallet.account.address
  const council = { address: diary.council, abi: councilAbi } as const
  const encrypted = async (to: typeof fund | typeof council, functionName: 'move' | 'proposeLock', amounts: bigint[]): Promise<Call> => {
    say(`${tell(step)}: encrypting`)
    const privacy = openPrivacy(client, wallet, options.rpc)
    try { return { ...to, functionName, args: await privacy.encrypt(to.address, amounts) } } finally { privacy.close() }
  }
  switch (step.name) {
    case 'mint': return { address: PUBLIC_USDC, abi: mintAbi, functionName: 'mint', args: [me, JOIN_USDC] }
    case 'approve': return { address: PUBLIC_USDC, abi: erc20Abi, functionName: 'approve', args: [PRIVATE_USDC, JOIN_USDC] }
    case 'convert': return { ...token, functionName: 'wrap', args: [me, JOIN_USDC] }
    case 'allow': return { ...token, functionName: 'setOperator', args: [FUND, Math.floor(Date.now() / 1000) + ALLOW_SECONDS] }
    case 'join': return encrypted(fund, 'move', [JOIN_USDC, 0n])
    case 'leave': return encrypted(fund, 'move', [0n, EVERYTHING])
    case 'propose': return encrypted(council, 'proposeLock', [LOCK_USDC])
    case 'lock': {
      const id = await openProposal(client, wallets.manager.account.address, diary.council, (await client.getBlock()).timestamp)
      if (id === undefined) throw new Error('The suggestion to lock money has run out. Run this again to make a new one.')
      return { ...council, functionName: 'approveLock', args: [id] }
    }
    case 'closeQuiet': case 'closeRun': return { ...fund, functionName: 'seal', args: [] }
    case 'collect': return { ...fund, functionName: 'settle', args: [me] }
    case 'openTotals': return { ...fund, functionName: 'disclose', args: [BigInt(diary.firstRound + 1)] }
    case 'returnLock': return { ...fund, functionName: 'returnTranche', args: [BigInt(diary.locksBefore)] }
  }
}

/** The links first, then the answers: the public totals, and each wallet's own payout. */
async function report(client: Client, wallets: Record<Actor, Wallet>, diary: Diary) {
  say('The run is over.')
  for (const { what, hash } of diary.transactions) console.log(`  ${what}\n    https://testnet.bscscan.com/tx/${hash}`)
  const run = await client.readContract({ ...fund, functionName: 'epochOf', args: [BigInt(diary.firstRound + 1)] })
  const totals = await tryToRead(client, wallets.manager, (privacy) => privacy.readPublic([run.requested, run.paid, run.solvent]))
  if (totals) {
    console.log(`  Asked for:            ${usdc(totals[run.requested])} USDC`)
    console.log(`  Paid:                 ${usdc(totals[run.paid])} USDC`)
    console.log(`  Fund held enough:     ${totals[run.solvent] ? 'yes' : 'NO'}`)
  }
  const payouts: unknown[] = []
  for (const [who, wallet] of Object.entries(wallets)) {
    const { lastFill } = await client.readContract({ ...fund, functionName: 'holderOf', args: [wallet.account.address] })
    const paid = await tryToRead(client, wallet, (privacy) => privacy.readOwn(FUND, lastFill))
    if (paid === undefined) continue
    payouts.push(paid)
    console.log(`  ${who.padEnd(8)} was paid:   ${usdc(paid)} USDC`)
  }
  if (!totals || payouts.length < Object.keys(wallets).length) say('Not every amount could be read. Run the same command again to read them.')
}

/** An unreadable amount is reported, never fatal: the transactions are done by now. */
async function tryToRead<T>(client: Client, wallet: Wallet, read: (privacy: ReturnType<typeof openPrivacy>) => Promise<T>): Promise<T | undefined> {
  const privacy = openPrivacy(client, wallet, options.rpc)
  const tooLong = sleep(READ_TIME_LIMIT, undefined, { ref: false }).then(() => { throw new Error('Zama took too long to answer.') })
  try {
    return await Promise.race([read(privacy), tooLong])
  } catch (error) {
    say(`Could not read an amount: ${reason(error).split('\n')[0]}`)
    return undefined
  } finally {
    privacy.close()
  }
}
const usdc = (value: unknown) => (typeof value === 'bigint' ? formatUnits(value, 6) : 'unreadable')
const short = (wei: bigint) => Number(formatEther(wei)).toFixed(5)

main().then(() => process.exit(0), (error) => { console.error(reason(error)); process.exit(1) })
