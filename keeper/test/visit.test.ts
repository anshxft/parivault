import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Snapshot } from '../src/plan.ts'
import { lastVisit, visit, wellbeing, type Store, type Visit } from '../src/visit.ts'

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
  assert.deepEqual({ ...seen, at: 0, waitingSince: {} }, { at: 0, succeeded: true, round: 5, due: ['Close round 5'], waitingSince: {} })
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
test('the health check is well after a good visit, and says why when it is not', () => {
  const now = 1_000_000
  const good: Visit = { at: now - 600, succeeded: true, round: 5, due: [] }
  assert.deepEqual(wellbeing(good, now), { ok: true, problem: undefined, secondsSinceLastLook: 600, round: 5, due: [] })
  assert.match(wellbeing(null, now).problem!, /no record/i)
  assert.match(wellbeing({ at: now - 600, succeeded: false }, now).problem!, /could not read/)
  assert.match(wellbeing({ ...good, at: now - 46 * 60 }, now).problem!, /46 minutes/)
})
test('work that lies around becomes a problem, and work that was just found does not', async () => {
  const store = memory()
  const waiting = { ...quiet, crowd: 2 }
  const first = await visit(fund(waiting), 0n, store)
  assert.deepEqual(first.waitingSince, { 'Close round 5': first.at })
  assert.equal(wellbeing(first, first.at + 60).ok, true)
  const longAgo = { 'Close round 5': first.at - 2 * 60 * 60 }
  await store.set('last-visit', { ...first, waitingSince: longAgo }, { ttl: 1 })
  const failed = await visit(async () => { throw new Error('No endpoint answers.') }, 0n, store)
  assert.deepEqual(failed.waitingSince, longAgo, 'a missed look does not start the clock again')
  const later = await visit(fund(waiting), 0n, store)
  assert.match(wellbeing(later, later.at).problem!, /due for 120 minutes.*Close round 5/)
  const next = await visit(fund({ ...waiting, round: 5 }), 0n, store)
  assert.deepEqual(next.waitingSince, { 'Close round 6': next.at }, 'the next round has not waited yet')
  assert.equal(wellbeing(next, next.at).ok, true)
  assert.equal((await visit(fund(quiet), 0n, store)).waitingSince, undefined)
})
