import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { FINDINGS, FORK_FILES, FORK_TESTS } from '../src/landing/findings.ts'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('every leak on the home page names a regression test that passed', () => {
  const { contracts } = JSON.parse(read('../public/evidence/tests.json'))
  const passed = new Set(Object.values(contracts.suites as Record<string, { name: string; ok: boolean }[]>).flat().filter(({ ok }) => ok).map(({ name }) => name))
  for (const { test: name } of FINDINGS) {
    assert.ok(passed.has(name), name)
    assert.ok(read('../../contracts/test/Leaks.t.sol').includes(`function ${name}(`), name)
  }
})

test('the number of tests against a copy of the live chain is the number there are', () => {
  const count = FORK_FILES.reduce((sum, file) => sum + read(`../../contracts/test/fork/${file}`).split('function test_').length - 1, 0)
  assert.equal(count, FORK_TESTS)
})
