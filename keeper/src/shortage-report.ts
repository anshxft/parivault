import { writeFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { bscTestnet as zama } from '@zama-fhe/sdk/node'
import { formatUnits, parseAbi, type Address, type Hash, type Hex, type TransactionReceipt } from 'viem'
import { fundAbi } from '../../web/src/fund/abi.ts'
import { NOTICE } from './plan.ts'
import { openPrivacy } from './private.ts'
import { mostInterest, reconcile, sameShare } from './reconcile.ts'
import type { Client, Wallet } from './send.ts'
import { EVERYONE, heldBeforeRun, JOIN_USDC, tell, type Actor, type Part, type Payouts, type StepName } from './shortage-plan.ts'
import { reason, say } from './terminal.ts'

const READ_TIME_LIMIT = 90_000
const aclAbi = parseAbi(['function persistAllowed(bytes32 handle, address account) view returns (bool)'])
export type Sent = { step: StepName; by: Actor; hash: string }
type Privacy = ReturnType<typeof openPrivacy>
export type Story = { client: Client; receiptOf: (hash: Hash) => Promise<TransactionReceipt | undefined>; wallets: Record<Actor, Wallet>; rpc: string; fund: Address; council: Address }
export type Done = { runRound: number; transactions: Sent[]; payouts: Payouts }
type Amounts = Partial<Record<Actor, bigint>>
type PlayedRound = {
  name: Part
  round: number
  walletsThatMoved: number
  closedAt: string
  fundHeldEnough: boolean | undefined
  totals: { requested: bigint; paid: bigint } | undefined
  whyNoTotals?: string
  /** Before the run, so that each payout can be compared with it. */
  held?: Amounts | undefined
  /** Missing unless every amount could be read. */
  sameShare?: boolean | undefined
  payouts: Amounts
}

const TITLES: Record<Part, string> = { normal: 'A normal round', shortage: 'The round with the run', recovery: 'The recovery' }

/** The links first, then what each round paid, whether the books add up, and what a stranger gets to see. */
export async function report(story: Story, done: Done, file?: string) {
  const { client, wallets, fund } = story
  say('The story is over.')
  for (const { step, by, hash } of done.transactions) console.log(`  ${tell({ name: step, by })}\n    https://testnet.bscscan.com/tx/${hash}`)

  const rounds = await readRounds(story, done)
  const shortage = rounds.find(({ name }) => name === 'shortage')
  if (!shortage) throw new Error('The round with the run has no payouts in the diary.')
  const books = await readBooks(story, done.runRound, rounds)
  // Only worth asking once the same service has shown the amount to its owner. Otherwise "no" could just mean "down".
  const handle = done.payouts.shortage?.second
  const stranger = handle && shortage.payouts.second !== undefined ? await askAsStranger(story, handle) : undefined
  if (stranger) console.log(`  Wallet 3 asks to read wallet 2's payout: ${stranger.denied ? 'refused' : 'ALLOWED'}. ${stranger.answer}`)

  const complete = books !== undefined && shortage.totals !== undefined && rounds.every(({ fundHeldEnough }) => fundHeldEnough !== undefined)
  if (!complete) say('Not every amount could be read. Run the same command again to read them.')
  if (!file) return
  const receipts = await Promise.all(done.transactions.map(async ({ step, by, hash }) => {
    const receipt = await story.receiptOf(hash as Hash)
    if (!receipt) throw new Error(`${hash} is not on the chain.`)
    return { step, by, what: tell({ name: step, by }), hash, from: receipt.from, to: receipt.to, block: Number(receipt.blockNumber), gasUsed: Number(receipt.gasUsed), succeeded: receipt.status === 'success' }
  }))
  const latest = Object.fromEntries(EVERYONE.flatMap((who) => {
    const paid = rounds.findLast(({ payouts }) => payouts[who] !== undefined)?.payouts[who]
    return paid === undefined ? [] : [[who, paid]]
  }))
  const text = (_key: string, value: unknown) => (typeof value === 'bigint' ? String(value) : value)
  writeFileSync(file, `${JSON.stringify({
    what: 'A normal round, a shortage and a recovery, played by three test wallets of one person',
    unit: 'One millionth of a USDC.',
    chainId: client.chain.id,
    fund, council: story.council, round: shortage.round,
    wallets: Object.fromEntries(EVERYONE.map((who) => [who, wallets[who].account.address])),
    complete,
    totals: shortage.totals && { ...shortage.totals, fundHeldEnough: shortage.fundHeldEnough },
    latestPayouts: latest,
    rounds, books,
    readBySomeoneElse: stranger,
    transactions: receipts.sort((a, b) => a.block - b.block),
  }, text, 2)}\n`)
  say(`Wrote ${file}`)
}

/** Each round of the story: the fund's own answer whether it held enough, the totals if they are open, and who was paid what. */
async function readRounds(story: Story, { runRound, payouts }: Done): Promise<PlayedRound[]> {
  const { client, wallets, fund } = story
  const contract = { address: fund, abi: fundAbi } as const
  const recovery = payouts.recovery?.manager && Number((await client.readContract({ ...contract, functionName: 'holderOf', args: [wallets.manager.account.address] })).requestEpoch)
  const ids: [Part, number | undefined][] = [['normal', runRound - NOTICE + 1], ['shortage', runRound], ['recovery', typeof recovery === 'number' ? recovery : undefined]]
  const rounds: PlayedRound[] = []
  for (const [name, id] of ids) {
    if (id === undefined || !payouts[name]) continue // it did not happen, for example because a stranger closed the round
    const e = await client.readContract({ ...contract, functionName: 'epochOf', args: [BigInt(id)] })
    const open = await tryToRead(story, wallets.manager, (privacy) => privacy.readPublic(e.disclosed ? [e.solvent, e.requested, e.paid] : [e.solvent]))
    const paid: Amounts = {}
    for (const who of EVERYONE) {
      const handle = payouts[name]?.[who]
      const amount = handle && await tryToRead(story, wallets[who], (privacy) => privacy.readOwn(fund, handle))
      if (typeof amount === 'bigint') paid[who] = amount
    }
    const totals = open && e.disclosed ? { requested: BigInt(open[e.requested] as bigint), paid: BigInt(open[e.paid] as bigint) } : undefined
    const held = name === 'shortage' ? heldBeforeRun(rounds.find((r) => r.name === 'normal')) : undefined
    const round: PlayedRound = {
      name, round: id + 1, walletsThatMoved: e.crowd, closedAt: new Date(Number(e.sealedAt) * 1000).toISOString(),
      fundHeldEnough: open && Boolean(open[e.solvent]), totals,
      ...(e.disclosed ? {} : { whyNoTotals: 'Totals open only when at least three wallets moved, and read zero unless three of them withdrew.' }),
      ...(name === 'shortage' && { held, sameShare: sameShare(held, paid) }),
      payouts: paid,
    }
    console.log(`  ${TITLES[name]}, round ${round.round}`)
    if (totals) console.log(`    Asked for ${usdc(totals.requested)} USDC, paid ${usdc(totals.paid)}`)
    console.log(`    Fund held enough: ${round.fundHeldEnough === undefined ? 'unreadable' : round.fundHeldEnough ? 'yes' : 'NO'}`)
    for (const who of EVERYONE) if (paid[who] !== undefined) console.log(`    ${tell({ name: 'collect', by: who }).split(' ').slice(0, 2).join(' ')} was paid ${usdc(paid[who])} USDC`)
    rounds.push(round)
  }
  return rounds
}

/** Everything put in, against everything paid out and still there. Undefined unless every payout and position could be read. */
async function readBooks(story: Story, runRound: number, rounds: PlayedRound[]) {
  const { client, wallets, fund } = story
  const contract = { address: fund, abi: fundAbi } as const
  const expected: [Part, readonly Actor[]][] = [['normal', ['second']], ['shortage', EVERYONE], ['recovery', ['manager']]]
  const paid = expected.flatMap(([name, people]) => {
    const round = rounds.find((r) => r.name === name)
    return round ? people.map((who) => round.payouts[who]) : []
  })
  const positions: Amounts = {}
  for (const who of EVERYONE) {
    const { position } = await client.readContract({ ...contract, functionName: 'holderOf', args: [wallets[who].account.address] })
    const amount = await tryToRead(story, wallets[who], (privacy) => privacy.readOwn(fund, position))
    if (typeof amount === 'bigint') positions[who] = amount
  }
  if (paid.some((amount) => amount === undefined) || EVERYONE.some((who) => positions[who] === undefined)) return undefined
  const sum = (amounts: (bigint | undefined)[]) => amounts.reduce<bigint>((total, amount) => total + (amount ?? 0n), 0n)
  const [until, rate, first] = await Promise.all([
    client.readContract({ ...contract, functionName: 'earningUntil' }),
    client.readContract({ ...contract, functionName: 'yieldRate' }),
    client.readContract({ ...contract, functionName: 'epochOf', args: [BigInt(Math.max(0, runRound - NOTICE))] }),
  ])
  const seconds = until > first.startedAt ? until - first.startedAt : 0n
  const books = {
    putIn: sum(Object.values(JOIN_USDC)), received: sum(paid), receivedInShortage: sum(Object.values(rounds.find(({ name }) => name === 'shortage')?.payouts ?? {})), stillInFund: sum(Object.values(positions)),
    interestAtMost: mostInterest(sum(Object.values(JOIN_USDC)), rate, seconds),
  }
  const verdict = reconcile(books)
  console.log(`  Put in ${usdc(books.putIn)}, paid out ${usdc(books.received)}, still in the fund ${usdc(books.stillInFund)}. The books ${verdict.balanced ? 'balance' : 'DO NOT BALANCE'}.`)
  return { ...books, ...verdict, positions }
}

/** Zama's access list on the chain decides. What the service says to a wallet that is not on it is written down as it comes. */
async function askAsStranger(story: Story, payout: Hex) {
  const mayRead = await story.client.readContract({
    address: zama.aclContractAddress as Address, abi: aclAbi, functionName: 'persistAllowed', args: [payout, story.wallets.third.account.address],
  })
  const privacy = openPrivacy(story.client, story.wallets.third, story.rpc)
  try {
    await inTime(privacy.readOwn(story.fund, payout))
    return { denied: false, onAccessList: mayRead, answer: 'The amount was shown.' }
  } catch (error) {
    const answer = reason(error).split('\n')[0]!
    if (!isRefusal(answer)) { say(`Nobody could say whether wallet 3 may read it: ${answer}`); return undefined }
    return { denied: !mayRead, onAccessList: mayRead, answer }
  } finally {
    privacy.close()
  }
}

/** Only this answer is a refusal. A service that is down, or slow, has refused nobody. */
export const isRefusal = (answer: string) => /not entitled|not authori[sz]ed|not allowed/i.test(answer)

/** An unreadable amount is reported, never fatal: the transactions are done by now. */
async function tryToRead<T>({ client, rpc }: Story, wallet: Wallet, read: (privacy: Privacy) => Promise<T>): Promise<T | undefined> {
  const privacy = openPrivacy(client, wallet, rpc)
  try {
    return await inTime(read(privacy))
  } catch (error) {
    say(`Could not read an amount: ${reason(error).split('\n')[0]}`)
    return undefined
  } finally {
    privacy.close()
  }
}
const inTime = <T>(work: Promise<T>): Promise<T> =>
  Promise.race([work, sleep(READ_TIME_LIMIT, undefined, { ref: false }).then(() => { throw new Error('Zama took too long to answer.') })])
const usdc = (value: unknown) => (typeof value === 'bigint' ? formatUnits(value, 6) : 'unreadable')
