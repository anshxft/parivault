import { createDecipheriv, scryptSync, timingSafeEqual } from 'node:crypto'
import { concat, hexToBytes, keccak256, type Hex } from 'viem'

type Keystore = {
  version: number
  crypto: {
    cipher: string
    ciphertext: string
    cipherparams: { iv: string }
    kdf: string
    kdfparams: { dklen: number; n: number; p: number; r: number; salt: string }
    mac: string
  }
}

const bytes = (hex: string) => hexToBytes(`0x${hex.replace(/^0x/, '')}`)

/** Opens a password-protected wallet made by `cast wallet import`. The key exists only in this program's memory. */
export function openKeystore(json: string, password: string): Hex {
  const { version, crypto } = JSON.parse(json) as Keystore
  if (version !== 3 || crypto.kdf !== 'scrypt' || crypto.cipher !== 'aes-128-ctr') {
    throw new Error('This wallet file is not in the format Foundry writes.')
  }
  const { dklen, n, p, r, salt } = crypto.kdfparams
  const derived = scryptSync(password, bytes(salt), dklen, { N: n, p, r, maxmem: 256 * n * r })
  const ciphertext = bytes(crypto.ciphertext)
  const mac = keccak256(concat([derived.subarray(16, 32), ciphertext]), 'bytes')
  if (!timingSafeEqual(mac, bytes(crypto.mac))) throw new Error('Wrong password.')
  const decipher = createDecipheriv('aes-128-ctr', derived.subarray(0, 16), bytes(crypto.cipherparams.iv))
  return `0x${Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('hex')}`
}
