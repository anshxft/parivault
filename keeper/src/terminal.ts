import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import { BaseError, type Hex } from 'viem'
import { openKeystore } from './keystore.ts'

/** Opens one of the wallets made with `cast wallet import`, asking for its password. */
export async function unlock(name: string): Promise<Hex> {
  const file = join(homedir(), '.foundry', 'keystores', name)
  let json: string
  try { json = readFileSync(file, 'utf8') } catch { throw new Error(`There is no wallet called "${name}" in ${file}.`) }
  return openKeystore(json, await askPassword())
}

/** Reads the password without showing it. */
function askPassword(): Promise<string> {
  process.stdout.write('Wallet password: ')
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() })
  const prompt = createInterface({ input: process.stdin, output: silent, terminal: process.stdin.isTTY })
  return new Promise((resolve, reject) => {
    let answered = false
    prompt.once('line', (line) => { answered = true; prompt.close(); console.log(); resolve(line) })
    prompt.once('close', () => { if (!answered) reject(new Error('No password was given.')) })
  })
}

export const say = (text: string) => console.log(`${new Date().toISOString().slice(0, 19).replace('T', ' ')}  ${text}`)
export const reason = (error: unknown) =>
  error instanceof BaseError ? error.shortMessage : error instanceof Error ? error.message : String(error)
