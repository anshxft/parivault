import type { Address } from 'viem'

export type Snapshot = {
  /** Chain time, in seconds. */
  now: number
  round: number
  /** When the open round may be closed. */
  closesAt: number
  /** Wallets that moved in the open round. */
  crowd: number
  minCrowd: number
  disclosureDelay: number
  closedRounds: { id: number; closedAt: number; crowd: number; disclosed: boolean }[]
  locks: { id: number; unlocksAt: number; returned: boolean }[]
  /** Wallets whose request from a closed round has not been paid. */
  unpaid: Address[]
}

export type Policy = {
  /** Seconds to hold a finished round open for `minCrowd` wallets. A total over fewer people says too much. */
  patience: number
  /** Also pay out every waiting wallet. Otherwise each holder collects for themselves. */
  payHolders: boolean
}

export type Job =
  | { do: 'returnLock'; id: number }
  | { do: 'closeRound'; round: number }
  | { do: 'payHolder'; holder: Address }
  | { do: 'openTotals'; round: number }

/** Everything that is due now, most useful first. An empty round is left alone, because closing it only burns gas. */
export function plan(state: Snapshot, policy: Policy): Job[] {
  const { now } = state
  // Before closing, so that the returned money counts for the people leaving in this round.
  const locks = state.locks
    .filter((lock) => !lock.returned && now >= lock.unlocksAt)
    .map((lock): Job => ({ do: 'returnLock', id: lock.id }))

  const waitedEnough = state.crowd >= state.minCrowd || now >= state.closesAt + policy.patience
  const closing = state.crowd > 0 && now >= state.closesAt && waitedEnough
  const close: Job[] = closing ? [{ do: 'closeRound', round: state.round }] : []

  const payouts = policy.payHolders ? state.unpaid.map((holder): Job => ({ do: 'payHolder', holder })) : []

  const totals = state.closedRounds
    .filter((r) => !r.disclosed && r.crowd >= state.minCrowd && now >= r.closedAt + state.disclosureDelay)
    .map((r): Job => ({ do: 'openTotals', round: r.id }))

  return [...locks, ...close, ...payouts, ...totals]
}

export function describe(job: Job): string {
  switch (job.do) {
    case 'returnLock': return `Return lock ${job.id + 1} to the cash side`
    case 'closeRound': return `Close round ${job.round + 1}`
    case 'payHolder': return `Pay ${job.holder}`
    case 'openTotals': return `Open the totals of round ${job.round + 1}`
  }
}
