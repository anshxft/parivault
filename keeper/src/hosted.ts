/**
 * The addresses on Vercel: `web/api/keep.ts` for its scheduler, which nobody else can call, `web/api/keeper.ts` for the site,
 * and `web/api/health.ts` for an uptime monitor.
 */
import { getCache } from '@vercel/functions'
import { connect } from './fund.ts'
import { BACKUP_RPC, LIVE_BLOCK, LIVE_FUND, PUBLIC_RPC } from './options.ts'
import { lastVisit, visit, wellbeing } from './visit.ts'

const store = () => getCache({ namespace: 'parivault-keeper' })

export async function keep(): Promise<Response> {
  const seen = await visit(() => connect([PUBLIC_RPC, BACKUP_RPC], LIVE_FUND), BigInt(LIVE_BLOCK), store())
  console.log(JSON.stringify(seen))
  return Response.json(seen, { status: seen.succeeded ? 200 : 502 })
}

export async function tell(): Promise<Response> {
  return Response.json({ visit: await lastVisit(store()) }, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60' } })
}

/** 200 while the fund is looked at and looked after, 503 when a person should come. */
export async function health(): Promise<Response> {
  const report = wellbeing(await lastVisit(store()), Math.floor(Date.now() / 1000))
  return Response.json(report, { status: report.ok ? 200 : 503, headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60' } })
}
