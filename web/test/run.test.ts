import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sharesOf, type PlayedRound } from '../src/proof/run.ts'

const round: PlayedRound = {
  name: 'shortage', round: 4, walletsThatMoved: 3, closedAt: '2027-01-01T00:00:00.000Z',
  held: { manager: '250000000', second: '875000000', third: '875000000' },
  payouts: { manager: '123046875', second: '430664062', third: '430664062' },
}

test('a share is the payout out of what the wallet held', () => {
  assert.deepEqual(sharesOf(round).map(({ percent }) => percent), [49.2187, 49.2187, 49.2187])
})
test('an amount that could not be read is left out, never guessed', () => {
  const [first, second] = sharesOf({ ...round, payouts: { second: 'unreadable' } })
  assert.equal(first?.paid, undefined)
  assert.equal(second?.percent, undefined)
  assert.equal(sharesOf({ ...round, held: undefined })[2]?.percent, undefined)
})
test('a payout of nothing is a share of zero, not a missing one', () => {
  assert.equal(sharesOf({ ...round, payouts: { ...round.payouts, manager: '0' } })[0]?.percent, 0)
})
