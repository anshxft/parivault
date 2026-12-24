import { createServer, type Server } from 'node:http'
import type { Result } from './send.ts'

export type Look = { at: number; round: number; crowd: number; due: number; failures: number; roundsOfGas?: number; nextJobIn?: number }

/** What the keeper last managed to do. Healthy means a complete look at the fund, without failures, not long ago. */
export class Health {
  private last: Look | undefined
  private missed: string | undefined
  private readonly counts = { looks: 0, missedLooks: 0, gas: 0n, jobs: new Map<string, number>() }
  private readonly startedAt: number
  private readonly staleAfterMs: number
  private readonly clock: () => number

  constructor(staleAfterMs: number, clock: () => number = Date.now) {
    this.staleAfterMs = staleAfterMs
    this.clock = clock
    this.startedAt = clock()
  }

  looked(look: Omit<Look, 'at'>) {
    this.last = { ...look, at: this.clock() }
    this.counts.looks++
    this.missed = undefined
  }

  /** A look that did not finish. It counts once there has been no complete one for too long. */
  failed(why: string) {
    this.missed = why
    this.counts.missedLooks++
  }

  ran(job: string, result: Result) {
    const key = `job="${job}",result="${result.status}"`
    this.counts.jobs.set(key, (this.counts.jobs.get(key) ?? 0) + 1)
    if (result.status === 'sent') this.counts.gas += result.gasUsed
  }

  /** Only what is on the chain already, plus the keeper's own state. No wallet address and no endpoint. */
  report() {
    const quietFor = this.clock() - (this.last?.at ?? this.startedAt)
    const stale = quietFor > this.staleAfterMs
    const failures = this.last?.failures ?? 0
    const problem = stale ? this.missed ?? 'No complete look at the fund for too long.'
      : failures > 0 ? `${failures} transactions failed.`
      : this.last?.roundsOfGas === 0 ? 'The wallet is out of gas.' : undefined
    return {
      ok: !problem,
      problem,
      secondsSinceLastLook: this.last ? Math.round(quietFor / 1000) : undefined,
      round: this.last && this.last.round + 1,
      walletsThisRound: this.last?.crowd,
      jobsDue: this.last?.due,
      nextJobInSeconds: this.last?.nextJobIn === undefined ? undefined : Math.max(0, Math.round(this.last.nextJobIn - quietFor / 1000)),
      roundsOfGasLeft: this.last?.roundsOfGas,
    }
  }

  /** The same and the totals since the start, as plain text that Prometheus reads. */
  metrics(): string {
    const { ok, secondsSinceLastLook, roundsOfGasLeft } = this.report()
    const { looks, missedLooks, gas, jobs } = this.counts
    const lines: [string, number | bigint | undefined][] = [
      ['keeper_up', ok ? 1 : 0],
      ['keeper_seconds_since_last_look', secondsSinceLastLook],
      ['keeper_rounds_of_gas_left', roundsOfGasLeft],
      ['keeper_looks_total{result="complete"}', looks],
      ['keeper_looks_total{result="missed"}', missedLooks],
      ['keeper_gas_used_total', gas],
      ...[...jobs].map(([key, count]): [string, number] => [`keeper_jobs_total{${key}}`, count]),
    ]
    return lines.filter(([, value]) => value !== undefined).map(([name, value]) => `${name} ${value}\n`).join('')
  }
}

/** GET /health answers 200 while the keeper is well and 503 when somebody should look at it. GET /metrics has the counters.
 *  Nothing in the report is private, so any website may read it. */
export function serveHealth(health: Health, host: string, port: number): Promise<Server> {
  const server = createServer((request, response) => {
    if (request.method === 'GET' && request.url === '/metrics') {
      response.writeHead(200, { 'content-type': 'text/plain; version=0.0.4', 'cache-control': 'no-store' }).end(health.metrics())
      return
    }
    if (request.method !== 'GET' || request.url !== '/health') { response.writeHead(404).end(); return }
    const report = health.report()
    response.writeHead(report.ok ? 200 : 503, { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' })
    response.end(JSON.stringify(report))
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, host, () => resolve(server))
  })
}
