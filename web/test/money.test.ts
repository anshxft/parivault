import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatUsdc } from '../src/fund/amount.ts'
import { fraction, micro, money, ratio, round, share } from '../src/lib/money.ts'

test('amounts read to the nearest cent, and the exact figure keeps every digit', () => {
  for (const [units, short, exact] of [
    [19_912_109_375n, '19,912.11', '19,912.109375'],
    [79_785_156_250n, '79,785.16', '79,785.15625'],
    [20_214_843_750n, '20,214.84', '20,214.84375'],
    [302_734_375n, '302.73', '302.734375'],
    [367_675_781n, '367.68', '367.675781'],
    [2_000_015_257n, '2,000.02', '2,000.015257'],
    [984_382_509n, '984.38', '984.382509'],
    [0n, '0.00', '0.00'],
  ] as const) {
    assert.equal(money(units), short)
    assert.equal(formatUsdc(units), exact)
  }
})

test('a small amount never reads as nothing', () => {
  assert.equal(money(1n), 'less than 0.01')
  assert.equal(money(9_999n), 'less than 0.01')
  assert.equal(money(10_000n), '0.01')
  assert.equal(share(1n, 1_000_000_000n), 'less than 0.01%')
})

test('a share is what was paid, not what was allocated before the exit cost', () => {
  assert.equal(share(19_912_109_375n, 40_000_000_000n), '49.78%')
  assert.equal(share(20_214_843_750n, 40_000_000_000n), '50.54%')
  assert.equal(share(367_675_781n, 1_000_000_000n), '36.77%')
})

test('only everything reads 100%, and only nothing reads 0%', () => {
  assert.equal(share(999_999_999n, 1_000_000_000n), 'more than 99.99%')
  assert.equal(share(5n, 5n), '100%')
  assert.equal(share(0n, 5n), '0%')
  assert.equal(share(0n, 0n), '0%')
  assert.equal(ratio(1), '100%')
  assert.equal(ratio(0.5), '50.00%')
  assert.equal(fraction(0.4507), '45.07%')
  assert.equal(fraction(1), '100%')
})

test('large amounts lose no digits on the way', () => {
  assert.equal(money(9_007_199_254_740_993n), '9,007,199,254.74')
  assert.equal(money(123_456_789_012_345_678_905_000n), '123,456,789,012,345,678.91')
  assert.equal(micro(48_437_500_000), 48_437_500_000n)
})

test('amounts chosen in whole USDC stay short', () => {
  assert.equal(round(1_000_000_000n), '1,000')
  assert.equal(round(1_000_500_000n), '1,000.50')
})
