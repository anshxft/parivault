import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PART, play, standing, statement, verdict, wanted, yours, YOURS, type Decision } from '../src/challenge/play.ts'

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
    assert.equal(((yours(game, 0, 'shared').hand / YOURS) * 100).toFixed(2), /([\d.]+)%/.exec(text)![1])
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

test('the queue preserves principal and these scenarios retain over 94% of the initial position', () => {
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

test('the first full request reconciles to six decimal places', () => {
  const game = play('all', 1)
  assert.deepEqual(statement(game, 0), {
    start: 100_000_000_000, requested: 100_000_000_000, gross: 49_194_335_937,
    cost: 756_835_937, net: 48_437_500_000, left: 50_805_664_062, rounding: 1,
    credits: 0, recovery: 0, paid: 48_437_500_000, inside: 50_805_664_062, value: 99_243_164_062,
  })
})

test('both closes reconcile across choices and queue positions', () => {
  for (const attempt of TRIES) for (const decision of DECISIONS) {
    const game = play(decision, attempt)
    for (const round of [0, 1] as const) {
      const s = statement(game, round)
      assert.ok(s.rounding >= 0 && s.rounding <= 2)
      assert.ok(s.credits >= 0 && s.recovery >= 0)
      assert.equal(s.value, s.start - s.cost - s.rounding + s.credits)
      assert.equal(s.value, s.net + s.recovery + s.inside)
      if (round === 1) assert.equal(s.recovery, s.left - (s.start - s.requested))
    }
  }
})

test('the share in the sentence is what was paid out, not the allocation before the exit cost', () => {
  const game = play('part', 1)
  const s = statement(game, 0)
  assert.ok(s.gross > s.net)
  const said = Number(/([\d.]+)%/.exec(verdict(game))![1])
  assert.ok(Math.abs(said - (s.net / s.requested) * 100) <= 0.005)
  assert.ok(Math.abs(said - (s.gross / s.requested) * 100) > 0.1)
})

test('the standing never says paid in full to somebody who was not', () => {
  for (const attempt of TRIES) for (const decision of DECISIONS) for (const round of [0, 1] as const) {
    const game = play(decision, attempt)
    const full = yours(game, round, 'queue').hand >= wanted(decision) && wanted(decision) > 0
    assert.equal(standing(game, round, 'queue') === 'Paid in full', full)
    assert.notEqual(standing(game, round, 'shared'), 'Paid in full')
  }
})
