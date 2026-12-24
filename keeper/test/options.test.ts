import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BACKUP_RPC, LIVE_FUND, PUBLIC_RPC, readOptions } from '../src/options.ts'

test('only looks by default', () => {
  const options = readOptions([])
  assert.ok(options !== 'help')
  assert.equal(options.send, false)
  assert.equal(options.payHolders, false)
  assert.equal(options.fund, LIVE_FUND)
  assert.deepEqual(options.rpcs, [PUBLIC_RPC, BACKUP_RPC])
})
test('a scheduled run may stay for some minutes, one that keeps watching stays anyway', () => {
  const options = readOptions(['--wait', '8'])
  assert.ok(options !== 'help' && options.waitMinutes === 8)
  assert.throws(() => readOptions(['--wait', '8', '--watch']), /--wait/)
  assert.throws(() => readOptions(['--wait', 'long']), /whole number/)
})
test('refuses bad input', () => {
  assert.throws(() => readOptions(['--send']), /--account/)
  assert.throws(() => readOptions(['--account', '../../secret']), /letters/)
  assert.throws(() => readOptions(['--fund', '0x12']), /address/)
  assert.throws(() => readOptions(['--from-block', 'soon']), /whole number/)
  assert.throws(() => readOptions(['--sned']))
  assert.throws(() => readOptions(['--health', '8080']), /--watch/)
  assert.throws(() => readOptions(['--watch', '--health', '99999']), /port/)
  assert.throws(() => readOptions(['--log', 'xml']), /json/)
})
test('the health check stays on this machine unless told otherwise', () => {
  const read = (where: string) => { const o = readOptions(['--watch', '--health', where]); assert.ok(o !== 'help'); return o.health }
  assert.deepEqual(read('8080'), { host: '127.0.0.1', port: 8080 })
  assert.deepEqual(read('0.0.0.0:8080'), { host: '0.0.0.0', port: 8080 })
})
