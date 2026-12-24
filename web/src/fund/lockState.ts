export type Tranche = { id: bigint; announcedIn: bigint; unlocksAt: number; returned: boolean }
export type LockState = 'announced' | 'can start' | 'lapsed' | 'locked' | 'can return' | 'returned'

/** Where a lock is. It is announced in one round, can only start in the next, and lapses if nobody starts it by then. */
export function lockState({ announcedIn, unlocksAt, returned }: Tranche, round: bigint, now: number): LockState {
  if (returned) return 'returned'
  if (unlocksAt > 0) return now < unlocksAt ? 'locked' : 'can return'
  if (round === announcedIn) return 'announced'
  return round === announcedIn + 1n ? 'can start' : 'lapsed'
}
