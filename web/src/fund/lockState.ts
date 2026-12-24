export type Tranche = { id: bigint; announcedIn: bigint; unlocksAt: number; returned: boolean }
export type LockState = 'announced' | 'can start' | 'lapsed' | 'locked' | 'can return' | 'returned'

/** Rounds from the announcement of a lock to its start, as in the contract. */
export const NOTICE = 2n

/** Where a lock is. After its announcement a whole round passes. Then it has to start before `startBy`, or it lapses. */
export function lockState({ announcedIn, unlocksAt, returned }: Tranche, round: bigint, now: number, startBy: number): LockState {
  if (returned) return 'returned'
  if (unlocksAt > 0) return now < unlocksAt ? 'locked' : 'can return'
  if (round < announcedIn + NOTICE) return 'announced'
  return round === announcedIn + NOTICE && now < startBy ? 'can start' : 'lapsed'
}
