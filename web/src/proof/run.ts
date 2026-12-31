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
  /** The keeper's verdict, which `evidence/validate.mjs` works out again. Missing unless every amount was read. */
  sameShare?: boolean
  payouts: Partial<Record<Who, string>>
}
export type TestnetRun = {
  chainId: number
  fund: string
  rounds?: PlayedRound[]
  books?: { putIn: string; received: string; stillInFund: string; balanced: boolean; interestAtMost: string }
  readBySomeoneElse?: { denied: boolean }
  transactions: { step: string; what: string; hash: string; block: number; gasUsed: number; succeeded: boolean }[]
}
/** What was asked for beyond what the wallets put in: the simulated interest they had earned by then, which `held` leaves out. */
export function interestIn({ held, totals }: PlayedRound): bigint {
  const all = Object.values(held ?? {}).map(amount)
  if (!totals || all.length === 0 || all.includes(undefined)) return 0n
  return BigInt(totals.requested) - all.reduce<bigint>((sum, one) => sum + one!, 0n)
}
export type Share = { who: Who; wallet: string; held?: bigint; paid?: bigint; percent?: number }

export const WALLETS: Record<Who, string> = { manager: 'Wallet 1', second: 'Wallet 2', third: 'Wallet 3' }
const EVERYONE = Object.keys(WALLETS) as Who[]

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
