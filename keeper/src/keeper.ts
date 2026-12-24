import { setTimeout as sleep } from 'node:timers/promises'
import { privateKeyToAccount } from 'viem/accounts'
import { connect, type Fund } from './fund.ts'
import { HELP, readOptions, type Options } from './options.ts'
import { describe, plan } from './plan.ts'
import { NotEnoughGas } from './send.ts'
import { reason, say, unlock } from './terminal.ts'

const LOOK_AGAIN_MS = 60_000

/** One look at the fund. A failed job is reported and the next one still runs. Returns how many failed. */
async function tend(fund: Fund, options: Options): Promise<number> {
  const state = await fund.snapshot(options.payHolders, options.fromBlock)
  const jobs = plan(state, options)
  if (jobs.length === 0) say(`Nothing to do. Round ${state.round + 1} is open, wallets so far: ${state.crowd}.`)
  let failures = 0
  let closed = false
  for (const job of jobs) {
    if (!options.send) { say(`Due: ${describe(job)}`); continue }
    const result = await fund.run(job)
    if (result.status === 'sent') say(`${describe(job)}: done, gas ${result.gasUsed}, ${result.hash}`)
    else say(`${describe(job)}: ${result.status}, ${result.reason}`)
    if (result.status === 'failed') failures++
    if (result.status === 'sent' && job.do === 'closeRound') closed = true
  }
  // Closing a round is what makes its payouts due.
  return closed && options.payHolders ? failures + await tend(fund, options) : failures
}

async function main() {
  const options = readOptions(process.argv.slice(2))
  if (options === 'help') { console.log(HELP); return }
  const account = options.send ? privateKeyToAccount(await unlock(options.account!)) : undefined
  if (account) say(`Wallet ${account.address}`)
  const fund = await connect(options.rpc, options.fund, account)

  if (!options.watch) {
    if (await tend(fund, options) > 0) process.exitCode = 1
    return
  }
  while (true) {
    // The endpoint may be down for a while, so keep watching. An empty wallet will not fill itself.
    await tend(fund, options).catch((error) => {
      if (error instanceof NotEnoughGas) throw error
      say(reason(error))
    })
    await sleep(LOOK_AGAIN_MS)
  }
}

main().catch((error) => { console.error(reason(error)); process.exitCode = 1 })
