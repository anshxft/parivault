import type { Address, Hex } from 'viem'
import { CHAIN_ID, FUND } from '../config'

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

export function remember(account: Address, hash?: Hex) {
  try {
    if (hash) {
      const entries = [hash, ...recent(account).filter(entry => entry !== hash)]
      sessionStorage.setItem(key(account), JSON.stringify(entries.slice(0, 8)))
    } else {
      sessionStorage.removeItem(key(account))
    }
    window.dispatchEvent(new Event(RECENT_CHANGED))
  } catch {
    // Some browsers block session storage.
  }
}
