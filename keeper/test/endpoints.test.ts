import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bestEndpoints, tooOld } from '../src/endpoints.ts'

const NOW = 10_000
const endpoint = (url: string, id: number | undefined, blockAt = NOW) => ({ url, id, blockAt })

test('uses the endpoints that answer, in the order they were given', () => {
  assert.deepEqual(bestEndpoints([endpoint('a', 97), endpoint('b', undefined), endpoint('c', 97)], NOW), { id: 97, urls: ['a', 'c'] })
})
test('an endpoint stuck on an old block goes to the end of the list', () => {
  assert.deepEqual(bestEndpoints([endpoint('stuck', 97, NOW - 500), endpoint('fresh', 97, NOW - 3)], NOW).urls, ['fresh', 'stuck'])
  assert.deepEqual(bestEndpoints([endpoint('stuck', 97, NOW - 500)], NOW).urls, ['stuck'], 'it is better than none')
})
test('refuses endpoints of different chains and real networks', () => {
  assert.throws(() => bestEndpoints([endpoint('a', 97), endpoint('b', 31337)], NOW), /different chains/)
  assert.throws(() => bestEndpoints([endpoint('a', 56)], NOW), /not BNB testnet/)
  assert.throws(() => bestEndpoints([endpoint('a', undefined)], NOW), /No endpoint answers/)
})
test('only BNB testnet has to be recent, because a local chain makes its own time', () => {
  assert.equal(tooOld(97, NOW - 121, NOW), true)
  assert.equal(tooOld(97, NOW - 120, NOW), false)
  assert.equal(tooOld(31337, 0, NOW), false)
})
