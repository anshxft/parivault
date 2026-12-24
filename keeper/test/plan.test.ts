import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextJobIn, plan, type Policy, type Snapshot } from '../src/plan.ts'

const POLICY: Policy = { payHolders: false }
const HOLDER = '0x0000000000000000000000000000000000000001'
const state = (changes: Partial<Snapshot> = {}): Snapshot => ({
  now: 1000, round: 2, closesAt: 900, roundLength: 300, crowd: 3, minCrowd: 3, disclosureDelay: 100,
  closedRounds: [], locks: [], unpaid: [], ...changes,
})
const jobs = (changes: Partial<Snapshot>, policy = POLICY) => plan(state(changes), policy)

test('closes a finished round once enough wallets moved', () => {
  assert.deepEqual(jobs({}), [{ do: 'closeRound', round: 2 }])
})
test('does not close a round before its end', () => {
  assert.deepEqual(jobs({ closesAt: 1001 }), [])
})
test('never closes an empty round, however old', () => {
  assert.deepEqual(jobs({ crowd: 0, now: 1e9 }), [])
})
test('does not keep one lonely wallet waiting, because nobody can join a finished round', () => {
  assert.deepEqual(jobs({ crowd: 1 }), [{ do: 'closeRound', round: 2 }])
})
const closed = (id: number, closedAt: number) => [{ id, closedAt, crowd: 0, disclosed: false }]
test('starts a lock two rounds after its announcement and at no other time', () => {
  const lock = (announcedIn: number) => [{ id: 0, announcedIn, unlocksAt: 0, returned: false }]
  const early = { closesAt: 2000, closedRounds: closed(1, -199), round: 3 }
  assert.deepEqual(jobs({ ...early, locks: lock(1) }), [{ do: 'startLock', id: 0 }])
  assert.deepEqual(jobs({ ...early, locks: lock(2) }), [])
  assert.deepEqual(jobs({ ...early, locks: lock(3) }), [])
  assert.deepEqual(jobs({ ...early, locks: lock(0) }), [], 'it has lapsed')
  assert.deepEqual(jobs({ ...early, locks: lock(1), closedRounds: closed(1, -200) }), [], 'four round lengths have passed')
})
test('closes empty rounds while a lock waits, but not after it could start', () => {
  const locks = [{ id: 0, announcedIn: 2, unlocksAt: 0, returned: false }]
  assert.deepEqual(jobs({ crowd: 0, locks }), [{ do: 'closeRound', round: 2 }])
  assert.deepEqual(jobs({ crowd: 0, locks, round: 3, closedRounds: closed(2, 700) }), [{ do: 'closeRound', round: 3 }])
  assert.deepEqual(jobs({ crowd: 0, locks, round: 3, closedRounds: closed(2, -200) }), [], 'it has lapsed, so nothing waits')
  assert.deepEqual(jobs({ crowd: 0, locks, round: 4 }), [{ do: 'startLock', id: 0 }])
  assert.deepEqual(jobs({ crowd: 0, locks, closesAt: 1001 }), [])
})
test('a keeper that looks every ten minutes misses the start when somebody moves late in the round of notice', () => {
  // Rounds of 300 seconds. The announcement round closed at 0. A late first move at 599 lets the round of notice end at 899.
  const locks = [{ id: 0, announcedIn: 2, unlocksAt: 0, returned: false }]
  const at = (now: number, round = 3) => jobs({ now, round, crowd: 1, closesAt: 899, locks, closedRounds: closed(2, 0) })
  assert.deepEqual(at(600), [])
  assert.deepEqual(at(899), [{ do: 'closeRound', round: 3 }], 'one that watches is in time')
  assert.deepEqual(at(1199, 4)[0], { do: 'startLock', id: 0 })
  assert.deepEqual(at(1200, 4).filter((job) => job.do === 'startLock'), [])
})
test('returns only matured locks, and before closing the round', () => {
  const locks = [
    { id: 0, announcedIn: 0, unlocksAt: 1000, returned: false },
    { id: 1, announcedIn: 0, unlocksAt: 1001, returned: false },
    { id: 2, announcedIn: 0, unlocksAt: 1, returned: true },
  ]
  assert.deepEqual(jobs({ locks }), [{ do: 'returnLock', id: 0 }, { do: 'closeRound', round: 2 }])
})
test('opens totals only after the delay and only for a big enough crowd', () => {
  const closedRounds = [
    { id: 0, closedAt: 900, crowd: 3, disclosed: false },
    { id: 1, closedAt: 901, crowd: 3, disclosed: false },
    { id: 2, closedAt: 1, crowd: 2, disclosed: false },
    { id: 3, closedAt: 1, crowd: 9, disclosed: true },
  ]
  assert.deepEqual(jobs({ crowd: 0, closedRounds }), [{ do: 'openTotals', round: 0 }])
})
test('pays holders only when asked to', () => {
  assert.deepEqual(jobs({ crowd: 0, unpaid: [HOLDER] }), [])
  assert.deepEqual(jobs({ crowd: 0, unpaid: [HOLDER] }, { ...POLICY, payHolders: true }), [{ do: 'payHolder', holder: HOLDER }])
})
test('knows how long it is until something else becomes due', () => {
  const next = (changes: Partial<Snapshot>) => nextJobIn(state(changes))
  assert.equal(next({ closesAt: 1100 }), 100)
  assert.equal(next({ closesAt: 1100, crowd: 0 }), undefined, 'an empty round is left alone')
  assert.equal(next({ closesAt: 1100, crowd: 0, locks: [{ id: 0, announcedIn: 2, unlocksAt: 0, returned: false }] }), 100, 'unless a lock waits')
  assert.equal(next({}), undefined, 'what is due already is not counted')
  assert.equal(next({ locks: [{ id: 0, announcedIn: 0, unlocksAt: 1030, returned: false }], closesAt: 1100 }), 30)
  assert.equal(next({ closedRounds: [{ id: 0, closedAt: 950, crowd: 3, disclosed: false }, { id: 1, closedAt: 901, crowd: 2, disclosed: false }] }), 50)
})
