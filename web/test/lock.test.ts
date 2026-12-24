import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lockState } from '../src/fund/lockState.ts'

const lock = { id: 0n, announcedIn: 4n, unlocksAt: 0, returned: false }

test('an announced lock waits a whole round, and then has to start in time', () => {
  assert.equal(lockState(lock, 4n, 100, undefined), 'announced')
  assert.equal(lockState(lock, 5n, 100, 150), 'announced')
  assert.equal(lockState(lock, 5n, 150, 150), 'lapsed', 'the round of notice stayed open too long')
  assert.equal(lockState(lock, 6n, 149, 150), 'can start')
  assert.equal(lockState(lock, 6n, 150, 150), 'lapsed')
  assert.equal(lockState(lock, 7n, 100, 150), 'lapsed')
})

test('a started lock can be returned from its unlock time on, whatever the round', () => {
  const started = { ...lock, unlocksAt: 200 }
  assert.equal(lockState(started, 6n, 199, 0), 'locked')
  assert.equal(lockState(started, 9n, 200, 0), 'can return')
  assert.equal(lockState({ ...started, returned: true }, 9n, 300, 0), 'returned')
})
