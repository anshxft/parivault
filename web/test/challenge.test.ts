import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PART, play, verdict, yours, YOURS, type Decision } from '../src/challenge/play.ts'

const TRIES = Array.from({ length: 60 }, (_, i) => i + 1)
const DECISIONS: Decision[] = ['all', 'part', 'stay', 'blank']

test('the sentence always agrees with the numbers beside it', () => {
  const seen = new Set<string>()
  for (const attempt of TRIES) {
    const game = play('all', attempt)
    const { hand } = yours(game, 0, 'queue')
    const text = verdict(game)
    const kind = hand === YOURS ? 'fast enough' : hand === 0 ? 'got nothing' : 'on your turn'
    assert.match(text, new RegExp(kind))
    assert.match(text, new RegExp(`number ${game.place} of ${game.leavers} `))
    assert.equal(Math.round((yours(game, 0, 'shared').hand / YOURS) * 100), Number(/(\d+)%/.exec(text)![1]))
    seen.add(kind)
  }
  assert.ok(seen.has('fast enough') && seen.has('got nothing'), 'both kinds of luck must be possible')
})

test('there is always a shortage first and enough for everyone after it', () => {
  for (const attempt of TRIES) {
    for (const decision of DECISIONS) {
      const { rounds } = play(decision, attempt).result
      assert.ok(rounds[0]!.fill < 0.8, 'no shortage')
      assert.equal(rounds[1]!.fill, 1)
    }
  }
})

test('nobody loses money in the queue, and leaving Parivault in a shortage costs at most 6%', () => {
  for (const attempt of TRIES) {
    for (const decision of DECISIONS) {
      const game = play(decision, attempt)
      const queue = yours(game, 1, 'queue')
      assert.equal(queue.hand + queue.inside, YOURS)
      assert.equal(queue.hand, { all: YOURS, part: PART, stay: 0, blank: 0 }[decision])
      const shared = yours(game, 1, 'shared')
      assert.ok(shared.hand + shared.inside > YOURS * 0.94)
      if (decision === 'stay' || decision === 'blank') assert.ok(shared.inside >= YOURS, 'staying must not cost anything')
    }
  }
})
