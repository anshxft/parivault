/** What three wallets put in, against what they got back and still have. All amounts in millionths of a USDC. */
export type Books = {
  putIn: bigint
  received: bigint
  /** The part of it that came from the round with the run. Only there an exit cost was due. */
  receivedInShortage: bigint
  /** What the positions are worth now. Credits not added yet are missing from it. */
  stillInFund: bigint
  /** See `mostInterest`. */
  interestAtMost: bigint
}
export type Verdict = { difference: bigint; exitCostAtMost: bigint; balanced: boolean }

/** The exit cost is under 1/16 of what is asked for and paid, which makes it under 1/15 of what arrives. */
const EXIT_COST_PART = 15n
/** Each payout rounds down by two units at most. There are five of them, and three positions with credits. */
const ROUNDING = 20n

const YEAR_BPS = 10_000n * 365n * 86_400n
/** As if everything had earned the public yearly rate, in basis points, from the first deposit to the end of the last lock. */
export const mostInterest = (putIn: bigint, rate: number, seconds: bigint) => (putIn * BigInt(rate) * seconds * 17n) / (YEAR_BPS * 16n) + 1n // 1/16 more, for exit costs that were credited

/**
 * Nothing may be missing beyond the exit cost, which goes to those who stay, and nothing may be there beyond the interest.
 * It is a range, because the exit cost and the interest are encrypted and only their limits are public.
 */
export function reconcile({ putIn, received, receivedInShortage, stillInFund, interestAtMost }: Books): Verdict {
  const difference = received + stillInFund - putIn
  const exitCostAtMost = receivedInShortage / EXIT_COST_PART
  return { difference, exitCostAtMost, balanced: difference >= -(exitCostAtMost + ROUNDING) && difference <= interestAtMost + ROUNDING }
}

const MILLION = 1_000_000n
/** 5% a year, sped up a hundred times, as deployed. In basis points. */
const YIELD_BPS = 50_000n
const ROUND_SECONDS = 300n
/**
 * Interest is added until a wallet asks to leave, so an earlier one has earned a little less. All of them ask within one round,
 * because the fund refuses moves after it. That bounds the difference between two shares, in millionths. Two more for rounding.
 */
const SHARE_TOLERANCE = (YIELD_BPS * ROUND_SECONDS * MILLION) / YEAR_BPS + 1n + 2n

/** Whether everybody was paid the same part of what they held. Undefined unless every amount is known. */
export function sameShare(held: Partial<Record<string, bigint>> | undefined, payouts: Partial<Record<string, bigint>>): boolean | undefined {
  const people = [...new Set([...Object.keys(held ?? {}), ...Object.keys(payouts)])]
  const shares = people.map((who) => {
    const [had, paid] = [held?.[who], payouts[who]]
    return had && paid !== undefined ? (paid * MILLION) / had : undefined
  })
  if (shares.length === 0 || shares.includes(undefined)) return undefined
  const sorted = (shares as bigint[]).toSorted((a, b) => (a < b ? -1 : 1))
  return sorted.at(-1)! - sorted[0]! <= SHARE_TOLERANCE
}
