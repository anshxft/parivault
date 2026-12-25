import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatUsdc, parseUsdc } from '../src/fund/amount.ts'

test('a misplaced comma cannot multiply a wallet amount', () => {
  for (const value of ['1,5', '2,50', '1,,000', '1.00,5', '1,234,56', ',100', '12,', '0.0000001', '1e6']) {
    assert.equal(parseUsdc(value).ok, false, value)
  }
})

test('wallet amounts preserve every USDC digit and round trip', () => {
  for (const [value, units] of [['1,000.01', 1000010000n], ['0.000001', 1n], ['137,438.953472', 137438953472n]] as const) {
    assert.deepEqual(parseUsdc(value), { ok: true, units })
    assert.equal(formatUsdc(units), value)
  }
  assert.equal(formatUsdc(0n), '0.00')
})
