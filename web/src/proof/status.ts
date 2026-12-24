export type State = 'loading' | 'pending' | 'verified' | 'unavailable' | 'stale' | 'failed'
export const STATE_NAMES: Record<State, string> = {
  loading: 'Asking', pending: 'Not yet', verified: 'Checked', unavailable: 'No answer', stale: 'Out of date', failed: 'Failed',
}

/** BNB testnet makes a block about every second. When the newest one is this old, the page is behind. */
const OLDEST_BLOCK = 60
/** GitHub starts the keeper every ten minutes, but may be an hour late when it is busy. */
const OLDEST_VISIT = 2 * 60 * 60

export const blockState = (age: number): State => (Math.abs(age) > OLDEST_BLOCK ? 'stale' : 'verified')

export type KeeperRun = { at: number; finished: boolean; succeeded: boolean; url: string }
export type KeeperStatus = { state: State; text: string; url?: string }

/** Says what GitHub knows about the hosted keeper, and never more. */
export function keeperStatus(run: KeeperRun | 'not hosted' | 'never ran', now: number): KeeperStatus {
  if (run === 'not hosted') return { state: 'pending', text: 'Not hosted yet. Anyone can close a round by hand on the fund page.' }
  if (run === 'never ran') return { state: 'pending', text: 'Set up, but it has not looked at the fund yet.' }
  const { at, finished, succeeded, url } = run
  const ago = agoText(now - at)
  if (!finished) return { state: 'loading', text: 'Looking at the fund right now.', url }
  if (!succeeded) return { state: 'failed', text: `Its last visit failed, ${ago}.`, url }
  if (now - at > OLDEST_VISIT) return { state: 'stale', text: `It last looked ${ago}, which is too long.`, url }
  return { state: 'verified', text: `It last looked at the fund ${ago}.`, url }
}

export function agoText(seconds: number): string {
  if (seconds < 90) return 'a moment ago'
  if (seconds < 90 * 60) return `${Math.round(seconds / 60)} minutes ago`
  if (seconds < 36 * 60 * 60) return `${Math.round(seconds / 3600)} hours ago`
  return `${Math.round(seconds / 86_400)} days ago`
}
