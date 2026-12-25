import type { Fund } from './fund.ts'
import { describe, plan } from './plan.ts'
import { reason, say } from './terminal.ts'

/** What the site tells about the hosted keeper. Everything in it can be read from the public chain. */
export type Visit = { at: number; succeeded: boolean; round?: number; due?: string[] }
export type Store = { get: (key: string) => Promise<unknown>; set: (key: string, value: Visit, options: { ttl: number }) => Promise<void> }

const KEY = 'last-visit'
const KEEP_SECONDS = 7 * 24 * 60 * 60

/** Looks at the fund once and says what is due. It has no wallet, so it can send nothing. */
export async function visit(open: () => Promise<Pick<Fund, 'snapshot'>>, fromBlock: bigint, store: Store): Promise<Visit> {
  const at = Math.floor(Date.now() / 1000)
  const seen = await open().then((fund) => fund.snapshot(false, fromBlock)).then(
    (state): Visit => ({ at, succeeded: true, round: state.round + 1, due: plan(state, { payHolders: false }).map(describe) }),
    (error: unknown): Visit => { say(reason(error), {}, 'error'); return { at, succeeded: false } },
  )
  await store.set(KEY, seen, { ttl: KEEP_SECONDS })
  return seen
}

/** The store may forget. Then nothing is known, and the site has to say so. */
export async function lastVisit(store: Store): Promise<Visit | null> {
  return ((await store.get(KEY)) as Visit | null | undefined) ?? null
}
