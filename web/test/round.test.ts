import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fairRound, openQueueRound } from '../src/demo/round.ts'

type Vector = { cash: number; leavers: number; paid: number[]; left: number[]; credit: number[] }
const file = new URL('../../contracts/test/vectors/rounds.json', import.meta.url)
const { cases } = JSON.parse(readFileSync(file, 'utf8')) as { cases: Vector[] }
const HELD = 1_000_000_000n
const big = (values: number[]) => values.map(BigInt)

for (const c of cases) {
  test(`matches the contract: ${c.cash / 1e6} cash, ${c.leavers} leaving`, () => {
    const positions = c.paid.map(() => HELD)
    const requests = positions.map((held, i) => (i < c.leavers ? held : 0n))
    const outcome = fairRound(BigInt(c.cash), positions, requests)
    assert.deepEqual(outcome.map((o) => o.paid), big(c.paid))
    assert.deepEqual(outcome.map((o) => o.left), big(c.left))
    assert.deepEqual(outcome.map((o) => o.credit), big(c.credit))
  })
}

test('an open queue pays in order until the cash is gone', () => {
  const outcome = openQueueRound(1_500n, [1_000n, 1_000n, 1_000n], [1_000n, 1_000n, 1_000n])
  assert.deepEqual(outcome.map((o) => o.paid), [1_000n, 500n, 0n])
  assert.deepEqual(outcome.map((o) => o.left), [0n, 500n, 1_000n])
})

test('a round nobody leaves changes nothing', () => {
  assert.deepEqual(fairRound(5n, [10n, 10n], [0n, 0n]), [
    { paid: 0n, left: 10n, credit: 0n },
    { paid: 0n, left: 10n, credit: 0n },
  ])
})
