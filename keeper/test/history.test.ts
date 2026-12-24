import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rememberWhenOver } from '../src/history.ts'

test('a round is read again until its story is over, and never after that', async () => {
  const reads: number[] = []
  const rounds = [{ disclosed: true }, { disclosed: false }]
  const roundAt = rememberWhenOver(async (id) => { reads.push(id); return { ...rounds[id]! } }, (round: { disclosed: boolean }, _: undefined) => round.disclosed)
  for (let look = 0; look < 3; look++) await Promise.all([roundAt(0, undefined), roundAt(1, undefined)])
  assert.deepEqual(reads, [0, 1, 1, 1])
  rounds[1] = { disclosed: true }
  assert.equal((await roundAt(1, undefined)).disclosed, true, 'the change is seen')
  await roundAt(1, undefined)
  assert.equal(reads.length, 5)
})
