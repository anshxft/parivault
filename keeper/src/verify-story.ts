import { isAddressEqual, parseEventLogs, type Address, type Hash, type Hex, type Log } from 'viem'
import { councilAbi, fundAbi } from '../../web/src/fund/abi.ts'
import { PRIVATE_USDC, PUBLIC_USDC } from './options.ts'
import { reconcile, sameShare } from './reconcile.ts'
import type { Client } from './send.ts'
import { TAKE_USDC } from './shortage-plan.ts'

/** The parts of evidence/testnet-run.json that can be held against the chain. Amounts are decimal text. */
export type StoryFile = {
  complete: boolean
  fund: Address
  council: Address
  wallets: Record<string, Address>
  transactions: { step: string; by: string; hash: Hash; block: number; gasUsed: number; from: Address; to: Address }[]
  rounds: { name: string; round: number; walletsThatMoved: number; closedAt: string; totals?: { requested: string; paid: string }; held?: Record<string, string>; sameShare?: boolean; payouts: Record<string, string> }[]
  books?: { putIn: string; received: string; receivedInShortage: string; stillInFund: string; interestAtMost: string; balanced: boolean; positions: Record<string, string> }
}
export type Receipt = { status: string; blockNumber: bigint; gasUsed: bigint; from: Address; to: Address | null; logs: Log[] }
export type ClosedRound = { crowd: number; sealedAt: bigint; disclosed: boolean }

const ROUNDS = ['normal', 'shortage', 'recovery']
/** What the fund or the council must have announced in the same transaction. The other steps are calls to the tokens. */
const EVENTS: Record<string, string> = {
  join: 'Moved', takeSome: 'Moved', leave: 'Moved', leaveRest: 'Moved', blank: 'Moved',
  propose: 'LockProposed', announce: 'LockApproved', startLock: 'TrancheLocked', returnLock: 'TrancheReturned',
  closeQuiet: 'EpochSealed', closeNotice: 'EpochSealed', closeRun: 'EpochSealed', closeRecovery: 'EpochSealed',
  collectSome: 'Settled', collect: 'Settled', collectRest: 'Settled', openTotals: 'EpochDisclosed',
}
/** The round each step belongs to. Deposits and the first close come before all three. */
const ROUND_OF: Record<string, string> = {
  takeSome: 'normal', collectSome: 'normal', leave: 'shortage', closeRun: 'shortage', collect: 'shortage', openTotals: 'shortage',
  leaveRest: 'recovery', blank: 'recovery', closeRecovery: 'recovery', collectRest: 'recovery',
}
const TOKENS: Record<string, Address> = { mint: PUBLIC_USDC, approve: PUBLIC_USDC, convert: PRIVATE_USDC, allow: PRIVATE_USDC }
const abi = [...fundAbi, ...councilAbi]
/** Never taken from the file, which could name anything. */
const targetOf = (step: string, { fund, council }: StoryFile) => TOKENS[step] ?? (step === 'propose' || step === 'announce' ? council : fund)

/** What is wrong with the file by itself. */
export function problemsInside({ complete, transactions, rounds, books }: StoryFile): string[] {
  const problems: string[] = []
  if (new Set(transactions.map(({ hash }) => hash)).size !== transactions.length) problems.push('A transaction is listed twice.')
  if (!complete) problems.push('Not every amount was read.')
  for (const name of ROUNDS) if (!rounds.some((round) => round.name === name)) problems.push(`The ${name} round is missing.`)
  for (const { name, totals, payouts } of rounds) {
    const paid = Object.values(payouts).reduce((sum, amount) => sum + BigInt(amount), 0n)
    if (totals && paid > BigInt(totals.paid)) problems.push(`The ${name} round paid its wallets more than its total.`)
    if (totals && BigInt(totals.paid) > BigInt(totals.requested)) problems.push(`The ${name} round paid more than was asked for.`)
  }
  const round = (name: string) => rounds.find((r) => r.name === name)
  if (round('normal') && round('normal')?.payouts.second !== String(TAKE_USDC)) problems.push('The normal round did not pay exactly what was asked for.')
  const run = round('shortage')?.totals
  if (run && BigInt(run.paid) >= BigInt(run.requested)) problems.push('The round with the run was not short.')
  problems.push(...problemsWithShares(round('shortage')))
  if (books && books.positions.manager !== '0') problems.push('The recovery left something of wallet 1 behind.')
  if (!books) return [...problems, 'The books are missing.']
  const amounts = { putIn: BigInt(books.putIn), received: BigInt(books.received), receivedInShortage: BigInt(books.receivedInShortage), stillInFund: BigInt(books.stillInFund), interestAtMost: BigInt(books.interestAtMost) }
  if (!books.balanced || !reconcile(amounts).balanced) problems.push('The books do not balance.')
  return problems
}

/** The promise of the fund. The file carries the verdict for the website, and it is worked out again here. */
function problemsWithShares(run: StoryFile['rounds'][number] | undefined): string[] {
  if (!run) return []
  const units = (amounts: Record<string, string> = {}) => Object.fromEntries(Object.entries(amounts).map(([who, amount]) => [who, BigInt(amount)]))
  const same = sameShare(units(run.held), units(run.payouts))
  if (same === undefined) return ['The file does not say what each wallet held before the run.']
  return same && run.sameShare ? [] : ['The wallets were not paid the same share in the run.']
}

/** What is wrong with one transaction: a hash of something else that succeeded must not pass. */
export function problemsWithReceipt(story: StoryFile, said: StoryFile['transactions'][number], receipt: Receipt): string[] {
  const { step, by, hash } = said
  const from = story.wallets[by]
  const target = targetOf(step, story)
  const wrong = [
    receipt.status !== 'success' && 'failed',
    Number(receipt.blockNumber) !== said.block && 'is in another block',
    Number(receipt.gasUsed) !== said.gasUsed && 'used other gas',
    (!from || !isAddressEqual(receipt.from, from)) && 'came from another wallet',
    (!receipt.to || !isAddressEqual(receipt.to, target)) && 'went to another contract',
  ].filter((problem) => problem !== false)
  const event = EVENTS[step]
  if (event) {
    const round = story.rounds.find(({ name }) => name === ROUND_OF[step])?.round
    const seen = parseEventLogs({ abi, logs: receipt.logs }).some((log) => {
      if (log.eventName !== event || !isAddressEqual(log.address, target)) return false
      const { holder, epoch } = log.args as { holder?: Address; epoch?: bigint }
      return (holder === undefined || (from !== undefined && isAddressEqual(holder, from))) && (round === undefined || epoch === undefined || Number(epoch) === round - 1)
    })
    if (!seen) wrong.push(`has no ${event} event of this wallet and round`)
  }
  return wrong.map((problem) => `${hash} (${step}) ${problem}.`)
}

export function problemsWithRound({ name, walletsThatMoved, closedAt, totals }: StoryFile['rounds'][number], closed: ClosedRound): string[] {
  return [
    closed.crowd !== walletsThatMoved && `The ${name} round had another number of wallets.`,
    Number(closed.sealedAt) * 1000 !== Date.parse(closedAt) && `The ${name} round closed at another time.`,
    totals && !closed.disclosed && `The totals of the ${name} round are not open.`,
  ].filter((problem): problem is string => typeof problem === 'string')
}

/** The file against BNB testnet: each receipt with its event, and each round. */
export async function problemsOnChain(client: Client, story: StoryFile): Promise<string[]> {
  const receipts = story.transactions.map(async (said) => {
    const receipt = await client.getTransactionReceipt({ hash: said.hash as Hex }).catch((error: unknown) => {
      if (error instanceof Error && error.name === 'TransactionReceiptNotFoundError') return undefined
      throw error
    })
    return receipt ? problemsWithReceipt(story, said, receipt) : [`${said.hash} is not on the chain.`]
  })
  const rounds = story.rounds.map(async (round) => {
    const closed = await client.readContract({ address: story.fund, abi: fundAbi, functionName: 'epochOf', args: [BigInt(round.round - 1)] })
    return problemsWithRound(round, closed)
  })
  const manager = await client.readContract({ address: story.fund, abi: fundAbi, functionName: 'manager' })
  const council = isAddressEqual(manager, story.council) ? [] : ['The council in the file is not the one of the fund.']
  return [...council, ...(await Promise.all([...receipts, ...rounds])).flat()]
}
