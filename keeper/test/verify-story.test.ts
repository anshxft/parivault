import assert from 'node:assert/strict'
import { test } from 'node:test'
import { encodeAbiParameters, encodeEventTopics, type Address, type Hash, type Log } from 'viem'
import { fundAbi } from '../../web/src/fund/abi.ts'
import { problemsInside, problemsWithReceipt, problemsWithRound, type Receipt, type StoryFile } from '../src/verify-story.ts'

const address = (digit: string) => `0x${digit.repeat(40)}` as Address
const [FUND, COUNCIL, MANAGER, OTHER] = [address('1'), address('2'), address('3'), address('4')]
const said = { step: 'collect', by: 'manager', hash: `0x${'a'.repeat(64)}` as Hash, block: 7, gasUsed: 5, from: MANAGER, to: FUND }
const story: StoryFile = {
  complete: true, fund: FUND, council: COUNCIL, wallets: { manager: MANAGER }, transactions: [said],
  rounds: [
    { name: 'normal', round: 2, walletsThatMoved: 1, closedAt: '2027-01-01T00:00:00.000Z', payouts: { second: '100000000' } },
    { name: 'shortage', round: 3, walletsThatMoved: 3, closedAt: '2027-01-01T00:05:00.000Z', totals: { requested: '2000000', paid: '1000000' }, held: { manager: '1000000', second: '999000' }, sameShare: true, payouts: { manager: '500000', second: '499500' } },
    { name: 'recovery', round: 4, walletsThatMoved: 2, closedAt: '2027-01-01T01:05:00.000Z', payouts: { manager: '400' } },
  ],
  books: { putIn: '100999900', received: '100999900', receivedInShortage: '999500', stillInFund: '0', interestAtMost: '0', balanced: true, positions: { manager: '0' } },
}
const settled = (from: Address, epoch = 2n, holder = MANAGER): Log => ({
  address: from, topics: encodeEventTopics({ abi: fundAbi, eventName: 'Settled', args: { holder, epoch } }),
  data: encodeAbiParameters([], []), blockNumber: 7n, blockHash: said.hash, logIndex: 0, transactionHash: said.hash, transactionIndex: 0, removed: false,
} as unknown as Log)
const receipt: Receipt = { status: 'success', blockNumber: 7n, gasUsed: 5n, from: MANAGER, to: FUND, logs: [settled(FUND)] }

test('a true story has no problems', () => {
  assert.deepEqual(problemsInside(story), [])
  assert.deepEqual(problemsWithReceipt(story, said, receipt), [])
  assert.deepEqual(problemsWithRound(story.rounds[1]!, { crowd: 3, sealedAt: BigInt(Date.parse('2027-01-01T00:05:00Z') / 1000), disclosed: true }), [])
})
test('a successful transaction that did something else does not pass', () => {
  const problems = (changes: Partial<Receipt>) => problemsWithReceipt(story, said, { ...receipt, ...changes }).join()
  assert.match(problems({ logs: [] }), /no Settled event/)
  assert.match(problems({ logs: [settled(OTHER)] }), /no Settled event/, 'another contract can announce the same')
  assert.match(problems({ logs: [settled(FUND, 1n)] }), /no Settled event/, 'another round')
  assert.match(problems({ logs: [settled(FUND, 2n, OTHER)] }), /no Settled event/, 'somebody else')
  assert.match(problems({ from: OTHER }), /another wallet/)
  assert.match(problems({ to: OTHER }), /another contract/)
  assert.match(problems({ status: 'reverted' }), /failed/)
  assert.match(problems({ blockNumber: 8n }), /another block/)
})
test('a file with gaps or impossible amounts does not pass', () => {
  const problems = (changes: Partial<StoryFile>) => problemsInside({ ...story, ...changes }).join()
  assert.match(problems({ rounds: story.rounds.slice(0, 2) }), /recovery round is missing/)
  assert.match(problems({ transactions: [said, said] }), /twice/)
  assert.match(problems({ books: undefined }), /books are missing/)
  assert.match(problems({ books: { ...story.books!, received: '500000000' } }), /do not balance/, 'whatever the file claims')
  assert.match(problems({ rounds: story.rounds.map((r) => ({ ...r, payouts: { manager: '1000001' } })) }), /more than its total/)
  assert.match(problems({ rounds: story.rounds.map((r) => (r.name === 'normal' ? { ...r, payouts: { second: '99999999' } } : r)) }), /exactly/)
  assert.match(problems({ rounds: story.rounds.map((r) => (r.totals ? { ...r, totals: { requested: '1000', paid: '1000' } } : r)) }), /was not short/)
  assert.match(problems({ books: { ...story.books!, positions: { manager: '1' } } }), /left something/)
  assert.match(problems({ complete: false }), /Not every amount/)
})
test('a run in which somebody got a better share does not pass', () => {
  const run = (changes: Partial<StoryFile['rounds'][number]>) => problemsInside({ ...story, rounds: story.rounds.map((r) => (r.name === 'shortage' ? { ...r, ...changes } : r)) }).join()
  assert.doesNotMatch(run({ payouts: { manager: '500020', second: '499500' } }), /same share/, 'a few minutes of interest')
  assert.match(run({ sameShare: false }), /same share/, 'the website would show the verdict of the file')
  assert.match(run({ payouts: { manager: '501000', second: '498500' } }), /same share/)
  assert.match(run({ held: undefined }), /what each wallet held/)
  assert.match(run({ held: { manager: '1000000' } }), /what each wallet held/)
})
test('a round is held against the fund', () => {
  assert.equal(problemsWithRound(story.rounds[1]!, { crowd: 4, sealedAt: 1n, disclosed: false }).length, 3)
})
