/**
 * Plays a real shortage on BNB testnet with three wallets: everyone wants out, half the money is locked, and each wallet
 * is paid the same share. With --recovery it goes on until the lock is back and a wallet has left completely.
 * Safe to stop and start again: it reads the chain and goes on from there. Losing a race against the keeper is no harm.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { erc20Abi, formatEther, isAddressEqual, parseAbi, zeroHash, type Address } from 'viem'
import { councilAbi, fundAbi } from '../../web/src/fund/abi.ts'
import { openChain } from './fund.ts'
import { LIVE_FUND, PUBLIC_RPC } from './options.ts'
import { NOTICE } from './plan.ts'
import { openPrivacy } from './private.ts'
import { gasPriceNow, NotEnoughGas, send, type Call, type Client, type Result, type Wallet } from './send.ts'
import { cost, EVERYONE, JOIN_USDC, LOCK_USDC, neededNow, remaining, runRound, tell, type Actor, type Lock, type Person, type State, type Step } from './shortage-plan.ts'
import { report, type Sent } from './shortage-report.ts'
import { reason, say, unlock } from './terminal.ts'
import { threeAccounts } from './wallets.ts'

const PRIVATE_USDC: Address = '0xbD875FBC6048461f703691793049Da082CeF9e78'
const PUBLIC_USDC: Address = '0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC'
const EVERYTHING = 2n ** 64n - 1n
const ALLOW_SECONDS = 30 * 24 * 60 * 60
const LONGEST_NAP = 10 * 60
/** Steps in a row that the fund refused, because somebody else was faster or an endpoint was behind. */
const MOST_REFUSALS = 5
const mintAbi = parseAbi(['function mint(address to, uint256 amount)'])
const privateAbi = parseAbi([
  'function wrap(address to, uint256 amount) returns (bytes32)',
  'function setOperator(address operator, uint48 until)',
  'function isOperator(address holder, address spender) view returns (bool)',
  'function confidentialBalanceOf(address account) view returns (bytes32)',
])

type Diary = { fund: Address; council: Address; firstRound: number; locksBefore: number; transactions: Sent[] }

const { values: options } = parseArgs({
  options: {
    account: { type: 'string' },
    send: { type: 'boolean', default: false },
    'no-wait': { type: 'boolean', default: false },
    restart: { type: 'boolean', default: false },
    recovery: { type: 'boolean', default: false },
    evidence: { type: 'string' },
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
  const { client, walletFor } = await openChain([options.rpc])
  const [first, second, third] = threeAccounts(key).map(walletFor)
  const wallets: Record<Actor, Wallet> = { manager: first!, second: second!, third: third! }
  const council = await client.readContract({ ...fund, functionName: 'manager' })
  const members = await client.readContract({ address: council, abi: councilAbi, functionName: 'members' })
  for (const { account } of [wallets.manager, wallets.second]) {
    if (!members.some((member) => isAddressEqual(member, account.address))) {
      throw new Error(`${account.address} is not on the council of this fund, so it cannot help to lock money.`)
    }
  }
  say(`Wallets: ${EVERYONE.map((who) => wallets[who].account.address).join(', ')}`)

  let diary = await openDiary(client, council)
  let refusals = 0
  while (true) {
    const state = await look(client, wallets, diary)
    const steps = remaining(state)
    if (steps.length === 0) {
      const story = { client, wallets, rpc: options.rpc, fund: FUND, council, runRound: runRound(state), transactions: diary.transactions }
      return report(story, options.evidence)
    }
    await budget(client, wallets, steps)
    if (!options.send) {
      steps.forEach((step, i) => console.log(`${String(i + 1).padStart(3)}. ${tell(step)}`))
      return say('Nothing was sent. Add --send to do it.')
    }
    await refuseIfShort(client, wallets, steps)
    save(diary)
    const step = steps[0]!
    if (!await waitFor(client, step)) return
    const result = await take(client, wallets, step, steps, state, diary)
    if (result.status === 'sent') {
      say(`${tell(step)}: done, gas ${result.gasUsed}, ${result.hash}`)
      diary = { ...diary, transactions: [...diary.transactions, { step: step.name, by: step.by, hash: result.hash }] }
      refusals = 0
    } else if (result.status === 'failed' || ++refusals > MOST_REFUSALS) {
      throw new Error(`${tell(step)}: ${result.status}, ${result.reason}`)
    } else {
      say(`${tell(step)}: not possible now, ${result.reason}. Looking again.`)
      await sleep(3_000)
    }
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
  const person = async (who: Actor): Promise<Person> => {
    const me = wallets[who].account.address
    const [held, publicUsdc, allowance, privateUsdc, allowsFund] = await Promise.all([
      client.readContract({ ...fund, functionName: 'holderOf', args: [me] }),
      client.readContract({ address: PUBLIC_USDC, abi: erc20Abi, functionName: 'balanceOf', args: [me] }),
      client.readContract({ address: PUBLIC_USDC, abi: erc20Abi, functionName: 'allowance', args: [me, PRIVATE_USDC] }),
      client.readContract({ ...token, functionName: 'confidentialBalanceOf', args: [me] }),
      client.readContract({ ...token, functionName: 'isOperator', args: [me, FUND] }),
    ])
    const movedIn = held.position === zeroHash ? -1 : Number(held.requestEpoch)
    // A balance is encrypted, so it may be empty or too small. Wallet 1 is used for other things, so there only a
    // conversion from this story counts, as for the others once they have played before.
    const converted = diary.transactions.some(({ step, by }) => step === 'convert' && by === who)
    const hasPrivate = converted || (privateUsdc !== zeroHash && movedIn < 0 && who !== 'manager')
    return { movedIn, waiting: held.requested !== zeroHash, publicUsdc, approved: allowance >= JOIN_USDC[who], hasPrivate, allowsFund }
  }
  const [block, round, startedAt, length, delay, lockCount, manager, second, third] = await Promise.all([
    client.getBlock(),
    client.readContract({ ...fund, functionName: 'currentEpoch' }),
    client.readContract({ ...fund, functionName: 'epochStartedAt' }),
    client.readContract({ ...fund, functionName: 'epochLength' }),
    client.readContract({ ...fund, functionName: 'disclosureDelay' }),
    client.readContract({ ...fund, functionName: 'trancheCount' }),
    person('manager'), person('second'), person('third'),
  ])
  /** A lock whose round has come can start for one round's length after the last close. */
  const stillStarts = async () => {
    if (round === 0n) return false
    const { sealedAt } = await client.readContract({ ...fund, functionName: 'epochOf', args: [round - 1n] })
    return block.timestamp < sealedAt + length
  }
  const lock = (await ourLock(client, diary, Number(lockCount), Number(round), await stillStarts()))?.lock
  const run = await client.readContract({ ...fund, functionName: 'epochOf', args: [BigInt(runRound({ round: Number(round), lock }))] })
  const proposal = await openProposal(client, wallets.manager.account.address, diary.council, block.timestamp)
  return {
    now: Number(block.timestamp),
    round: Number(round),
    closesAt: Number(startedAt + length),
    people: { manager, second, third },
    firstRound: diary.firstRound,
    lock,
    proposed: proposal !== undefined,
    totalsOpenAt: run.sealedAt === 0n ? undefined : Number(run.sealedAt + delay),
    totalsOpen: run.disclosed,
    recovery: options.recovery,
  }
}

/** The first lock since the story began that has started or still can. */
async function ourLock(client: Client, diary: Diary, count: number, round: number, inTime: boolean): Promise<{ id: number; lock: Lock } | undefined> {
  for (let id = diary.locksBefore; id < count; id++) {
    const t = await client.readContract({ ...fund, functionName: 'trancheOf', args: [BigInt(id)] })
    const lock = { announcedIn: Number(t.announcedIn), unlocksAt: Number(t.unlocksAt), returned: t.returned }
    const startsIn = lock.announcedIn + NOTICE
    if (lock.unlocksAt > 0 || startsIn > round || (startsIn === round && inTime)) return { id, lock }
  }
  return undefined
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

async function take(client: Client, wallets: Record<Actor, Wallet>, step: Step, steps: Step[], state: State, diary: Diary): Promise<Result> {
  const wallet = wallets[step.by]
  const call = await callFor(client, wallets, step, steps, state, diary)
  const topUp = step.by === 'manager' ? undefined : (missing: bigint) => pass(client, wallets.manager, wallet.account.address, missing)
  return send(client, wallet, call, tell(step), topUp)
}

/** Sends an extra wallet the fee it is missing, and no more. */
async function pass(client: Client, from: Wallet, to: Address, value: bigint) {
  const [gasPrice, balance] = await Promise.all([gasPriceNow(client), client.getBalance({ address: from.account.address })])
  const needed = value + 21_000n * gasPrice
  if (balance < needed) throw new NotEnoughGas(`The next step needs ${short(needed)} test BNB. Wallet 1 has ${short(balance)}. Get more from the faucet and run this again.`)
  const hash = await from.sendTransaction({ to, value, gas: 21_000n, gasPrice })
  await client.waitForTransactionReceipt({ hash, timeout: 120_000 })
}

const AMOUNTS = {
  join: (who: Actor) => [JOIN_USDC[who], 0n],
  leave: () => [0n, EVERYTHING],
  leaveRest: () => [0n, EVERYTHING],
  blank: () => [0n, 0n],
}
type MoveName = keyof typeof AMOUNTS
const isMove = (step: Step): step is Step & { name: MoveName } => step.name in AMOUNTS
const encryptedMoves = new Map<string, Promise<unknown[]>>()

/**
 * A round takes moves for a few minutes only, and encrypting can take a while. So the first move of a kind has the amounts
 * of all the others encrypted along with it, before it goes out and starts the clock.
 */
async function encryptMoves(client: Client, wallets: Record<Actor, Wallet>, step: Step & { name: MoveName }, steps: Step[]) {
  const key = ({ name, by }: Step) => `${name} ${by}`
  const kind: MoveName[] = step.name === 'leaveRest' ? ['leaveRest', 'blank'] : [step.name]
  const missing = steps.filter(isMove).filter((other) => kind.includes(other.name) && !encryptedMoves.has(key(other)))
  if (missing.length > 0) say(`Encrypting ${missing.length} amounts`)
  for (const other of missing) {
    const privacy = openPrivacy(client, wallets[other.by], options.rpc)
    encryptedMoves.set(key(other), privacy.encrypt(FUND, AMOUNTS[other.name](other.by)).finally(() => privacy.close()))
  }
  try {
    await Promise.all(missing.map((other) => encryptedMoves.get(key(other))))
    return (await encryptedMoves.get(key(step)))!
  } catch (error) {
    encryptedMoves.clear()
    throw error
  }
}

async function callFor(client: Client, wallets: Record<Actor, Wallet>, step: Step, steps: Step[], state: State, diary: Diary): Promise<Call> {
  const wallet = wallets[step.by]
  const me = wallet.account.address
  const council = { address: diary.council, abi: councilAbi } as const
  if (isMove(step)) return { ...fund, functionName: 'move', args: await encryptMoves(client, wallets, step, steps) }
  switch (step.name) {
    case 'mint': return { address: PUBLIC_USDC, abi: mintAbi, functionName: 'mint', args: [me, JOIN_USDC[step.by]] }
    case 'approve': return { address: PUBLIC_USDC, abi: erc20Abi, functionName: 'approve', args: [PRIVATE_USDC, JOIN_USDC[step.by]] }
    case 'convert': return { ...token, functionName: 'wrap', args: [me, JOIN_USDC[step.by]] }
    case 'allow': return { ...token, functionName: 'setOperator', args: [FUND, Math.floor(Date.now() / 1000) + ALLOW_SECONDS] }
    case 'propose': {
      say(`${tell(step)}: encrypting`)
      const privacy = openPrivacy(client, wallet, options.rpc)
      try { return { ...council, functionName: 'proposeLock', args: await privacy.encrypt(diary.council, [LOCK_USDC]) } } finally { privacy.close() }
    }
    case 'announce': {
      const id = await openProposal(client, wallets.manager.account.address, diary.council, (await client.getBlock()).timestamp)
      if (id === undefined) throw new Error('The suggestion to lock money has run out. Run this again to make a new one.')
      return { ...council, functionName: 'approveLock', args: [id] }
    }
    case 'closeQuiet': case 'closeNotice': case 'closeRun': case 'closeRecovery': return { ...fund, functionName: 'seal', args: [] }
    case 'collect': case 'collectRest': return { ...fund, functionName: 'settle', args: [me] }
    case 'openTotals': return { ...fund, functionName: 'disclose', args: [BigInt(runRound(state))] }
    case 'startLock': case 'returnLock': {
      const count = await client.readContract({ ...fund, functionName: 'trancheCount' })
      const ours = await ourLock(client, diary, Number(count), state.round, true)
      if (!ours) throw new Error('The lock is gone. Run this again.')
      return { ...fund, functionName: step.name === 'startLock' ? 'startTranche' : 'returnTranche', args: [BigInt(ours.id)] }
    }
    default: throw new Error(`There is no such step: ${step.name}`)
  }
}

const short = (wei: bigint) => Number(formatEther(wei)).toFixed(5)

main().then(() => process.exit(0), (error) => { console.error(reason(error)); process.exit(1) })
