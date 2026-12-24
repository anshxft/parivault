import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { openKeystore } from '../src/keystore.ts'

// Anvil's second published test key, stored with `cast wallet import`. It protects nothing.
const FILE = readFileSync(new URL('fixtures/test-wallet.json', import.meta.url), 'utf8')
const KEY = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d'

test('opens a wallet made by Foundry', () => {
  assert.equal(openKeystore(FILE, 'testpassword'), KEY)
})
test('rejects a wrong password', () => {
  assert.throws(() => openKeystore(FILE, 'nope'), /Wrong password/)
})
test('rejects another kind of file', () => {
  assert.throws(() => openKeystore(FILE.replace('"scrypt"', '"pbkdf2"'), 'testpassword'), /format/)
})
