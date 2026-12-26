import { USDC_DECIMALS } from '../addresses'
import { fairRound, openQueueRound, type Outcome } from './round'

const USD = 10n ** BigInt(USDC_DECIMALS)
const NEIGHBOURS = ['Ana', 'Bo', 'Chen', 'Dara', 'Eli']

export const HELD = 1_000n * USD
export const FUND_SIZE = HELD * BigInt(NEIGHBOURS.length + 1)
export const MIN_CROWD = 3
export const MAX_OTHERS = NEIGHBOURS.length

export type Choice = 'withdraw' | 'stay' | 'blank'
/** `cash` is in whole USDC. `others` is how many neighbours withdraw everything before you act. */
export type Setup = { cash: number; others: number; choice: Choice }
export type Person = { name: string; isYou: boolean; moved: boolean; request: bigint; open: Outcome; fair: Outcome }

export function play({ cash, others, choice }: Setup): Person[] {
  const names = [...NEIGHBOURS.slice(0, others), 'You', ...NEIGHBOURS.slice(others)]
  const requests = names.map((_, i) => (i < others || (i === others && choice === 'withdraw') ? HELD : 0n))
  const positions = names.map(() => HELD)
  const open = openQueueRound(BigInt(cash) * USD, positions, requests)
  const fair = fairRound(BigInt(cash) * USD, positions, requests)
  return names.map((name, i) => ({
    name,
    isYou: i === others,
    moved: requests[i]! > 0n || (i === others && choice === 'blank'),
    request: requests[i]!,
    open: open[i]!,
    fair: fair[i]!,
  }))
}

export const total = (values: bigint[]) => values.reduce((all, value) => all + value, 0n)
/** What a person started with, less what they were paid and what they still hold. */
export const costOf = ({ paid, left }: Outcome) => HELD - paid - left
