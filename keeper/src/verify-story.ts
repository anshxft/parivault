import { isAddressEqual, parseEventLogs, type Address, type Hash, type Hex, type Log } from 'viem'
import { councilAbi, fundAbi } from '../../web/src/fund/abi.ts'
import { reconcile } from './reconcile.ts'
import type { Client } from './send.ts'

/** The parts of evidence/testnet-run.json that can be held against the chain. Amounts are decimal text. */
export type StoryFile = {
  complete: boolean
  fund: Address
  council: Address
  wallets: Record<string, Address>
  transactions: { step: string; by: string; hash: Hash; block: number; gasUsed: number; from: Address; to: Address }[]
  rounds: { name: string; round: number; walletsThatMoved: number; closedAt: string; totals?: { requested: string; paid: string }; payouts: Record<string, string> }[]
  books?: { putIn: string; received: string; stillInFund: string; interestAtMost: string; balanced: boolean }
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
const abi = [...fundAbi, ...councilAbi]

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
  if (!books) return [...problems, 'The books are missing.']
  const amounts = { putIn: BigInt(books.putIn), received: BigInt(books.received), stillInFund: BigInt(books.stillInFund), interestAtMost: BigInt(books.interestAtMost) }
  if (!books.balanced || !reconcile(amounts).balanced) problems.push('The books do not balance.')
  return problems
}

/** What is wrong with one transaction: a hash of something else that succeeded must not pass. */
export function problemsWithReceipt({ fund, council, wallets }: StoryFile, said: StoryFile['transactions'][number], receipt: Receipt): string[] {
  const { step, by, hash } = said
  const from = wallets[by]
  const wrong = [
    receipt.status !== 'success' && 'failed',
    Number(receipt.blockNumber) !== said.block && 'is in another block',
    Number(receipt.gasUsed) !== said.gasUsed && 'used other gas',
    (!from || !isAddressEqual(receipt.from, from)) && 'came from another wallet',
    (!receipt.to || !isAddressEqual(receipt.to, said.to)) && 'went to another contract',
  ].filter((problem) => problem !== false)
  const event = EVENTS[step]
  if (event) {
    const target = step === 'propose' || step === 'announce' ? council : fund
    const seen = parseEventLogs({ abi, logs: receipt.logs }).some((log) => log.eventName === event && isAddressEqual(log.address, target))
    if (!seen) wrong.push(`has no ${event} event`)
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
  return (await Promise.all([...receipts, ...rounds])).flat()
}
