import type { Address, Hex } from 'viem'
import { CHAIN_ID, FUND } from '../config'
import { withSent } from './fate'

export const RECENT_CHANGED = 'parivault:recent'
const key = (account: Address) => `parivault:${CHAIN_ID}:${FUND}:${account.toLowerCase()}`

// Only public transaction hashes, scoped to this account and browser tab.
// Reading and writing must never interfere with the wallet or confirmation.
export function recent(account: Address): Hex[] {
  try {
    const values: unknown = JSON.parse(sessionStorage.getItem(key(account)) ?? '[]')
    return Array.isArray(values) ? values.filter((v): v is Hex =>
      typeof v === 'string' && /^0x[0-9a-f]{64}$/i.test(v)).slice(0, 8) : []
  } catch {
    return []
  }
}

/** `instead` is the transaction that this one took the place of. It will never be found, so it goes. Without a hash all go. */
export function remember(account: Address, hash?: Hex, instead?: Hex) {
  try {
    if (hash) {
      sessionStorage.setItem(key(account), JSON.stringify(withSent(recent(account), hash, instead)))
    } else {
      sessionStorage.removeItem(key(account))
    }
    window.dispatchEvent(new Event(RECENT_CHANGED))
  } catch {
    // Some browsers block session storage.
  }
}
