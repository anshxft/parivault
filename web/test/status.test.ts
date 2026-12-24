import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blockState, keeperStatus } from '../src/proof/status.ts'

const NOW = 1_800_000_000
const run = { at: NOW - 600, finished: true, succeeded: true, url: 'https://example.test' }

test('the keeper is only called checked after a recent visit that worked', () => {
  assert.equal(keeperStatus(run, NOW).state, 'verified')
  assert.equal(keeperStatus({ ...run, at: NOW - 3 * 3600 }, NOW).state, 'stale')
  assert.equal(keeperStatus({ ...run, succeeded: false }, NOW).state, 'failed')
  assert.equal(keeperStatus({ ...run, finished: false }, NOW).state, 'loading')
  assert.equal(keeperStatus('not hosted', NOW).state, 'pending')
  assert.equal(keeperStatus('never ran', NOW).state, 'pending')
})

test('an old block means the page is behind', () => {
  assert.equal(blockState(3), 'verified')
  assert.equal(blockState(61), 'stale')
  assert.equal(blockState(-3600), 'stale', 'this device is behind, so nothing can be said')
})
