/**
 * One round of the fund in plain numbers. Same integer steps as Parivault.sol and EncryptedRatio.sol,
 * checked against the contract through contracts/test/vectors/rounds.json.
 */
const BITS = 12n
const ONE = 1n << BITS
const EXIT_COST_SHIFT = 5n
const CREDIT_SHIFT = 6n

export type Outcome = { paid: bigint; left: bigint; credit: bigint }

const cappedRatio = (numerator: bigint, denominator: bigint) =>
  numerator >= denominator ? ONE : (numerator * ONE) / denominator
const share = (amount: bigint, ratio: bigint) => (amount * ratio) >> BITS
const sum = (values: bigint[]) => values.reduce((total, value) => total + value, 0n)

/** Every request is filled at one ratio. `credit` reaches a holder at the next close, once payouts are collected. */
export function fairRound(cash: bigint, positions: bigint[], requests: bigint[]): Outcome[] {
  const requested = sum(requests)
  const fill = cappedRatio(cash, requested)
  const pay = fill - ((fill * (ONE - fill)) >> (BITS + EXIT_COST_SHIFT))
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
