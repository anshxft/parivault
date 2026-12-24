import { createServer, type Server } from 'node:http'

export type Look = { at: number; round: number; crowd: number; due: number; failures: number }

/** What the keeper last managed to do. Healthy means a complete look at the fund, without failures, not long ago. */
export class Health {
  private last: Look | undefined
  private problem: string | undefined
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
    this.problem = look.failures > 0 ? `${look.failures} transactions failed.` : undefined
  }

  failed(problem: string) {
    this.problem = problem
  }

  /** Only what is on the chain already, plus the keeper's own state. No wallet address and no endpoint. */
  report() {
    const quietFor = this.clock() - (this.last?.at ?? this.startedAt)
    const stale = quietFor > this.staleAfterMs
    const problem = this.problem ?? (stale ? 'No complete look at the fund for too long.' : undefined)
    return {
      ok: !problem,
      problem,
      secondsSinceLastLook: this.last ? Math.round(quietFor / 1000) : undefined,
      round: this.last && this.last.round + 1,
      walletsThisRound: this.last?.crowd,
      jobsDue: this.last?.due,
    }
  }
}

/** GET /health answers 200 while the keeper is well and 503 when somebody should look at it. */
export function serveHealth(health: Health, host: string, port: number): Promise<Server> {
  const server = createServer((request, response) => {
    if (request.method !== 'GET' || request.url !== '/health') { response.writeHead(404).end(); return }
    const report = health.report()
    response.writeHead(report.ok ? 200 : 503, { 'content-type': 'application/json', 'cache-control': 'no-store' })
    response.end(JSON.stringify(report))
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, host, () => resolve(server))
  })
}
