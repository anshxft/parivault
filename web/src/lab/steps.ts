import { ratio } from '../lib/money'
import type { Result } from '../sim/simulate'

export type Stage = 'opens' | 'unlocks' | 'asks' | 'closes'
/** One picture of the story. `closed` rounds are over by then, and people have asked in `asked` of them. */
export type StoryStep = { stage: Stage; round: number; closed: number; asked: number }

/** The life of the fund, one step at a time: money comes back, people ask, the round closes and pays. */
export function storyOf(result: Result): StoryStep[] {
  return [
    { stage: 'opens', round: 0, closed: 0, asked: 0 },
    ...result.rounds.flatMap(({ unlocked }, r): StoryStep[] => [
      ...(unlocked && result.start.locked > 0 ? [{ stage: 'unlocks', round: r, closed: r, asked: r } as const] : []),
      { stage: 'asks', round: r, closed: r, asked: r + 1 },
      { stage: 'closes', round: r, closed: r + 1, asked: r + 1 },
    ]),
  ]
}

const percent = (share: number) => `${Math.round(share * 100)}%`
export const people = (count: number) => (count === 1 ? '1 person' : `${count.toLocaleString('en-US')} people`)

export function tell(result: Result, { stage, round }: StoryStep): string {
  const now = result.rounds[round]!
  if (stage === 'opens') {
    const { cash, locked } = result.start
    return `The fund holds ${percent(cash / (cash + locked))} of its money in cash.${locked > 0 ? ' The rest is locked.' : ''}`
  }
  if (stage === 'unlocks') return `Before round ${round + 1} the locked money comes back.`
  if (stage === 'asks') return `Round ${round + 1}. By now ${people(now.asking)} ${now.asking === 1 ? 'has' : 'have'} asked for their money.`
  if (now.fill === 1) return `Round ${round + 1} closes. There is enough cash, so everyone who asked is paid in full.`
  return `Round ${round + 1} closes short. The queue pays whoever came first. The other two pay everyone ${ratio(now.pay)} of what they asked for in this round.`
}

export const dollars = (units: number) => Math.round(units / 1e6).toLocaleString('en-US')
