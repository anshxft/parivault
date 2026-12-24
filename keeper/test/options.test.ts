import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LIVE_FUND, readOptions } from '../src/options.ts'

test('only looks by default', () => {
  const options = readOptions([])
  assert.ok(options !== 'help')
  assert.equal(options.send, false)
  assert.equal(options.payHolders, false)
  assert.equal(options.fund, LIVE_FUND)
  assert.equal(options.patience, 3600)
})
test('refuses bad input', () => {
  assert.throws(() => readOptions(['--send']), /--account/)
  assert.throws(() => readOptions(['--account', '../../secret']), /letters/)
  assert.throws(() => readOptions(['--fund', '0x12']), /address/)
  assert.throws(() => readOptions(['--patience', '-5']))
  assert.throws(() => readOptions(['--patience', 'soon']), /whole number/)
  assert.throws(() => readOptions(['--sned']))
})
