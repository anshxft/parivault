import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fateOf, isOpen, isOver, LOOKS, withSent } from '../src/fund/fate.ts'

test('a transaction our endpoint has not heard of yet may still go through', () => {
  assert.equal(fateOf({ misses: 0 }), 'looking')
  assert.equal(fateOf({ misses: LOOKS - 1 }), 'looking')
  assert.equal(fateOf({ misses: LOOKS }), 'unknown')
})

test('a receipt decides, and a block without one leaves the answer to BscScan', () => {
  assert.equal(fateOf({ receipt: { status: 'success' }, misses: 0 }), 'confirmed')
  assert.equal(fateOf({ receipt: { status: 'reverted' }, misses: 0 }), 'failed')
  assert.equal(fateOf({ transaction: { blockNumber: null }, misses: 99 }), 'waiting')
  assert.equal(fateOf({ transaction: { blockNumber: 7n }, misses: 0 }), 'mined')
})

test('only what may still happen asks people to wait', () => {
  assert.deepEqual((['looking', 'waiting', 'confirmed', 'failed', 'mined', 'unknown', undefined] as const).filter(isOpen), ['looking', 'waiting'])
})

test('a block seen before its receipt is looked at again, and a result ends the looking', () => {
  assert.equal(isOver('mined', 1), false)
  assert.equal(isOver('mined', LOOKS), true)
  assert.deepEqual((['confirmed', 'failed', 'unknown'] as const).map((fate) => isOver(fate, 0)), [true, true, true])
  assert.deepEqual((['looking', 'waiting', undefined] as const).map((fate) => isOver(fate, 0)), [false, false, false])
})

test('a transaction that another one replaced leaves the list, and the rest stay', () => {
  assert.deepEqual(withSent(['0x1', '0x2'], '0x3', '0x2'), ['0x3', '0x1'])
  assert.deepEqual(withSent(['0x1', '0x2'], '0x2'), ['0x2', '0x1'])
  assert.equal(withSent(Array.from({ length: 8 }, (_, i) => `0x${i}` as const), '0x9').length, 8)
})
