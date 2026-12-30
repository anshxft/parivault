import { setTimeout as sleep } from 'node:timers/promises'
import type { Fund } from './fund.ts'
import type { Health, Look } from './health.ts'
import { describe, isDone, nextJobIn, plan, type Job, type Policy } from './plan.ts'
import { NotEnoughGas, type Result } from './send.ts'
import { reason, say } from './terminal.ts'

const LOOK_AGAIN_MS = 60_000
const FIRST_RETRY_MS = 5_000
const LONGEST_RETRY_MS = 5 * 60_000
const LOW_ON_GAS = 3
/** Failures in a row before the endpoints are chosen again. */
const RENEW_AFTER = 3
/** Endpoints run a little behind each other, so a job is tried just after its time. */
const AFTER_ITS_TIME_SECONDS = 3

export type Duty = Policy & { send: boolean; fromBlock: bigint }
type Pause = (ms: number, stop: AbortSignal) => Promise<void>

/**
 * One look at the fund, and whatever is due. Everything is worked out from the chain each time, so a keeper that was
 * killed halfway simply goes on. A job the fund refuses is reported and the next one still runs.
 */
export async function tend(fund: Fund, duty: Duty, stop?: AbortSignal, health?: Health): Promise<Omit<Look, 'at'>> {
  const state = await fund.snapshot(duty.payHolders, duty.fromBlock)
  const jobs = plan(state, duty)
  const where = { round: state.round + 1, wallets: state.crowd }
  if (jobs.length === 0) say(`Nothing to do. Round ${state.round + 1} is open, wallets so far: ${state.crowd}.`, where)
  let failures = 0
  let closed = false
  for (const job of jobs) {
    // A transaction on its way is always waited for. Only the next one is not started.
    if (stop?.aborted) break
    if (!duty.send) { say(`Due: ${describe(job)}`, { ...where, job: job.do }); continue }
    const result = await unlessDoneByOthers(fund, duty, job, await fund.run(job))
    health?.ran(job.do, result)
    if (result.status === 'sent') say(`${describe(job)}: done, gas ${result.gasUsed}, ${result.hash}`, { ...where, job: job.do, gas: result.gasUsed, hash: result.hash })
    else say(`${describe(job)}: ${result.status}, ${result.reason}`, { ...where, job: job.do }, result.status === 'failed' ? 'error' : 'info')
    if (result.status === 'failed') failures++
    if (result.status === 'sent' && job.do === 'closeRound') closed = true
  }
  // Closing a round is what makes its payouts and the next lock due.
  if (closed && !stop?.aborted) {
    const next = await tend(fund, duty, stop, health)
    return { ...next, failures: failures + next.failures }
  }
  const roundsOfGas = duty.send ? await fund.roundsOfGas() : undefined
  if (roundsOfGas !== undefined && roundsOfGas < LOW_ON_GAS) say(`The wallet can pay for ${roundsOfGas} more rounds. Send it some test BNB.`, { roundsOfGas }, 'error')
  return { round: state.round, crowd: state.crowd, due: duty.send ? 0 : jobs.length, failures, roundsOfGas, nextJobIn: nextJobIn(state) }
}

/**
 * Two keepers can send the same job in the same block. The second transaction is reverted, which is no reason to wake anybody:
 * the work is done. If the chain cannot be read now, nobody knows that, and the failure stands.
 *
 * A job that the fund refuses before anything is sent is also looked up: if it is still due, somebody has to know.
 */
async function unlessDoneByOthers(fund: Fund, duty: Duty, job: Job, result: Result): Promise<Result> {
  if (result.status === 'sent') return result
  const now = await fund.snapshot(duty.payHolders, duty.fromBlock).catch(() => undefined)
  if (!now) return result
  if (isDone(job, now)) return { status: 'skipped', reason: 'somebody else was faster' }
  return result.status === 'failed' ? result : { status: 'failed', reason: `the fund refuses it with ${result.reason}, and it is still due` }
}

/** Twice as long after each failure in a row, up to five minutes. */
export const retryAfter = (failuresInARow: number) => Math.min(FIRST_RETRY_MS * 2 ** (failuresInARow - 1), LONGEST_RETRY_MS)

/** For a scheduler that starts the keeper again and again. An endpoint that is down for a moment does not fail the run. */
export async function tendOnce(fund: Fund, duty: Duty, tries: number, pause: Pause = nap): Promise<Omit<Look, 'at'>> {
  for (let failed = 1; ; failed++) {
    try {
      return await tend(fund, duty)
    } catch (error) {
      if (failed >= tries || error instanceof NotEnoughGas) throw error
      say(`${reason(error)} Trying again.`, { failed }, 'error')
      await pause(retryAfter(failed), new AbortController().signal)
    }
  }
}

/**
 * The same, but it stays up to `stayMs` for a job whose time is about to come. A scheduler that comes by now and then,
 * and often late, would otherwise leave a round open that ended a minute after it left.
 */
export async function tendFor(fund: Fund, duty: Duty, tries: number, stayMs: number, pause: Pause = nap): Promise<{ failures: number }> {
  let left = stayMs
  let failures = 0
  while (true) {
    const look = await tendOnce(fund, duty, tries, pause)
    failures += look.failures
    if (!duty.send || look.nextJobIn === undefined) return { failures }
    const ms = (look.nextJobIn + AFTER_ITS_TIME_SECONDS) * 1000
    if (ms > left) return { failures }
    say(`The next job is due in ${look.nextJobIn} seconds. Staying for it.`)
    await pause(ms, new AbortController().signal)
    left -= ms
  }
}

/**
 * Goes on until told to stop: a hosted keeper that quits is only noticed when a round stays open. /health says what is wrong.
 * `renew` connects again, so that an endpoint that is back, or another that is not stuck, gets its turn.
 */
export async function watch(fund: Fund, duty: Duty, health: Health, stop: AbortSignal, pause: Pause = nap, renew?: () => Promise<Fund>): Promise<void> {
  let failed = 0
  while (!stop.aborted) {
    try {
      if (renew && failed > 0 && failed % RENEW_AFTER === 0) fund = await renew()
      const look = await tend(fund, duty, stop, health)
      if (stop.aborted) return
      health.looked(look)
      failed = 0
    } catch (error) {
      health.failed(reason(error).split('\n')[0]!)
      say(reason(error), { failed: ++failed }, 'error')
    }
    await pause(failed > 0 ? retryAfter(failed) : LOOK_AGAIN_MS, stop)
  }
}

async function nap(ms: number, signal: AbortSignal) {
  try { await sleep(ms, undefined, { signal }) } catch (error) { if (!signal.aborted) throw error }
}
