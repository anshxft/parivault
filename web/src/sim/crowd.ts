import { seeded } from '../lib/seeded.ts'

export type Sizes = 'equal' | 'mixed' | 'whale'
export type Setup = {
  people: number
  /** Everything people put in, in whole USDC. */
  size: number
  /** Percent of it that is cash when the trouble starts. The rest is locked. */
  cash: number
  /** Percent of the people who want everything back in the first round. */
  leaving: number
  /** Percent of those still in who join them in each later round. */
  joining: number
  /** Percent of those who stay who send a blank move. */
  blanks: number
  sizes: Sizes
  rounds: number
  /** The round before which the locked money comes back. 0 means it does not. */
  unlock: number
  seed: number
}

export const LIMITS = {
  people: [10, 10_000], size: [10_000, 500_000_000], cash: [0, 100], leaving: [0, 100], joining: [0, 100], blanks: [0, 100],
  rounds: [1, 12], unlock: [0, 12],
} as const

const BASE: Setup = { people: 200, size: 2_000_000, cash: 30, leaving: 60, joining: 10, blanks: 20, sizes: 'mixed', rounds: 6, unlock: 5, seed: 7 }
export const PRESETS: { id: string; name: string; setup: Setup }[] = [
  { id: 'calm', name: 'A calm week', setup: { ...BASE, cash: 60, leaving: 15, joining: 3 } },
  { id: 'half', name: 'Half can be paid', setup: { ...BASE, cash: 30, leaving: 60, joining: 0 } },
  { id: 'panic', name: 'Full panic', setup: { ...BASE, cash: 25, leaving: 95, joining: 60 } },
  { id: 'slow', name: 'A slow spread of fear', setup: { ...BASE, cash: 35, leaving: 10, joining: 25, rounds: 8, unlock: 7 } },
  { id: 'whale', name: 'The biggest investor leaves', setup: { ...BASE, cash: 30, leaving: 20, sizes: 'whale' } },
  { id: 'dry', name: 'Almost no cash', setup: { ...BASE, cash: 4, leaving: 70, joining: 10 } },
  { id: 'nothing', name: 'The locks never pay back', setup: { ...BASE, cash: 25, leaving: 50, joining: 20, rounds: 8, unlock: 0 } },
  { id: 'quick', name: 'A quick recovery', setup: { ...BASE, cash: 25, leaving: 80, joining: 0, rounds: 4, unlock: 2 } },
  { id: 'small', name: 'Ten friends', setup: { ...BASE, people: 10, size: 10_000, cash: 30, leaving: 60, sizes: 'equal' } },
  { id: 'crowd', name: 'Ten thousand people', setup: { ...BASE, people: 10_000, size: 100_000_000 } },
]

/** Keeps every number inside its limits, so that whatever a form or a link says can be simulated. */
export function tidy(setup: Setup): Setup {
  const fit = (key: keyof typeof LIMITS) => {
    const [least, most] = LIMITS[key]
    const value = Math.round(Number(setup[key]))
    return Number.isFinite(value) ? Math.min(most, Math.max(least, value)) : least
  }
  return {
    people: fit('people'), size: fit('size'), cash: fit('cash'), leaving: fit('leaving'), joining: fit('joining'), blanks: fit('blanks'),
    rounds: fit('rounds'), unlock: fit('unlock'), sizes: setup.sizes, seed: Math.round(setup.seed) || 1,
  }
}

const USD = 1_000_000n
export type Crowd = {
  deposits: bigint[]
  /** What a person leaves in when they go. Nobody, unless it is given. */
  keeps?: Map<number, bigint>
  /** For each round, who asks for everything, in the order in which they come. People stay in later rounds until paid. */
  arrivals: number[][]
  /** For each round, who sends a blank move. */
  blanks: number[][]
}

/** Invented people. The same seed always gives the same ones. */
export function crowdOf(setup: Setup): Crowd {
  const random = seeded(setup.seed)
  const weights = Array.from({ length: setup.people }, (_, i) => {
    if (setup.sizes === 'equal') return 1
    if (setup.sizes === 'whale' && i === 0) return setup.people * 0.6
    return 0.2 + random() ** 3 * 5 // many small holders and a few large ones
  })
  const all = weights.reduce((sum, weight) => sum + weight, 0)
  const deposits = weights.map((weight) => BigInt(Math.max(1, Math.round((setup.size * weight) / all))) * USD)

  const waiting = shuffled(setup.people, random)
  // The story is about the biggest investor, so they are among the first to go.
  if (setup.sizes === 'whale') waiting.unshift(...waiting.splice(waiting.indexOf(0), 1))
  const arrivals: number[][] = []
  const blanks: number[][] = []
  for (let round = 0; round < setup.rounds; round++) {
    const share = round === 0 ? setup.leaving : setup.joining
    arrivals.push(waiting.splice(0, Math.round((waiting.length * share) / 100)))
    blanks.push(waiting.filter(() => random() * 100 < setup.blanks))
  }
  return { deposits, arrivals, blanks }
}

function shuffled(length: number, random: () => number): number[] {
  const order = Array.from({ length }, (_, i) => i)
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j]!, order[i]!]
  }
  return order
}
