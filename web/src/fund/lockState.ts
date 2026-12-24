export type Tranche = { id: bigint; announcedIn: bigint; unlocksAt: number; returned: boolean }
export type LockState = 'announced' | 'can start' | 'lapsed' | 'locked' | 'can return' | 'returned'

/** Rounds from the announcement of a lock to its start, as in the contract. */
export const NOTICE = 2n
/** Round lengths from the close of the round of the announcement until the lock lapses, as in the contract. */
export const LAPSES_AFTER = 4

/** Where a lock is. After its announcement a whole round passes. Then it has to start before `startBy`, or it lapses. That
 * moment is known once the round of the announcement has closed. */
export function lockState({ announcedIn, unlocksAt, returned }: Tranche, round: bigint, now: number, startBy: number | undefined): LockState {
  if (returned) return 'returned'
  if (unlocksAt > 0) return now < unlocksAt ? 'locked' : 'can return'
  if (round === announcedIn) return 'announced'
  if (startBy === undefined || now >= startBy || round > announcedIn + NOTICE) return 'lapsed'
  return round === announcedIn + NOTICE ? 'can start' : 'announced'
}
