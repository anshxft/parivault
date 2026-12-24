import { setTimeout as sleep } from 'node:timers/promises'
import { privateKeyToAccount } from 'viem/accounts'
import { connect, type Fund } from './fund.ts'
import { Health, serveHealth, type Look } from './health.ts'
import { HELP, readOptions, type Options } from './options.ts'
import { describe, plan } from './plan.ts'
import { logAsJson, reason, say, unlock } from './terminal.ts'

const LOOK_AGAIN_MS = 60_000
/** Three missed looks. A single slow answer from the endpoint is not a reason to wake anybody. */
const STALE_AFTER_MS = 3 * LOOK_AGAIN_MS

/** One look at the fund. A failed job is reported and the next one still runs. */
async function tend(fund: Fund, options: Options): Promise<Omit<Look, 'at'>> {
  const state = await fund.snapshot(options.payHolders, options.fromBlock)
  const jobs = plan(state, options)
  const where = { round: state.round + 1, wallets: state.crowd }
  if (jobs.length === 0) say(`Nothing to do. Round ${state.round + 1} is open, wallets so far: ${state.crowd}.`, where)
  let failures = 0
  let closed = false
  for (const job of jobs) {
    if (!options.send) { say(`Due: ${describe(job)}`, { ...where, job: job.do }); continue }
    const result = await fund.run(job)
    if (result.status === 'sent') say(`${describe(job)}: done, gas ${result.gasUsed}, ${result.hash}`, { ...where, job: job.do, gas: result.gasUsed, hash: result.hash })
    else say(`${describe(job)}: ${result.status}, ${result.reason}`, { ...where, job: job.do }, result.status === 'failed' ? 'error' : 'info')
    if (result.status === 'failed') failures++
    if (result.status === 'sent' && job.do === 'closeRound') closed = true
  }
  const look = { round: state.round, crowd: state.crowd, due: options.send ? 0 : jobs.length, failures }
  // Closing a round is what makes its payouts due.
  if (!closed || !options.payHolders) return look
  const next = await tend(fund, options)
  return { ...next, failures: failures + next.failures }
}

/** Never gives up: a hosted keeper that quits is only noticed when a round stays open. /health says what is wrong. */
async function watch(fund: Fund, options: Options): Promise<never> {
  const health = new Health(STALE_AFTER_MS)
  if (options.health) {
    await serveHealth(health, options.health.host, options.health.port)
    say(`Health check on http://${options.health.host}:${options.health.port}/health`)
  }
  while (true) {
    try {
      health.looked(await tend(fund, options))
    } catch (error) {
      health.failed(reason(error).split('\n')[0]!)
      say(reason(error), {}, 'error')
    }
    await sleep(LOOK_AGAIN_MS)
  }
}

async function main() {
  const options = readOptions(process.argv.slice(2))
  if (options === 'help') { console.log(HELP); return }
  if (options.jsonLog) logAsJson()
  const account = options.send ? privateKeyToAccount(await unlock(options.account!, options.passwordFile)) : undefined
  if (account) say(`Wallet ${account.address}`)
  const fund = await connect(options.rpc, options.fund, account)

  if (options.watch) return watch(fund, options)
  if ((await tend(fund, options)).failures > 0) process.exitCode = 1
}

main().catch((error) => { console.error(reason(error)); process.exitCode = 1 })
