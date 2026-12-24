import { BITS, CREDIT_SHIFT, ONE, cappedRatio, payRatio, share } from '../demo/round.ts'

/**
 * The whole fund in plain numbers, over many rounds. Same integer steps as contracts/src/Parivault.sol, without
 * interest. contracts/test/Scenarios.t.sol replays what this file predicts on the real contract, to the last unit.
 * It changes itself in place, because ten thousand people over many rounds would be slow to copy.
 */
const INDEX = BITS + CREDIT_SHIFT
const ROUND_UP = (1n << INDEX) - 1n
/** Cash a new lock must leave behind, in 1/256ths of what is owed. The live fund uses 64, a quarter. */
export const RESERVE_SHARE = 64n

export type RoundRecord = {
  fill: bigint
  pay: bigint
  requested: bigint
  paid: bigint
  exitCost: bigint
  cashBefore: bigint
  cashAfter: bigint
  leavers: number
  movers: number
}
type Lock = { asked: bigint; amount: bigint; announcedIn: number; state: 'announced' | 'running' | 'returned' }

export class PlainFund {
  readonly position: bigint[]
  readonly received: bigint[]
  readonly requested: bigint[]
  /** The round each waiting request belongs to, or -1. */
  readonly askedIn: number[]
  readonly rounds: RoundRecord[] = []
  readonly locks: Lock[] = []
  liquid = 0n
  surplus = 0n
  owed = 0n
  private readonly creditSeen: bigint[]
  private readonly reserveShare: bigint
  private active = 0n
  private index = 0n
  private lockable = 0n
  private owedAtClose = 0n
  private reserveTaken = false
  private asked = 0n
  private leavers = 0
  private movers = 0

  constructor(people: number, reserveShare = RESERVE_SHARE) {
    const zeros = () => Array<bigint>(people).fill(0n)
    this.position = zeros()
    this.received = zeros()
    this.requested = zeros()
    this.creditSeen = zeros()
    this.askedIn = Array<number>(people).fill(-1)
    this.reserveShare = reserveShare
  }

  get round() { return this.rounds.length }

  move(i: number, deposit: bigint, withdraw: bigint) {
    this.credit(i)
    if (this.canCollect(i)) this.collect(i)
    const first = this.askedIn[i] === -1
    const held = this.position[i]! + deposit
    const leaving = withdraw < held ? withdraw : held
    this.position[i] = held - leaving
    this.requested[i] = this.requested[i]! + leaving
    this.askedIn[i] = this.round
    this.liquid += deposit
    this.owed += deposit
    this.asked += leaving
    this.active += deposit - leaving
    if (first) {
      this.movers++
      if (leaving > 0n) this.leavers++
    }
  }

  /** Closes the round. `exitCost: false` is only for comparing: the contract always takes it. */
  close(exitCost = true) {
    const cash = this.liquid
    const rate = cappedRatio(this.surplus << CREDIT_SHIFT, this.active)
    const credited = (this.active * rate + ROUND_UP) >> INDEX
    this.index += rate
    this.surplus -= credited
    this.owed += credited

    const fill = cappedRatio(cash, this.asked)
    const pay = exitCost ? payRatio(fill) : fill
    const paid = share(this.asked, pay)
    const cost = share(this.asked, fill - pay)
    this.liquid -= paid
    this.surplus += cost
    this.owed -= cost
    this.lockable = this.liquid
    this.owedAtClose = this.owed
    this.reserveTaken = false
    this.rounds.push({
      fill, pay, requested: this.asked, paid, exitCost: cost, cashBefore: cash, cashAfter: this.liquid,
      leavers: this.leavers, movers: this.movers,
    })
    this.asked = 0n
    this.leavers = 0
    this.movers = 0
  }

  canCollect(i: number) { return this.askedIn[i] !== -1 && this.askedIn[i]! < this.round }

  collect(i: number) {
    this.credit(i)
    const { fill, pay } = this.rounds[this.askedIn[i]!]!
    const paid = share(this.requested[i]!, pay)
    const back = share(this.requested[i]!, ONE - fill)
    this.received[i] = this.received[i]! + paid
    this.position[i] = this.position[i]! + back
    this.active += back
    this.owed -= paid
    this.requested[i] = 0n
    this.askedIn[i] = -1
  }

  /** Brings a position up to date with exit costs shared out since it was last touched. */
  credit(i: number) {
    const credit = (this.position[i]! * (this.index - this.creditSeen[i]!)) >> INDEX
    this.position[i] = this.position[i]! + credit
    this.active += credit
    this.creditSeen[i] = this.index
  }

  announceLock(amount: bigint) {
    this.locks.push({ asked: amount, amount: 0n, announcedIn: this.round, state: 'announced' })
  }

  /** Starts what was announced in the round before. Older announcements have lapsed. */
  startLocks() {
    for (const lock of this.locks) {
      if (lock.state !== 'announced' || lock.announcedIn + 1 !== this.round) continue
      if (!this.reserveTaken) {
        const reserve = (this.owedAtClose * this.reserveShare) >> 8n
        this.lockable = this.lockable > reserve ? this.lockable - reserve : 0n
        this.reserveTaken = true
      }
      lock.amount = lock.asked < this.lockable ? lock.asked : this.lockable
      lock.state = 'running'
      this.lockable -= lock.amount
      this.liquid -= lock.amount
    }
  }

  returnLock(id: number) {
    const lock = this.locks[id]!
    if (lock.state !== 'running') return
    lock.state = 'returned'
    this.liquid += lock.amount
  }

  get locked() {
    return this.locks.reduce((all, lock) => all + (lock.state === 'running' ? lock.amount : 0n), 0n)
  }
}
