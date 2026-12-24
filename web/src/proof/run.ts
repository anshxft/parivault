/** evidence/testnet-run.json, written by `keeper/src/shortage-report.ts`. Amounts are decimal text in millionths of a USDC. */
export type Who = 'manager' | 'second' | 'third'
export type PlayedRound = {
  name: 'normal' | 'shortage' | 'recovery'
  round: number
  walletsThatMoved: number
  closedAt: string
  /** Missing while Zama has not opened the answer. */
  fundHeldEnough?: boolean
  totals?: { requested: string; paid: string }
  held?: Partial<Record<Who, string>>
  payouts: Partial<Record<Who, string>>
}
export type TestnetRun = {
  rounds?: PlayedRound[]
  books?: { putIn: string; received: string; stillInFund: string; balanced: boolean }
  readBySomeoneElse?: { denied: boolean }
  transactions: { what: string; hash: string; block: number; gasUsed: number }[]
}
export type Share = { who: Who; wallet: string; held?: bigint; paid?: bigint; percent?: number }

export const WALLETS: Record<Who, string> = { manager: 'Wallet 1', second: 'Wallet 2', third: 'Wallet 3' }
const EVERYONE = Object.keys(WALLETS) as Who[]
/** Percentage points between two shares that still count as the same. The keeper's own check is stricter. */
const SAME = 0.05

const amount = (text: string | undefined) => (text !== undefined && /^\d+$/.test(text) ? BigInt(text) : undefined)

/** What each wallet held and got. Whatever could not be read is left out, never guessed. */
export function sharesOf({ held, payouts }: PlayedRound): Share[] {
  return EVERYONE.map((who) => {
    const had = amount(held?.[who])
    const paid = amount(payouts[who])
    const percent = had && paid !== undefined ? Number((paid * 1_000_000n) / had) / 10_000 : undefined
    return { who, wallet: WALLETS[who], held: had, paid, percent }
  })
}

/** Undefined unless every share is known. */
export function sameShare(shares: Share[]): boolean | undefined {
  const known = shares.flatMap(({ percent }) => (percent === undefined ? [] : [percent]))
  if (known.length < shares.length) return undefined
  return Math.max(...known) - Math.min(...known) <= SAME
}
