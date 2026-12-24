import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { crowdOf, PRESETS, tidy, type Setup } from '../src/sim/crowd.ts'
import { run, SCENARIOS } from '../src/sim/scenarios.ts'
import { simulate, summarise, type System } from '../src/sim/simulate.ts'

const sum = (values: Iterable<number>) => [...values].reduce((all, value) => all + value, 0)

/** A small generator of its own, so the settings do not depend on the code under test. */
function* settings(count: number): Generator<Setup> {
  let x = 12345
  const upTo = (most: number) => { x = (x * 1103515245 + 12345) % 2147483648; return x % (most + 1) }
  for (let i = 0; i < count; i++) {
    yield tidy({
      people: 10 + upTo(60), size: 10_000 + upTo(900_000), cash: upTo(100), leaving: upTo(100), joining: upTo(60), blanks: upTo(50),
      sizes: (['equal', 'mixed', 'whale'] as const)[upTo(2)]!, rounds: 1 + upTo(7), unlock: upTo(8), seed: 1 + upTo(9999),
    })
  }
}

test('the simulator still says what the contract was checked against', () => {
  const file = new URL('../../contracts/test/vectors/scenarios.json', import.meta.url)
  const { stories } = JSON.parse(readFileSync(file, 'utf8')) as { stories: { steps: { expected: { positions: number[]; received: number[]; fill: number } }[] }[] }
  assert.equal(stories.length, SCENARIOS.length)
  SCENARIOS.forEach((scenario, s) => {
    let step = 0
    run(scenario, (fund) => {
      const { positions, received, fill } = stories[s]!.steps[step++]!.expected
      assert.deepEqual(fund.position.map(Number), positions, `${scenario.id} positions`)
      assert.deepEqual(fund.received.map(Number), received, `${scenario.id} received`)
      assert.equal(Number(fund.rounds.at(-1)!.fill), fill)
    })
  })
})

test('no money appears or vanishes, whatever the settings', () => {
  for (const setup of settings(150)) {
    const { deposits, rounds, leftIn } = simulate(setup)
    const all = sum(deposits)
    for (const [r, { frames }] of rounds.entries()) {
      for (const system of ['queue', 'shared'] as System[]) {
        const { cash, locked, received, inside } = frames[system]
        const label = `${system}, round ${r + 1}, ${JSON.stringify(setup)}`
        // Each payout is rounded down, as in the contract, so the common rule leaves less than a unit per payout in the fund.
        const dust = all - cash - locked - sum(received)
        assert.ok(dust >= 0 && dust <= (system === 'queue' ? 0 : setup.people * (r + 1)), `${dust} left over: ${label}`)
        // Positions may add up to less than the fund holds: rounding, and exit costs not shared out yet. Never to more.
        assert.ok(sum(inside) <= cash + locked, label)
        assert.ok(cash >= 0, label)
        leftIn.forEach((round, i) => assert.ok(round >= 0 && round <= r || received[i] === 0, 'paid without asking'))
      }
    }
  }
})

test('one round pays everybody the same share, and never more than an open queue pays in total', () => {
  for (const setup of settings(150)) {
    const { deposits, rounds, leftIn } = simulate({ ...setup, rounds: 1, unlock: 0 })
    const { frames, pay } = rounds[0]!
    leftIn.forEach((round, i) => {
      if (round === 0) assert.equal(frames.shared.received[i], Math.floor(deposits[i]! * pay))
    })
    assert.ok(sum(frames.shared.received) <= sum(frames.queue.received))
  }
})

test('with enough cash all systems pay everyone in full', () => {
  const result = simulate({ ...PRESETS[0]!.setup, cash: 100, leaving: 70 })
  for (const system of ['queue', 'shared'] as System[]) {
    const { full, part, nothing } = summarise(result, 0, system)
    assert.deepEqual([full, part, nothing], [140, 0, 0])
  }
})

test('in a shortage the queue divides people and the common share does not', () => {
  const result = simulate(PRESETS.find(({ id }) => id === 'half')!.setup)
  const queue = summarise(result, 0, 'queue')
  const shared = summarise(result, 0, 'shared')
  assert.ok(queue.firstTenth === 1 && queue.lastTenth === 0 && queue.nothing > 0)
  assert.equal(shared.nothing, 0)
  assert.ok(Math.abs(shared.firstTenth - shared.lastTenth) < 1e-6)
})

test('every preset can be simulated and the same seed gives the same people', () => {
  assert.equal(PRESETS.length, 10)
  for (const { setup } of PRESETS) {
    assert.deepEqual(tidy(setup), setup)
    assert.deepEqual(crowdOf(setup), crowdOf(setup))
    assert.equal(simulate(setup).rounds.length, setup.rounds)
  }
})
