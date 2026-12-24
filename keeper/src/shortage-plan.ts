/** The order of a normal round, a real shortage and a recovery with three wallets, worked out from the chain alone, so it can stop and go on anywhere. */

import type { Hex } from 'viem'
import { NOTICE } from './plan.ts'

export type Actor = 'manager' | 'second' | 'third'
/** What each wallet puts in: 2,100 USDC in all, in unequal parts, so that an equal share is easy to tell from an equal amount. */
export const JOIN_USDC: Record<Actor, bigint> = { manager: 250_000_000n, second: 975_000_000n, third: 875_000_000n }
/** Taken out while there is enough for everybody, and paid in full. It leaves 2,000. */
export const TAKE_USDC = 100_000_000n
/** What each wallet held when it asked for everything back, without interest. Undefined while the first payout cannot be read. */
export function heldBeforeRun(normalRound: { payouts: Partial<Record<Actor, bigint>> } | undefined): Record<Actor, bigint> | undefined {
  const taken = normalRound ? normalRound.payouts.second : 0n
  return taken === undefined ? undefined : { ...JOIN_USDC, second: JOIN_USDC.second - taken }
}
/** Locked before the run, so that half of what everyone asks for can be paid. */
export const LOCK_USDC = 1_000_000_000n

export type Person = {
  /** Round of the latest move, or -1. */
  movedIn: number
  /** Has a request that is not paid out yet. */
  waiting: boolean
  publicUsdc: bigint
  approved: boolean
  hasPrivate: boolean
  allowsFund: boolean
  /** The encrypted amount of the latest payout. */
  payout: Hex
}
/** `unlocksAt` is 0 until the lock starts. */
export type Lock = { announcedIn: number; unlocksAt: number; returned: boolean }
export type State = {
  now: number
  round: number
  closesAt: number
  roundLength: number
  people: Record<Actor, Person>
  /** The round the story starts in. */
  firstRound: number
  /** The story's own lock: the first one since the start that did not lapse. */
  lock?: Lock
  /** Wallet 1 has suggested the lock to the council, and the suggestion still stands. */
  proposed: boolean
  /** Set once the round with the run has closed. */
  totalsOpenAt?: number
  totalsOpen: boolean
  /** Go on after the run: with the lock back, one wallet leaves completely and another sends a blank move beside it. */
  recovery: boolean
}

export type StepName =
  | 'mint' | 'approve' | 'convert' | 'allow' | 'join' | 'propose' | 'announce' | 'closeQuiet' | 'takeSome' | 'closeNotice' | 'startLock' | 'collectSome' | 'leave' | 'closeRun'
  | 'collect' | 'openTotals' | 'returnLock' | 'leaveRest' | 'blank' | 'closeRecovery' | 'collectRest'
export type Step = { name: StepName; by: Actor; notBefore?: number }

/** Measured on BNB testnet or a copy of it, rounded up. Used only to say beforehand what the rest will cost. */
export const GAS: Record<StepName, bigint> = {
  mint: 80_000n, approve: 60_000n, convert: 400_000n, allow: 60_000n, join: 1_450_000n, propose: 450_000n, announce: 200_000n,
  closeQuiet: 4_300_000n, takeSome: 2_200_000n, closeNotice: 4_300_000n, startLock: 400_000n, collectSome: 950_000n, leave: 2_350_000n, closeRun: 4_500_000n, collect: 950_000n, openTotals: 150_000n,
  returnLock: 200_000n, leaveRest: 1_800_000n, blank: 1_650_000n, closeRecovery: 4_300_000n, collectRest: 950_000n,
}

export const EVERYONE = ['manager', 'second', 'third'] as const

export class Interrupted extends Error {}

/** The round people run in is the one the lock starts in. Until there is a lock, it would be announced in the open round. */
export const runRound = (state: Pick<State, 'round' | 'lock'>) => (state.lock?.announcedIn ?? state.round) + NOTICE

/** What is still to do, in order. Empty when the story is over. */
export function remaining(state: State): Step[] {
  const run = runRound(state)
  const quiet = run - NOTICE
  const { people, lock, round } = state
  const steps: Step[] = []
  const need = (done: boolean, name: StepName, by: Actor, notBefore?: number) => {
    if (!done) steps.push({ name, by, notBefore })
  }

  const joined = (who: Actor) => people[who].movedIn >= state.firstRound
  for (const who of EVERYONE) {
    const w = people[who]
    need(joined(who) || w.hasPrivate || w.publicUsdc >= JOIN_USDC[who], 'mint', who)
    need(joined(who) || w.hasPrivate || w.approved, 'approve', who)
    need(joined(who) || w.hasPrivate, 'convert', who)
    need(joined(who) || w.allowsFund, 'allow', who)
  }
  // After its time a round takes no more moves, so whoever is late joins the next one. The lock waits for all three.
  for (const who of EVERYONE) need(joined(who), 'join', who)
  need(lock !== undefined || state.proposed, 'propose', 'manager')
  need(lock !== undefined, 'announce', 'second')
  need(round > quiet, 'closeQuiet', 'manager', round === quiet ? state.closesAt : undefined)
  // The normal round, which is also the round of notice: one wallet takes some out, and there is enough for it.
  const normal = run - 1
  // It is given up when it does not work for a whole round length, because the lock would lapse behind it.
  const tooLate = round === normal && state.now >= state.closesAt + state.roundLength
  need(people.second.movedIn >= normal || round > normal || tooLate, 'takeSome', 'second')
  need(round >= run, 'closeNotice', 'manager', round === run - 1 ? state.closesAt : undefined)
  need((lock?.unlocksAt ?? 0) > 0, 'startLock', 'manager')
  need(round > normal && !(people.second.waiting && people.second.movedIn === normal), 'collectSome', 'second')
  for (const who of EVERYONE) {
    const left = people[who].movedIn >= run
    if (!left && round > run) throw new Interrupted('The round closed before all three wallets had asked to leave. Their money is safe. Add --restart to play the story again.')
    need(left, 'leave', who)
  }
  need(round > run, 'closeRun', 'manager', round === run ? state.closesAt : undefined)
  for (const who of EVERYONE) need(round > run && !(people[who].waiting && people[who].movedIn === run), 'collect', who)
  need(state.totalsOpen, 'openTotals', 'manager', state.totalsOpenAt)
  need(lock?.returned ?? false, 'returnLock', 'manager', lock?.unlocksAt || undefined)
  if (!state.recovery) return steps

  const recovery = people.manager.movedIn > run ? people.manager.movedIn : undefined
  need(recovery !== undefined, 'leaveRest', 'manager')
  need(people.second.movedIn > run || (recovery !== undefined && round > recovery), 'blank', 'second')
  const closed = recovery !== undefined && round > recovery
  need(closed, 'closeRecovery', 'manager', recovery === round ? state.closesAt : undefined)
  need(closed && !people.manager.waiting, 'collectRest', 'manager')
  return steps
}

export type Part = 'normal' | 'shortage' | 'recovery'
export type Payouts = Partial<Record<Part, Partial<Record<Actor, Hex>>>>

/** Which payouts can be read from the wallets now. A later one takes the place of an earlier one, so each has to be noted in time. */
export function payoutsIn(state: State): Payouts {
  const run = runRound(state)
  const found: Payouts = {}
  for (const who of EVERYONE) {
    const { movedIn, waiting, payout } = state.people[who]
    if (waiting || movedIn < 0 || movedIn >= state.round || state.lock === undefined) continue
    const part: Part | undefined = movedIn === run ? 'shortage' : movedIn === run - 1 && who === 'second' ? 'normal' : movedIn > run && who === 'manager' ? 'recovery' : undefined
    if (part) found[part] = { ...found[part], [who]: payout }
  }
  return found
}

/** Extra on top of the estimate, because each fee is sent with a margin and part of it stays in the extra wallets. */
const MARGIN_PERCENT = 10n
const PREPARING: StepName[] = ['mint', 'approve', 'convert', 'allow']

/**
 * The least the wallets must hold to go on. Preparing can stop anywhere. From the first deposit until the run has closed it
 * must not: anyone may close a round, and one closed with a wallet missing would hide the totals.
 */
export function neededNow(steps: Step[], fees: Fees): bigint {
  const lastOfRun = steps.findIndex((step) => step.name === 'closeRun')
  const next = steps.slice(0, 1)
  const mustFinish = next.some((step) => PREPARING.includes(step.name)) || lastOfRun < 0 ? next : steps.slice(0, lastOfRun + 1)
  return (cost(mustFinish, fees) * (100n + MARGIN_PERCENT)) / 100n
}

export function cost(steps: Step[], fees: Fees): bigint {
  return steps.reduce((sum, step) => sum + GAS[step.name] * fees(step.name), 0n)
}

/** What each step pays for a unit of gas. */
export type Fees = (step: StepName) => bigint
/** These have to land while a round of five minutes is open, so they never wait for a cheap block. */
const IN_A_HURRY: readonly StepName[] = ['join', 'leave', 'blank']
export const feesWith = (normal: bigint, low = normal): Fees => (step) => (low < normal && !IN_A_HURRY.includes(step) ? low : normal)

const WHO: Record<Actor, string> = { manager: 'Wallet 1', second: 'Wallet 2', third: 'Wallet 3' }
const WHAT: Record<StepName, string> = {
  mint: 'takes free play USDC',
  approve: 'allows the private USDC contract to take it',
  convert: 'turns it into private USDC',
  allow: 'lets the fund take private USDC',
  join: 'deposits',
  propose: 'asks the council to lock half the money',
  announce: 'agrees, which announces the lock',
  closeQuiet: 'closes the round of the deposits',
  takeSome: 'asks for 100 USDC on a normal day',
  closeNotice: 'closes the normal round, which was also the notice',
  startLock: 'starts the lock',
  collectSome: 'collects its 100 USDC in full',
  leave: 'asks for everything back',
  closeRun: 'closes the round with the run',
  collect: 'collects its share',
  openTotals: 'opens the totals of the run',
  returnLock: 'returns the locked money',
  leaveRest: 'asks for the rest',
  blank: 'sends a blank move',
  closeRecovery: 'closes the recovery round',
  collectRest: 'collects the rest',
}
export const tell = (step: Pick<Step, 'name' | 'by'>) => `${WHO[step.by]} ${WHAT[step.name]}`
