/**
 * One round of the fund in plain numbers. Same integer steps as Parivault.sol and EncryptedRatio.sol,
 * checked against the contract through contracts/test/vectors/rounds.json.
 */
export const BITS = 12n
export const ONE = 1n << BITS
const EXIT_COST_SHIFT = 5n
/** Below a third the cost climbs four times as fast. */
const DEEP_SHORTAGE = 1365n
export const CREDIT_SHIFT = 6n

export type Outcome = { paid: bigint; left: bigint; credit: bigint }

export const cappedRatio = (numerator: bigint, denominator: bigint) =>
  numerator >= denominator ? ONE : (numerator * ONE) / denominator
export const share = (amount: bigint, ratio: bigint) => (amount * ratio) >> BITS
const sum = (values: bigint[]) => values.reduce((total, value) => total + value, 0n)

/** What is kept from each payout to reward the people who stay. Both numbers are in 1/4096ths of the request. */
export function payRatio(fill: bigint): bigint {
  const shortage = fill < DEEP_SHORTAGE ? 2n * ONE - 4n * fill : ONE - fill
  return fill - ((fill * shortage) >> (BITS + EXIT_COST_SHIFT))
}

/** The part of a payout that is kept when `share` of all requests can be filled. Both from 0 to 1. */
export function keptFromPayout(share: number): number {
  const fill = BigInt(Math.round(share * Number(ONE)))
  return fill === 0n ? 0 : Number(fill - payRatio(fill)) / Number(fill)
}

/** Every request is filled at one ratio. `credit` reaches a holder at the next close, once payouts are collected. */
export function fairRound(cash: bigint, positions: bigint[], requests: bigint[]): Outcome[] {
  const requested = sum(requests)
  const fill = cappedRatio(cash, requested)
  const pay = payRatio(fill)
  const exitCost = share(requested, fill - pay)

  const settled = positions.map((position, i) => ({
    paid: share(requests[i]!, pay),
    left: position - requests[i]! + share(requests[i]!, ONE - fill),
  }))
  const rate = cappedRatio(exitCost << CREDIT_SHIFT, sum(settled.map((holder) => holder.left)))
  return settled.map((holder) => ({ ...holder, credit: (holder.left * rate) >> (BITS + CREDIT_SHIFT) }))
}

/** The usual fund: requests are public and paid in the order they arrive until the cash is gone. */
export function openQueueRound(cash: bigint, positions: bigint[], requests: bigint[]): Outcome[] {
  let remaining = cash
  return positions.map((position, i) => {
    const paid = requests[i]! < remaining ? requests[i]! : remaining
    remaining -= paid
    return { paid, left: position - paid, credit: 0n }
  })
}
