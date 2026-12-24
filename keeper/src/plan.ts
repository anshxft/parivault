import type { Address } from 'viem'

export type Snapshot = {
  /** Chain time, in seconds. */
  now: number
  round: number
  /** When the open round may be closed. */
  closesAt: number
  roundLength: number
  /** Wallets that moved in the open round. */
  crowd: number
  /** Totals over fewer wallets stay closed. */
  minCrowd: number
  disclosureDelay: number
  closedRounds: { id: number; closedAt: number; crowd: number; disclosed: boolean }[]
  /** `unlocksAt` is 0 until the lock starts. */
  locks: { id: number; announcedIn: number; unlocksAt: number; returned: boolean }[]
  /** Wallets whose request from a closed round has not been paid. */
  unpaid: Address[]
}

export type Policy = {
  /** Also pay out every waiting wallet. Otherwise each holder collects for themselves. */
  payHolders: boolean
}

export type Job =
  | { do: 'returnLock'; id: number }
  | { do: 'startLock'; id: number }
  | { do: 'closeRound'; round: number }
  | { do: 'payHolder'; holder: Address }
  | { do: 'openTotals'; round: number }

/** Rounds from the announcement of a lock to its start, as in the contract. */
export const NOTICE = 2
/** Round lengths from the close of the round of the announcement until the lock lapses, as in the contract. */
export const LAPSES_AFTER = 4

/**
 * Everything that is due now, most useful first. A round is closed as soon as its time is up: nobody can join it any more,
 * so waiting helps no one. An empty round is left alone, because closing it only burns gas, unless a lock waits for it.
 */
export function plan(state: Snapshot, policy: Policy): Job[] {
  const { now } = state
  // Before closing, so that the returned money counts for the people leaving in this round.
  const locks = state.locks
    .filter((lock) => lock.unlocksAt > 0 && !lock.returned && now >= lock.unlocksAt)
    .map((lock): Job => ({ do: 'returnLock', id: lock.id }))

  const inTime = ({ announcedIn }: { announcedIn: number }) => {
    const closed = state.closedRounds.find((r) => r.id === announcedIn)
    return closed === undefined || now < closed.closedAt + LAPSES_AFTER * state.roundLength
  }
  const announced = state.locks.filter((lock) => lock.unlocksAt === 0 && inTime(lock))
  // Also before closing: a lock can start only two rounds after its announcement.
  const starts = announced.filter((lock) => lock.announcedIn + NOTICE === state.round).map((lock): Job => ({ do: 'startLock', id: lock.id }))

  const lockWaits = announced.some((lock) => lock.announcedIn + NOTICE > state.round)
  const closing = now >= state.closesAt && (state.crowd > 0 || lockWaits)
  const close: Job[] = closing ? [{ do: 'closeRound', round: state.round }] : []

  const payouts = policy.payHolders ? state.unpaid.map((holder): Job => ({ do: 'payHolder', holder })) : []

  const totals = state.closedRounds
    .filter((r) => !r.disclosed && r.crowd >= state.minCrowd && now >= r.closedAt + state.disclosureDelay)
    .map((r): Job => ({ do: 'openTotals', round: r.id }))

  return [...locks, ...starts, ...close, ...payouts, ...totals]
}

export function describe(job: Job): string {
  switch (job.do) {
    case 'returnLock': return `Return lock ${job.id + 1} to the cash side`
    case 'startLock': return `Start lock ${job.id + 1}`
    case 'closeRound': return `Close round ${job.round + 1}`
    case 'payHolder': return `Pay ${job.holder}`
    case 'openTotals': return `Open the totals of round ${job.round + 1}`
  }
}
