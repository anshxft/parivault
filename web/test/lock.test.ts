import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lockState } from '../src/fund/lockState.ts'

const lock = { id: 0n, announcedIn: 4n, unlocksAt: 0, returned: false }

test('an announced lock can start in the next round only', () => {
  assert.equal(lockState(lock, 4n, 100), 'announced')
  assert.equal(lockState(lock, 5n, 100), 'can start')
  assert.equal(lockState(lock, 6n, 100), 'lapsed')
})

test('a started lock can be returned from its unlock time on, whatever the round', () => {
  const started = { ...lock, unlocksAt: 200 }
  assert.equal(lockState(started, 5n, 199), 'locked')
  assert.equal(lockState(started, 9n, 200), 'can return')
  assert.equal(lockState({ ...started, returned: true }, 9n, 300), 'returned')
})
