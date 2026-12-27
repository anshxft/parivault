import type { Fund } from './fund.ts'
import { describe, plan } from './plan.ts'
import { reason, say } from './terminal.ts'

/** What the site tells about the hosted keeper. Everything in it can be read from the public chain. */
export type Visit = { at: number; succeeded: boolean; round?: number; due?: string[]; waitingSince?: Record<string, number> }
export type Store = { get: (key: string) => Promise<unknown>; set: (key: string, value: Visit, options: { ttl: number }) => Promise<void> }

const KEY = 'last-visit'
const KEEP_SECONDS = 7 * 24 * 60 * 60
/** Vercel starts a look every 15 minutes, up to 15 minutes late. The proof page uses the same limit. */
const OLDEST_LOOK = 45 * 60
/** Long enough for a keeper elsewhere, or a visitor, to do the work first. */
const LONGEST_WAIT = 60 * 60

/** Looks at the fund once and says what is due. It has no wallet, so it can send nothing. */
export async function visit(open: () => Promise<Pick<Fund, 'snapshot'>>, fromBlock: bigint, store: Store): Promise<Visit> {
  const at = Math.floor(Date.now() / 1000)
  const waiting = (await lastVisit(store))?.waitingSince
  const seen = await open().then((fund) => fund.snapshot(false, fromBlock)).then(
    (state): Visit => {
      const due = plan(state, { payHolders: false }).map(describe)
      return { at, succeeded: true, round: state.round + 1, due, ...(due.length > 0 && { waitingSince: Object.fromEntries(due.map((job) => [job, waiting?.[job] ?? at])) }) }
    },
    (error: unknown): Visit => { say(reason(error), {}, 'error'); return { at, succeeded: false, ...(waiting && { waitingSince: waiting }) } },
  )
  await store.set(KEY, seen, { ttl: KEEP_SECONDS })
  return seen
}

/** The store may forget. Then nothing is known, and the site has to say so. */
export async function lastVisit(store: Store): Promise<Visit | null> {
  return ((await store.get(KEY)) as Visit | null | undefined) ?? null
}

/** For an uptime monitor, which only reads whether it is well. A person gets the reason. */
export function wellbeing(visit: Visit | null, now: number) {
  if (!visit) return { ok: false, problem: 'There is no record of a look at the fund.' }
  const age = now - visit.at
  const late = Object.entries(visit.waitingSince ?? {}).filter(([, since]) => now - since > LONGEST_WAIT)
  const problem = !visit.succeeded ? 'The last look could not read the fund.'
    : age > OLDEST_LOOK ? `The last look was ${Math.round(age / 60)} minutes ago.`
    : late.length > 0 ? `Nobody has done this, due for ${Math.round((now - Math.min(...late.map(([, since]) => since))) / 60)} minutes: ${late.map(([job]) => job).join(', ')}.` : undefined
  return { ok: !problem, problem, secondsSinceLastLook: age, round: visit.round, due: visit.due }
}
