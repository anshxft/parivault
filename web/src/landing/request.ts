import { fairRound } from '../demo/round.ts'
import { money, share } from '../lib/money.ts'

/** The request that the page follows: 1,000 USDC in a round that has cash for half of what is asked. */
export const ASKED = 1_000_000_000n
const ASKING = 20
const requests = Array.from({ length: ASKING }, () => ASKED)
const { paid, left } = fairRound((ASKED * BigInt(ASKING)) / 2n, requests, requests)[0]!
export const EXAMPLE = { asked: ASKED, paid, left, cost: ASKED - paid - left }

/** A line in one of the three views. `sealed` is there, but only as ciphertext. */
export type Line = { text: string; sealed?: boolean }
export type Step = { value: string; label: string; you: Line[]; contract: Line[]; others: Line[]; call?: string }

/** In the order of Parivault.sol: move() adds each request to a running encrypted total, seal() sets one share, settle() pays it. */
export const STEPS: Step[] = [
  {
    value: 'ask',
    label: 'You ask',
    you: [{ text: `Withdraw ${money(ASKED)} USDC` }],
    contract: [{ text: 'Nothing has reached it yet' }],
    others: [{ text: 'Nothing has reached the chain yet' }],
  },
  {
    value: 'encrypt',
    label: 'Your browser encrypts',
    you: [{ text: `Withdraw ${money(ASKED)} USDC` }, { text: 'Deposit 0.00 USDC, sent along so that every move looks alike' }],
    contract: [{ text: 'Deposit', sealed: true }, { text: 'Withdrawal', sealed: true }, { text: 'It checks the proof that comes with both, and opens neither' }],
    others: [{ text: 'Your wallet address, and the time' }, { text: 'Deposit', sealed: true }, { text: 'Withdrawal', sealed: true }],
    call: 'move',
  },
  {
    value: 'add',
    label: 'The contract calculates',
    you: [{ text: 'Your request waits until the round closes' }],
    contract: [{ text: 'The total of all requests', sealed: true }, { text: 'How much of it the cash covers', sealed: true }, { text: 'One share for every request, after the exit cost', sealed: true }],
    others: [{ text: 'That the round closed' }, { text: 'How many wallets moved, but not which way' }],
    call: 'seal',
  },
  {
    value: 'pay',
    label: 'You collect',
    you: [{ text: `Paid ${money(paid)} USDC, ${share(paid, ASKED)} of your request` }, { text: `Exit cost ${money(ASKED - paid - left)}` }, { text: `Still invested ${money(left)}` }],
    contract: [{ text: 'Your payout', sealed: true }, { text: 'Your new position', sealed: true }],
    others: [{ text: 'That somebody collected for your wallet' }, { text: 'Payout', sealed: true }],
    call: 'settle',
  },
]
