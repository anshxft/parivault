import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mostInterest, reconcile, sameShare } from '../src/reconcile.ts'

const books = { putIn: 2_100_000_000n, received: 1_300_000_000n, receivedInShortage: 990_000_000n, stillInFund: 800_000_000n, interestAtMost: 5_000_000n }

test('the books balance when everything put in is paid out or still there', () => {
  assert.deepEqual(reconcile(books), { difference: 0n, exitCostAtMost: 66_000_000n, balanced: true })
  assert.equal(reconcile({ ...books, stillInFund: 784_000_000n }).balanced, true, 'an exit cost of 16 is on its way to those who stay')
  assert.equal(reconcile({ ...books, stillInFund: 805_000_000n }).balanced, true, 'interest was added')
})
test('an hour at 500% a year on 2,100 is a little over one', () => {
  assert.equal(mostInterest(2_100_000_000n, 50_000, 3600n), 1_273_545n)
})
test('missing money and money from nowhere both show', () => {
  assert.equal(reconcile({ ...books, stillInFund: 700_000_000n }).balanced, false)
  assert.equal(reconcile({ ...books, stillInFund: 806_000_000n }).balanced, false)
})

test('shares may differ by the interest of one round, and by no more', () => {
  const held = { a: 1_000_000_000n, b: 1_000_000_000n }
  const paid = (more: bigint) => ({ a: 500_000_000n, b: 500_000_000n + more })
  assert.equal(sameShare(held, paid(0n)), true)
  assert.equal(sameShare(held, paid(50_000n)), true, 'the very first and the very last second of the round')
  assert.equal(sameShare(held, paid(51_000n)), false)
  assert.equal(sameShare({ a: 1n }, paid(0n)), undefined, 'one wallet is missing')
  assert.equal(sameShare(undefined, {}), undefined)
})
