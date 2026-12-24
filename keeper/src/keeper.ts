import { privateKeyToAccount } from 'viem/accounts'
import { connect } from './fund.ts'
import { Health, serveHealth } from './health.ts'
import { HELP, readOptions } from './options.ts'
import { tendFor, watch } from './service.ts'
import { logAsJson, reason, say, unlock } from './terminal.ts'

/** Long enough for three missed looks. A single slow answer from the endpoint is not a reason to wake anybody. */
const STALE_AFTER_MS = 3 * 60_000
const TRIES = 4

async function main() {
  const options = readOptions(process.argv.slice(2))
  if (options === 'help') { console.log(HELP); return }
  if (options.jsonLog) logAsJson()
  const account = options.send ? privateKeyToAccount(await unlock(options.account!, options.passwordFile)) : undefined
  if (account) say(`Wallet ${account.address}`)
  const open = () => connect(options.rpcs, options.fund, account)
  const fund = await open()
  // Only advice, so an endpoint that is down must not stop the start.
  if (await fund.isOnCouncil().catch(() => false)) say('This wallet is on the council. The keeper needs no rights: give it a wallet of its own.', {}, 'error')

  if (!options.watch) {
    if ((await tendFor(fund, options, TRIES, options.waitMinutes * 60_000)).failures > 0) process.exitCode = 1
    return
  }
  const stop = new AbortController()
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => { say(`${signal}: stopping once the current transaction is through.`); stop.abort() })
  }
  const health = new Health(STALE_AFTER_MS)
  const server = options.health && await serveHealth(health, options.health.host, options.health.port)
  if (options.health) say(`Health check on http://${options.health.host}:${options.health.port}/health, counters on /metrics`)
  await watch(fund, options, health, stop.signal, undefined, open)
  server?.closeAllConnections()
  server?.close()
  say('Stopped.')
}

main().catch((error) => { console.error(reason(error)); process.exitCode = 1 })
