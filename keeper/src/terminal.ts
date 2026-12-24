import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import { BaseError, type Hex } from 'viem'
import { openKeystore } from './keystore.ts'

/** Opens one of the wallets made with `cast wallet import`. Asks for its password unless a file holds it. */
export async function unlock(name: string, passwordFile?: string): Promise<Hex> {
  const file = join(homedir(), '.foundry', 'keystores', name)
  let json: string
  try { json = readFileSync(file, 'utf8') } catch { throw new Error(`There is no wallet called "${name}" in ${file}.`) }
  return openKeystore(json, passwordFile ? readPassword(passwordFile) : await askPassword())
}

function readPassword(file: string): string {
  try { return readFileSync(file, 'utf8').replace(/\r?\n$/, '') } catch { throw new Error(`The password file ${file} could not be read.`) }
}

/** Reads the password without showing it. */
function askPassword(): Promise<string> {
  process.stderr.write('Wallet password: ')
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() })
  const prompt = createInterface({ input: process.stdin, output: silent, terminal: process.stdin.isTTY })
  return new Promise((resolve, reject) => {
    let answered = false
    prompt.once('line', (line) => { answered = true; prompt.close(); console.log(); resolve(line) })
    prompt.once('close', () => { if (!answered) reject(new Error('No password was given.')) })
  })
}

let asJson = false
export const logAsJson = () => { asJson = true }

/** One line per event. As JSON, `details` become fields that a log service can search. */
export function say(text: string, details: Record<string, string | number | bigint> = {}, level: 'info' | 'error' = 'info') {
  const time = new Date().toISOString()
  if (!asJson) return console.log(`${time.slice(0, 19).replace('T', ' ')}  ${text}`)
  console.log(JSON.stringify({ time, level, text, ...details }, (_key, value) => (typeof value === 'bigint' ? String(value) : value)))
}
export const reason = (error: unknown) =>
  error instanceof BaseError ? error.shortMessage : error instanceof Error ? error.message : String(error)
