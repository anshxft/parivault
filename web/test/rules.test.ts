import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { FACTS } from '../src/privacy/rules.ts'

test('every privacy rule on the site names a contract test that exists', () => {
  const folder = new URL('../../contracts/test/', import.meta.url)
  const source = readdirSync(folder).filter((name) => name.endsWith('.sol')).map((name) => readFileSync(new URL(name, folder), 'utf8')).join('\n')
  for (const { what, test: name } of FACTS) assert.ok(source.includes(`function ${name}(`), `${what}: ${name}`)
})
