import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blockState, keeperStatus, publishText, roundState } from '../src/proof/status.ts'

const NOW = 1_800_000_000
const visit = { at: NOW - 600, succeeded: true, due: [] as string[] }

test('the keeper is only called checked after a recent visit that worked', () => {
  assert.equal(keeperStatus(visit, NOW).state, 'verified')
  assert.equal(keeperStatus({ ...visit, at: NOW - 46 * 60 }, NOW).state, 'stale')
  assert.equal(keeperStatus({ ...visit, succeeded: false }, NOW).state, 'failed')
  assert.equal(keeperStatus({ at: visit.at, succeeded: true }, NOW).state, 'failed', 'without a list nothing is known')
  assert.equal(keeperStatus(null, NOW).state, 'pending')
})

test('totals that can be published are not announced for a time that has passed', () => {
  assert.match(publishText(NOW + 60, NOW, '14:12'), /from 14:12/)
  assert.match(publishText(NOW, NOW, '14:12'), /can publish them now/)
})

test('what is due is named, and nobody is told that the keeper did it', () => {
  assert.match(keeperStatus(visit, NOW).text, /10 minutes ago. Nothing was due/)
  assert.match(keeperStatus({ ...visit, due: ['Close round 5'] }, NOW).text, /Due then: Close round 5. It has no wallet/)
})

test('an old block means the page is behind', () => {
  assert.equal(blockState(3), 'verified')
  assert.equal(blockState(61), 'stale')
  assert.equal(blockState(-3600), 'stale', 'this device is behind, so nothing can be said')
})

test('a closed round is named by the rules of the contract', () => {
  const round = { crowd: 3, disclosed: false, opensAt: NOW }
  assert.equal(roundState(round, 3, NOW - 1), 'waiting')
  assert.equal(roundState(round, 3, NOW), 'ready')
  assert.equal(roundState({ ...round, disclosed: true }, 3, NOW), 'published')
  assert.equal(roundState({ ...round, crowd: 2 }, 3, NOW + 1e6), 'hidden', 'two wallets are never enough, however long one waits')
})
