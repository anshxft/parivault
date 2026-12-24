// Writes the shared test vectors. Both the contract test and the demo test must agree with the file.
import { writeFileSync } from 'node:fs'
import { fairRound } from '../src/demo/round.ts'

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
