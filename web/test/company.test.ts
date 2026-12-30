import assert from 'node:assert/strict'
import { test } from 'node:test'
import { companyOf } from '../src/fund/company.ts'

test('a wallet that would be alone is told so, whatever the minimum is', () => {
  for (const others of [0, -1]) assert.equal(companyOf(others, 3).level, 'alone')
  assert.match(companyOf(0, 3).text, /council could work it out/)
})

test('one and two others are little cover, and three are better', () => {
  assert.deepEqual([1, 2, 3, 40].map((others) => companyOf(others, 3).level), ['few', 'few', 'several', 'several'])
  assert.match(companyOf(1, 3).title, /^1 other wallet has moved/)
  assert.match(companyOf(2, 3).title, /^2 other wallets have moved/)
})

test('it never promises that a crowd hides somebody', () => {
  assert.match(companyOf(40, 3).text, /not a guarantee/)
})
