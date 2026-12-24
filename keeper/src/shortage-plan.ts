/** The order of a real shortage with three wallets, worked out from the chain alone, so it can stop and go on anywhere. */

/** Two extra wallets put in this much each. The manager's wallet already has money in the fund. */
export const JOIN_USDC = 875_000_000n
/** Locked before the run, so that half of what everyone asks for can be paid. */
export const LOCK_USDC = 1_000_000_000n

export type Actor = 'manager' | 'second' | 'third'
export type Holder = {
  /** Round of the latest move, or -1. */
  movedIn: number
  /** Has a request that is not paid out yet. */
  waiting: boolean
}
export type Helper = Holder & { publicUsdc: bigint; approved: boolean; hasPrivate: boolean; allowsFund: boolean }
export type State = {
  now: number
  round: number
  closesAt: number
  manager: Holder
  second: Helper
  third: Helper
  /** The round the story starts in, and how many locks there were before it. */
  firstRound: number
  locksBefore: number
  locks: { unlocksAt: number; returned: boolean }[]
  /** The manager's wallet has suggested the lock to the council, and the suggestion still stands. */
  proposed: boolean
  /** Set once the round with the run has closed. */
  totalsOpenAt?: number
  totalsOpen: boolean
}

export type StepName =
  | 'mint' | 'approve' | 'convert' | 'allow' | 'join' | 'closeQuiet' | 'propose' | 'lock' | 'leave' | 'closeRun' | 'collect' | 'openTotals' | 'returnLock'
export type Step = { name: StepName; by: Actor; notBefore?: number }

/** Measured on BNB testnet or a copy of it, rounded up. Used only to say beforehand what the rest will cost. */
export const GAS: Record<StepName, bigint> = {
  mint: 80_000n, approve: 60_000n, convert: 400_000n, allow: 60_000n, join: 1_450_000n, closeQuiet: 4_600_000n, propose: 450_000n, lock: 350_000n,
  leave: 2_350_000n, closeRun: 4_800_000n, collect: 950_000n, openTotals: 150_000n, returnLock: 150_000n,
}

const HELPERS = ['second', 'third'] as const
const EVERYONE = ['manager', 'second', 'third'] as const

export class Interrupted extends Error {}

/** What is still to do, in order. Empty when the story is over. */
export function remaining(state: State): Step[] {
  const quiet = state.firstRound
  const run = quiet + 1
  const steps: Step[] = []
  const need = (done: boolean, name: StepName, by: Actor, notBefore?: number) => {
    if (!done) steps.push({ name, by, notBefore })
  }

  for (const who of HELPERS) {
    const w = state[who]
    const joined = w.movedIn >= quiet
    if (!joined && state.round > quiet) throw new Interrupted('Somebody closed the round before both wallets had joined.')
    need(joined || w.hasPrivate || w.publicUsdc >= JOIN_USDC, 'mint', who)
    need(joined || w.hasPrivate || w.approved, 'approve', who)
    need(joined || w.hasPrivate, 'convert', who)
    need(joined || w.allowsFund, 'allow', who)
  }
  for (const who of HELPERS) need(state[who].movedIn >= quiet, 'join', who)
  need(state.round > quiet, 'closeQuiet', 'manager', state.round === quiet ? state.closesAt : undefined)
  const locked = state.locks.length > state.locksBefore
  need(locked || state.proposed, 'propose', 'manager')
  need(locked, 'lock', 'second')
  for (const who of EVERYONE) {
    const left = state[who].movedIn >= run
    if (!left && state.round > run) throw new Interrupted('Somebody closed the round before all three wallets had asked to leave.')
    need(left, 'leave', who)
  }
  need(state.round > run, 'closeRun', 'manager', state.round === run ? state.closesAt : undefined)
  for (const who of EVERYONE) need(state.round > run && !(state[who].waiting && state[who].movedIn === run), 'collect', who)
  need(state.totalsOpen, 'openTotals', 'manager', state.totalsOpenAt)
  const lock = state.locks[state.locksBefore]
  need(lock?.returned ?? false, 'returnLock', 'manager', lock?.unlocksAt)
  return steps
}

/** Extra on top of the estimate, because each fee is sent with a margin and part of it stays in the extra wallets. */
const MARGIN_PERCENT = 10n
const PREPARING: StepName[] = ['mint', 'approve', 'convert', 'allow']

/**
 * The least the wallets must hold to go on. Preparing can stop anywhere. From the first deposit until the run has closed it
 * must not: anyone may close a round, and one closed with a wallet missing would hide the totals.
 */
export function neededNow(steps: Step[], gasPrice: bigint): bigint {
  const lastOfRun = steps.findIndex((step) => step.name === 'closeRun')
  const next = steps.slice(0, 1)
  const mustFinish = next.some((step) => PREPARING.includes(step.name)) || lastOfRun < 0 ? next : steps.slice(0, lastOfRun + 1)
  return (cost(mustFinish, gasPrice) * (100n + MARGIN_PERCENT)) / 100n
}

export function cost(steps: Step[], gasPrice: bigint): bigint {
  return steps.reduce((sum, step) => sum + GAS[step.name], 0n) * gasPrice
}

const WHO: Record<Actor, string> = { manager: 'Wallet 1', second: 'Wallet 2', third: 'Wallet 3' }
const WHAT: Record<StepName, string> = {
  mint: 'takes free play USDC',
  approve: 'allows the private USDC contract to take it',
  convert: 'turns it into private USDC',
  allow: 'lets the fund take private USDC',
  join: 'deposits',
  closeQuiet: 'closes the calm round',
  propose: 'asks the council to lock half the money',
  lock: 'agrees, which locks it',
  leave: 'asks for everything back',
  closeRun: 'closes the round with the run',
  collect: 'collects its share',
  openTotals: 'opens the totals of the run',
  returnLock: 'returns the locked money',
}
export const tell = (step: Step) => `${WHO[step.by]} ${WHAT[step.name]}`
