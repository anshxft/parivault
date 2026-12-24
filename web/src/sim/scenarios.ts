import { PlainFund } from './fund.ts'

/** Ten stories, in whole dollars. Each is replayed on the real contract by contracts/test/Scenarios.t.sol. */
export type Step = {
  /** Locks to bring back before anyone moves. */
  returns?: number[]
  /** People who collect an older payout before this round's moves. */
  collectFirst?: number[]
  /** What each person asks for. 0 stays out of the round. */
  asks?: number[]
  /** People who send a blank move. */
  blanks?: number[]
  /** Announced in this round. After a whole round of notice, it starts in the one after. */
  lock?: number
  /** Who collects after the close. Everyone who asked, unless it is given. */
  collect?: number[]
}
export type Scenario = { id: string; name: string; deposits: number[]; steps: Step[] }

const ALL = 1_000_000
export const SCENARIOS: Scenario[] = [
  { id: 'A', name: 'Normal liquidity', deposits: [1000, 1000, 1000, 1000, 1000, 1000],
    steps: [{ lock: 2000 }, {}, { asks: [500, 700, 0, 300, 0, 0] }, {}] },
  { id: 'B', name: 'Moderate shortage', deposits: [1000, 1000, 1000, 1000, 1000, 1000],
    steps: [{ lock: 3600 }, {}, { asks: [ALL, ALL, ALL, ALL, 0, 0] }, {}] },
  { id: 'C', name: 'Severe shortage', deposits: [1000, 1000, 1000, 1000, 1000, 1000],
    steps: [{ lock: ALL }, {}, { asks: [ALL, 400, 0, 0, 0, 0] }, { asks: [0, ALL, ALL, ALL, ALL, 0] }, {}] },
  { id: 'D', name: 'Large investor leaves', deposits: [12000, 1000, 1000, 1000, 1000, 1000],
    steps: [{ lock: 9000 }, {}, { asks: [ALL, 300, 0, 200, 0, 0] }, {}] },
  { id: 'E', name: 'Too few leave to show a total', deposits: [1000, 1000, 1000, 1000, 1000, 1000],
    steps: [{ lock: 4500 }, {}, { asks: [ALL, ALL, 0, 0, 0, 0], blanks: [2, 3] }, {}] },
  { id: 'F', name: 'Only blank moves', deposits: [1000, 1000, 1000, 1000, 1000, 1000],
    steps: [{ lock: 3000 }, {}, { blanks: [0, 1, 2, 3, 4, 5] }, {}] },
  { id: 'G', name: 'Shortage, then full recovery', deposits: [1000, 1000, 1000, 1000, 1000, 1000],
    steps: [{ lock: 4500 }, {}, { asks: [ALL, ALL, ALL, ALL, 0, 0] }, {}, { returns: [0], asks: [ALL, ALL, ALL, ALL, ALL, ALL] }] },
  { id: 'H', name: 'Nobody withdraws', deposits: [1000, 2000, 500, 1000, 0, 0], steps: [{ lock: 1000 }, {}, {}, {}] },
  { id: 'I', name: 'Shortage after shortage', deposits: [1000, 1000, 1000, 1000, 1000, 1000],
    steps: [{ lock: 4000 }, {}, { asks: [ALL, ALL, ALL, ALL, 0, 0] }, { asks: [ALL, ALL, ALL, 0, ALL, 0] },
      { returns: [0], asks: [500, 0, 0, 500, 0, 0], lock: 2000 }, {}, { asks: [ALL, ALL, ALL, ALL, ALL, 0] }, {}] },
  { id: 'J', name: 'Collected three rounds late', deposits: [1000, 1000, 1000, 1000, 1000, 1000],
    steps: [{ lock: 3000 }, {}, { asks: [ALL, ALL, ALL, ALL, 0, 0], collect: [1, 2] }, { asks: [0, 200, 0, 0, 0, 0] }, {}, { collectFirst: [0, 3], returns: [0], asks: [ALL, 0, 0, 0, 0, 0] }] },
]

const USD = 1_000_000n
const usd = (amount: number) => BigInt(amount) * USD

/** Plays a story and calls `after` once each round's collections are in. */
export function run(scenario: Scenario, after: (fund: PlainFund) => void): PlainFund {
  const fund = new PlainFund(scenario.deposits.length)
  scenario.deposits.forEach((deposit, i) => { if (deposit > 0) fund.move(i, usd(deposit), 0n) })
  for (const step of scenario.steps) {
    fund.startLocks()
    step.returns?.forEach((id) => fund.returnLock(id))
    step.collectFirst?.forEach((i) => fund.collect(i))
    step.asks?.forEach((ask, i) => { if (ask > 0) fund.move(i, 0n, usd(ask)) })
    step.blanks?.forEach((i) => fund.move(i, 0n, 0n))
    if (step.lock) fund.announceLock(usd(step.lock))
    fund.close()
    const collectors = step.collect ?? fund.askedIn.flatMap((round, i) => (round === fund.round - 1 ? [i] : []))
    collectors.forEach((i) => { if (fund.canCollect(i)) fund.collect(i) })
    after(fund)
  }
  return fund
}
