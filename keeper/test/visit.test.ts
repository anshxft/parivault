import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Snapshot } from '../src/plan.ts'
import { lastVisit, visit, type Store, type Visit } from '../src/visit.ts'

const quiet: Snapshot = {
  now: 1_000, round: 4, closesAt: 900, roundLength: 300, crowd: 0, minCrowd: 3, disclosureDelay: 1_800, closedRounds: [], locks: [], unpaid: [],
}
const fund = (state: Snapshot) => async () => ({ snapshot: async () => state })
function memory(): Store {
  const kept = new Map<string, Visit>()
  return { get: async (key) => kept.get(key), set: async (key, value) => { kept.set(key, value) } }
}

test('a visit is remembered with what was due', async () => {
  const store = memory()
  const before = Math.floor(Date.now() / 1000)
  const seen = await visit(fund({ ...quiet, crowd: 2 }), 0n, store)
  assert.ok(seen.at >= before)
  assert.deepEqual({ ...seen, at: 0 }, { at: 0, succeeded: true, round: 5, due: ['Close round 5'] })
  assert.deepEqual(await lastVisit(store), seen)
  assert.deepEqual((await visit(fund(quiet), 0n, store)).due, [], 'an empty round is left alone')
})
test('a visit that failed replaces the good one before it, and claims nothing about the fund', async () => {
  const store = memory()
  await visit(fund(quiet), 0n, store)
  const failed = await visit(async () => { throw new Error('No endpoint answers.') }, 0n, store)
  assert.deepEqual(Object.keys(failed), ['at', 'succeeded'])
  assert.deepEqual(await lastVisit(store), failed)
})
test('without a record nothing is known', async () => {
  assert.equal(await lastVisit(memory()), null)
})
