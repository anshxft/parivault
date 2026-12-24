import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Fund } from '../src/fund.ts'
import { Health } from '../src/health.ts'
import type { Job, Snapshot } from '../src/plan.ts'
import { NotEnoughGas, type Result } from '../src/send.ts'
import { retryAfter, tendOnce, watch } from '../src/service.ts'

const DUTY = { send: true, payHolders: false, fromBlock: 0n }
const QUIET: Snapshot = { now: 1000, round: 2, closesAt: 2000, roundLength: 300, crowd: 0, minCrowd: 3, disclosureDelay: 100, closedRounds: [], locks: [], unpaid: [] }
const OVER: Snapshot = { ...QUIET, closesAt: 900, crowd: 3 }
const sent: Result = { status: 'sent', hash: '0x1', gasUsed: 5n }

/** A fund that gives these answers in turn and then repeats the last one. */
function fake(answers: (Snapshot | Error)[], run: (job: Job) => Promise<Result> = async () => sent, roundsOfGas = 9) {
  const jobs: Job[] = []
  const fund: Fund = {
    snapshot: async () => {
      const answer = answers.length > 1 ? answers.shift()! : answers[0]!
      if (answer instanceof Error) throw answer
      return answer
    },
    run: async (job) => { jobs.push(job); return run(job) },
    roundsOfGas: async () => roundsOfGas,
  }
  return { fund, jobs }
}
const recordPauses = () => { const pauses: number[] = []; return { pauses, pause: async (ms: number) => { pauses.push(ms) } } }

test('waits twice as long after every failure in a row, up to five minutes', () => {
  assert.deepEqual([1, 2, 3, 7, 50].map(retryAfter), [5_000, 10_000, 20_000, 300_000, 300_000])
})
test('one scheduled run survives an endpoint that is down for a moment', async () => {
  const { pauses, pause } = recordPauses()
  const { fund, jobs } = fake([new Error('down'), new Error('down'), OVER, QUIET])
  assert.equal((await tendOnce(fund, DUTY, 4, pause)).failures, 0)
  assert.deepEqual(pauses, [5_000, 10_000])
  assert.deepEqual(jobs, [{ do: 'closeRound', round: 2 }])
})
test('one scheduled run gives up in the end, and at once when the wallet is empty', async () => {
  const { pauses, pause } = recordPauses()
  await assert.rejects(tendOnce(fake([new Error('down')]).fund, DUTY, 3, pause), /down/)
  assert.equal(pauses.length, 2)
  const broke = fake([OVER], async () => { throw new NotEnoughGas('no gas') })
  await assert.rejects(tendOnce(broke.fund, DUTY, 3, pause), /no gas/)
  assert.equal(broke.jobs.length, 1)
})
test('a keeper killed after sending finds the work done and does not repeat it', async () => {
  // The first keeper dies between its transaction and the next look. The second one starts from the chain.
  let state = OVER
  const run = async (): Promise<Result> => { state = { ...QUIET, round: 3 }; throw new Error('killed') }
  const jobs: Job[] = []
  const fund: Fund = { snapshot: async () => state, run: async (job) => { jobs.push(job); return run() }, roundsOfGas: async () => 9 }
  await assert.rejects(tendOnce(fund, DUTY, 1))
  await tendOnce(fund, DUTY, 1)
  assert.equal(jobs.length, 1)
})
test('told to stop, it finishes the transaction it is on and starts no other', async () => {
  const stop = new AbortController()
  const locks = [0, 1].map((id) => ({ id, announcedIn: 0, unlocksAt: 5, returned: false }))
  const { fund, jobs } = fake([{ ...QUIET, locks }], async () => { stop.abort(); return sent })
  await watch(fund, DUTY, new Health(1000), stop.signal, async () => { throw new Error('should not wait') })
  assert.equal(jobs.length, 1)
})
test('keeps looking through failures and shows them in the counters', async () => {
  const stop = new AbortController()
  const pauses: number[] = []
  const health = new Health(1e9)
  const { fund } = fake([new Error('down'), new Error('down'), OVER, QUIET, QUIET], undefined, 2)
  await watch(fund, DUTY, health, stop.signal, async (ms) => { pauses.push(ms); if (pauses.length === 4) stop.abort() })
  assert.deepEqual(pauses, [5_000, 10_000, 60_000, 60_000])
  assert.equal(health.report().roundsOfGasLeft, 2)
  const text = health.metrics()
  assert.match(text, /keeper_looks_total\{result="missed"\} 2\n/)
  assert.match(text, /keeper_jobs_total\{job="closeRound",result="sent"\} 1\n/)
  assert.match(text, /keeper_gas_used_total 5\n/)
})
test('an empty wallet is a problem worth waking somebody for', async () => {
  const health = new Health(1e9)
  health.looked(await tendOnce(fake([QUIET], undefined, 0).fund, DUTY, 1))
  assert.match(health.report().problem!, /gas/)
})
