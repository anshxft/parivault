import { concat, keccak256, stringToHex, type Hex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'

/** Two extra test wallets worked out from the first one, so there is no new secret to store or lose. */
export const extraKey = (key: Hex, number: 2 | 3) => keccak256(concat([key, stringToHex(`Parivault testnet wallet ${number}`)]))

export const threeAccounts = (key: Hex) => [key, extraKey(key, 2), extraKey(key, 3)].map((k) => privateKeyToAccount(k))
