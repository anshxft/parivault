import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const ROOT = join(import.meta.dirname, '..')
export const EVIDENCE = import.meta.dirname
/** The site serves a copy, so that a reader can download exactly what is in the repository. */
export const SERVED = join(ROOT, 'web/public/evidence')
export const KINDS = ['on-chain', 'fork test', 'local test', 'simulation']
export const LIMITS = { total: 20_000_000, depth: 5_000_000 }
/** Where our own tests fail, well before the network would. */
export const GUARD = { total: 18_500_000, depth: 4_000_000 }

export const readText = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
export const readJson = (path) => JSON.parse(readText(path))
export const sha256 = (text) => createHash('sha256').update(text).digest('hex')

/** Changes whenever a contract does. Evidence with another value was made for other code. */
export function sourceHash() {
  const folder = join(ROOT, 'contracts/src')
  return sha256(readdirSync(folder).sort().map((name) => `${name}\n${readText(join(folder, name))}`).join('\n'))
}
