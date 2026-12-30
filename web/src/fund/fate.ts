import type { Hex } from 'viem'

/**
 * What became of a transaction, as far as our endpoint can tell.
 * `looking`: not seen yet. A wallet sends through an endpoint of its own, so ours can hear of it later.
 * `mined`: in a block whose receipt the endpoint has forgotten, so only BscScan knows how it ended.
 */
export type Fate = 'looking' | 'waiting' | 'confirmed' | 'failed' | 'mined' | 'unknown'

/** After this many looks in a row without news, an endpoint is not going to have any. */
export const LOOKS = 24

type Seen = { receipt?: { status: 'success' | 'reverted' }; transaction?: { blockNumber: bigint | null }; misses: number }

/** `misses`: how many looks in a row found neither a receipt nor the transaction waiting. One that waited for long starts from zero. */
export function fateOf({ receipt, transaction, misses }: Seen): Fate {
  if (receipt) return receipt.status === 'success' ? 'confirmed' : 'failed'
  if (transaction) return transaction.blockNumber === null ? 'waiting' : 'mined'
  return misses < LOOKS ? 'looking' : 'unknown'
}

/** Worth another look. A receipt can come a moment after its block. */
export const isOver = (fate: Fate | undefined, misses: number) => fate === 'confirmed' || fate === 'failed' || fate === 'unknown' || (fate === 'mined' && misses >= LOOKS)

/** It may still go through, so sending the same again could do it twice. */
export const isOpen = (fate: Fate | undefined) => fate === 'looking' || fate === 'waiting'

const KEPT = 8
/** The list with a new transaction in front, and without the one it took the place of. */
export const withSent = (sent: Hex[], hash: Hex, instead?: Hex): Hex[] => [hash, ...sent.filter((one) => one !== hash && one !== instead)].slice(0, KEPT)
