export type State = 'loading' | 'pending' | 'verified' | 'unavailable' | 'stale' | 'failed'
export const STATE_NAMES: Record<State, string> = {
  loading: 'Asking', pending: 'Not yet', verified: 'Checked', unavailable: 'No answer', stale: 'Out of date', failed: 'Failed',
}

/** BNB testnet makes a block about every second. When the newest one is this old, the page is behind. */
const OLDEST_BLOCK = 60
/** Vercel starts the keeper every 15 minutes, up to 15 minutes late. */
const OLDEST_VISIT = 45 * 60

export const blockState = (age: number): State => (Math.abs(age) > OLDEST_BLOCK ? 'stale' : 'verified')

/** What the hosted keeper noted on its last visit: see keeper/src/visit.ts. `due` is missing when it could not read the fund. */
export type KeeperVisit = { at: number; succeeded: boolean; due?: string[] }
export type KeeperStatus = { state: State; text: string }

/** Says what the hosted keeper noted, and never more. It has no wallet, so it must not sound as if it did the work. */
export function keeperStatus(visit: KeeperVisit | null, now: number): KeeperStatus {
  if (!visit) return { state: 'pending', text: 'Set up, but there is no record of a visit yet.' }
  const { at, succeeded, due } = visit
  const ago = agoText(now - at)
  if (!succeeded || !due) return { state: 'failed', text: `Its last visit failed, ${ago}.` }
  if (now - at > OLDEST_VISIT) return { state: 'stale', text: `It last looked ${ago}, which is too long.` }
  const found = due.length === 0 ? 'Nothing was due.' : `Due then: ${due.join(', ')}. It has no wallet, so somebody has to press the button on the fund page.`
  return { state: 'verified', text: `It last looked at the fund ${ago}. ${found}` }
}

export function agoText(seconds: number): string {
  if (seconds < 90) return 'a moment ago'
  if (seconds < 90 * 60) return `${Math.round(seconds / 60)} minutes ago`
  if (seconds < 36 * 60 * 60) return `${Math.round(seconds / 3600)} hours ago`
  return `${Math.round(seconds / 86_400)} days ago`
}

/** When a closed round's totals can be published. Nothing does that by itself, so they can wait for longer than the delay. */
export function publishText(opensAt: number, now: number, date: string): string {
  if (now < opensAt) return `Not published yet. Anyone can publish them from ${date} (local time).`
  return 'Not published yet. Anyone can publish them now, with a wallet on the fund page.'
}

export type RoundState = 'hidden' | 'waiting' | 'ready' | 'published'
export const ROUND_STATES: Record<RoundState, string> = {
  hidden: 'Totals hidden for good', waiting: 'Closed, totals wait for the delay', ready: 'Totals can be published', published: 'Totals published',
}

/** Where the totals of a closed round stand, by the same rules as `disclose` in Parivault.sol. */
export function roundState(round: { crowd: number; disclosed: boolean; opensAt: number }, minCrowd: number, now: number): RoundState {
  if (round.crowd < minCrowd) return 'hidden'
  if (round.disclosed) return 'published'
  return now < round.opensAt ? 'waiting' : 'ready'
}
