import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import { Health, serveHealth } from '../src/health.ts'

const look = { round: 1, crowd: 3, due: 0, failures: 0 }

test('is well after a complete look and not once that is too old', () => {
  let now = 0
  const health = new Health(180_000, () => now)
  assert.equal(health.report().ok, true, 'a fresh start is not a fault')
  health.looked(look)
  now = 180_000
  assert.equal(health.report().ok, true)
  assert.equal(health.report().round, 2)
  now = 180_001
  assert.match(health.report().problem!, /too long/)
})
test('a keeper that never manages a look is reported', () => {
  let now = 0
  const health = new Health(180_000, () => now)
  now = 200_000
  assert.equal(health.report().ok, false)
})
test('failures show until a clean look', () => {
  const health = new Health(180_000, () => 0)
  health.looked({ ...look, failures: 2 })
  assert.match(health.report().problem!, /2 transactions/)
  health.looked(look)
  assert.equal(health.report().ok, true)
})
test('one missed look is no alarm, and three minutes of them say why', () => {
  let now = 0
  const health = new Health(180_000, () => now)
  health.looked(look)
  health.failed('The endpoint is down.')
  assert.equal(health.report().ok, true)
  now = 180_001
  assert.equal(health.report().problem, 'The endpoint is down.')
  health.looked(look)
  assert.equal(health.report().ok, true)
})
test('answers over http', async () => {
  const health = new Health(180_000)
  const server = await serveHealth(health, '127.0.0.1', 0)
  try {
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const well = await fetch(`${url}/health`)
    assert.equal(well.status, 200)
    assert.equal(well.headers.get('access-control-allow-origin'), '*', 'a website may show it')
    health.looked({ ...look, failures: 1 })
    const answer = await fetch(`${url}/health`)
    assert.equal(answer.status, 503)
    assert.equal(((await answer.json()) as { problem: string }).problem, '1 transactions failed.')
    assert.equal((await fetch(url)).status, 404)
  } finally {
    server.closeAllConnections()
    server.close()
  }
})
