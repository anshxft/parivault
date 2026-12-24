// Writes the shared test vectors. Both the contract test and the demo test must agree with the file.
import { writeFileSync } from 'node:fs'
import { fairRound } from '../src/demo/round.ts'
import { SCENARIOS, run } from '../src/sim/scenarios.ts'

const USD = 1_000_000n
const HOLDERS = 6
const CASES = [
  [1_500, 4], // the demo's opening state
  [0, 3],
  [20, 6], // cost rounds to zero
  [250, 1],
  [1_000, 1], // exactly enough
  [1_999, 2],
  [3_333, 5],
  [6_000, 6],
]
const cases = CASES.map(([cash, leavers]) => {
  const positions = Array(HOLDERS).fill(1_000n * USD)
  const requests = positions.map((position, i) => (i < leavers ? position : 0n))
  const outcome = fairRound(BigInt(cash) * USD, positions, requests)
  const column = (key) => outcome.map((holder) => Number(holder[key]))
  return { cash: cash * Number(USD), leavers, paid: column('paid'), left: column('left'), credit: column('credit') }
})
writeFileSync(new URL('../../contracts/test/vectors/rounds.json', import.meta.url), JSON.stringify({ cases }, null, 2) + '\n')

// Longer stories. contracts/test/Scenarios.t.sol plays the same steps on the contract and compares every number.
const NOBODY = []
const stories = SCENARIOS.map((story) => {
  const expected = []
  run(story, (fund) => {
    const last = fund.rounds.at(-1)
    expected.push({
      fill: Number(last.fill), pay: Number(last.pay), requested: Number(last.requested), paid: Number(last.paid),
      liquid: Number(fund.liquid), surplus: Number(fund.surplus), locked: Number(fund.locked), owed: Number(fund.owed),
      leavers: last.leavers, positions: fund.position.map(Number), received: fund.received.map(Number),
    })
  })
  // Every field is present, because Solidity cannot read a missing one.
  const steps = story.steps.map((step, i) => ({
    returns: step.returns ?? NOBODY, collectFirst: step.collectFirst ?? NOBODY, asks: step.asks ?? NOBODY,
    blanks: step.blanks ?? NOBODY, lock: step.lock ?? 0,
    collectAll: !step.collect, collect: step.collect ?? NOBODY, expected: expected[i],
  }))
  return { id: story.id, name: story.name, deposits: story.deposits, steps }
})
writeFileSync(new URL('../../contracts/test/vectors/scenarios.json', import.meta.url), JSON.stringify({ stories }, null, 1) + '\n')
