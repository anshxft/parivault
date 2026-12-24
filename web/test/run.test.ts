import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sameShare, sharesOf, type PlayedRound } from '../src/proof/run.ts'

const round: PlayedRound = {
  name: 'shortage', round: 4, walletsThatMoved: 3, closedAt: '2027-01-01T00:00:00.000Z',
  held: { manager: '250000000', second: '875000000', third: '875000000' },
  payouts: { manager: '123046875', second: '430664062', third: '430664062' },
}

test('unequal amounts can be the same share', () => {
  const shares = sharesOf(round)
  assert.equal(shares[0]?.percent, 49.2187)
  assert.equal(sameShare(shares), true)
})
test('a better share for one wallet is noticed', () => {
  assert.equal(sameShare(sharesOf({ ...round, payouts: { ...round.payouts, manager: '125000000' } })), false)
})
test('an amount that could not be read is left out and nothing is claimed', () => {
  const { manager: _, ...rest } = round.payouts
  const shares = sharesOf({ ...round, payouts: rest })
  assert.equal(shares[0]?.paid, undefined)
  assert.equal(sameShare(shares), undefined)
  assert.equal(sameShare(sharesOf({ ...round, held: undefined })), undefined)
})
test('a payout of nothing is a share of zero, not a missing one', () => {
  assert.equal(sharesOf({ ...round, payouts: { ...round.payouts, manager: '0' } })[0]?.percent, 0)
})
