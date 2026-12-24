import assert from 'node:assert/strict'
import { test } from 'node:test'
import { plan, type Policy, type Snapshot } from '../src/plan.ts'

const POLICY: Policy = { patience: 600, payHolders: false }
const HOLDER = '0x0000000000000000000000000000000000000001'
const state = (changes: Partial<Snapshot> = {}): Snapshot => ({
  now: 1000, round: 2, closesAt: 900, crowd: 3, minCrowd: 3, disclosureDelay: 100,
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
test('holds a quiet round open, then closes it when patience runs out', () => {
  assert.deepEqual(jobs({ crowd: 1, now: 1499 }), [])
  assert.deepEqual(jobs({ crowd: 1, now: 1500 }), [{ do: 'closeRound', round: 2 }])
})
test('returns only matured locks, and before closing the round', () => {
  const locks = [
    { id: 0, unlocksAt: 1000, returned: false },
    { id: 1, unlocksAt: 1001, returned: false },
    { id: 2, unlocksAt: 1, returned: true },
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
