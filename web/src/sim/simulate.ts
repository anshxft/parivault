import { crowdOf, type Crowd, type Setup } from './crowd.ts'
import { PlainFund } from './fund.ts'

/**
 * The same people and the same cash under two rules. A public fund that pays pro rata and Parivault share the second
 * rule: what tells them apart is who can read the amounts, not what is paid.
 */
export type System = 'queue' | 'shared'

/** Everything after one round. Amounts are in units of 0.000001 USDC and stay exact below nine billion USDC. */
export type Frame = {
  cash: number
  locked: number
  /** Since the start, per person. */
  received: Float64Array
  /** Still in the fund, waiting requests included. */
  inside: Float64Array
}
export type Round = {
  /** People who have asked to leave by now. */
  asking: number
  /** 1 for each wallet the chain shows as moving in this round, whether it leaves or sends a blank move. */
  moved: Uint8Array
  unlocked: boolean
  /** What the common rule paid on each request, before and after the exit cost. From 0 to 1. */
  fill: number
  pay: number
  frames: Record<System, Frame>
}
export type Result = {
  deposits: Float64Array
  /** The round in which each person first asks to leave, or -1. */
  leftIn: Int16Array
  /** Their place in the line of an open queue, or -1. */
  place: Int32Array
  start: { cash: number; locked: number }
  rounds: Round[]
}

export function simulate(setup: Setup): Result {
  return playOut(crowdOf(setup), setup)
}

export function playOut(crowd: Crowd, { cash, unlock }: Pick<Setup, 'cash' | 'unlock'>): Result {
  const { deposits, arrivals, blanks, keeps } = crowd
  const keep = (i: number) => keeps?.get(i) ?? 0n
  const people = deposits.length
  const all = deposits.reduce((sum, deposit) => sum + deposit, 0n)
  const locked = all - (all * BigInt(cash)) / 100n

  // No reserve here: a fund only gets below a quarter in cash after people have left, and this starts at that moment.
  const shared = new PlainFund(people, 0n)
  deposits.forEach((deposit, i) => shared.move(i, deposit, 0n))
  shared.announceLock(locked)
  shared.close()
  shared.close() // a round of notice
  shared.startLocks()
  for (let i = 0; i < people; i++) shared.collect(i)
  const queue = new OpenQueue(deposits, all - locked, locked, keep)

  const leftIn = new Int16Array(people).fill(-1)
  const place = new Int32Array(people).fill(-1)
  const leaving: number[] = []
  const start = { cash: Number(all - locked), locked: Number(locked) }
  const rounds = arrivals.map((arriving, r): Round => {
    const unlocked = unlock === r + 1
    if (unlocked) {
      shared.returnLock(0)
      queue.unlock()
    }
    for (const i of arriving) {
      place[i] = leaving.push(i) - 1
      leftIn[i] = r
      queue.ask(i)
    }
    // Whoever was not paid in full asks again. The open queue keeps their place instead.
    const moved = new Uint8Array(people)
    for (const i of leaving) {
      shared.credit(i)
      const wanted = shared.position[i]! - keep(i)
      if (wanted <= 0n) continue
      shared.move(i, 0n, wanted)
      moved[i] = 1
    }
    for (const i of blanks[r]!) {
      shared.move(i, 0n, 0n)
      moved[i] = 1
    }
    shared.close()
    for (let i = 0; i < people; i++) {
      if (shared.canCollect(i)) shared.collect(i)
      else shared.credit(i)
    }
    queue.pay()
    const last = shared.rounds.at(-1)!
    return {
      asking: leaving.length,
      moved,
      unlocked,
      fill: Number(last.fill) / 4096,
      pay: Number(last.pay) / 4096,
      frames: {
        queue: { cash: Number(queue.cash), locked: Number(queue.locked), received: numbers(queue.received), inside: numbers(queue.inside) },
        shared: { cash: Number(shared.liquid), locked: Number(shared.locked), received: numbers(shared.received), inside: numbers(shared.position) },
      },
    }
  })
  return { deposits: numbers(deposits), leftIn, place, start, rounds }
}

/** The usual fund: requests are public and paid in the order they arrive, for as long as there is cash. */
class OpenQueue {
  readonly received: bigint[]
  readonly inside: bigint[]
  cash: bigint
  locked: bigint
  private readonly line: number[] = []
  private readonly keep: (i: number) => bigint
  private next = 0

  constructor(deposits: bigint[], cash: bigint, locked: bigint, keep: (i: number) => bigint) {
    this.keep = keep
    this.inside = [...deposits]
    this.received = deposits.map(() => 0n)
    this.cash = cash
    this.locked = locked
  }
  ask(i: number) {
    this.line.push(i)
  }
  unlock() {
    this.cash += this.locked
    this.locked = 0n
  }
  pay() {
    while (this.next < this.line.length && this.cash > 0n) {
      const i = this.line[this.next]!
      const wanted = this.inside[i]! - this.keep(i)
      const paid = wanted < this.cash ? wanted : this.cash
      this.inside[i] = this.inside[i]! - paid
      this.received[i] = this.received[i]! + paid
      this.cash -= paid
      if (paid === wanted) this.next++
    }
  }
}

const numbers = (values: bigint[]) => Float64Array.from(values, Number)

export type Summary = {
  /** Of the people who asked to leave: out completely, paid a part, paid nothing. */
  full: number
  part: number
  nothing: number
  /** Share of their deposit that the first and the last tenth of the line have in hand. */
  firstTenth: number
  lastTenth: number
}

/** How the people who asked to leave have fared after a round. */
export function summarise(result: Result, round: number, system: System): Summary {
  const { received, inside } = result.rounds[round]!.frames[system]
  const line = [...result.place.keys()]
    .filter((i) => result.place[i]! >= 0 && result.leftIn[i]! <= round)
    .sort((a, b) => result.place[a]! - result.place[b]!)
  const DUST = 100 // rounding, a hundredth of a cent
  const share = (group: number[]) => {
    const paid = group.reduce((sum, i) => sum + received[i]!, 0)
    const held = group.reduce((sum, i) => sum + result.deposits[i]!, 0)
    return held === 0 ? 0 : paid / held
  }
  const tenth = Math.max(1, Math.round(line.length / 10))
  const nothing = line.filter((i) => received[i] === 0).length
  const full = line.filter((i) => received[i]! > 0 && inside[i]! <= DUST).length
  return { full, nothing, part: line.length - full - nothing, firstTenth: share(line.slice(0, tenth)), lastTenth: share(line.slice(-tenth)) }
}
