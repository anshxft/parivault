/**
 * How amounts and shares are written on every page. Everything comes in as whole millionths of a USDC and is rounded with
 * whole numbers, so nothing here can bring in a floating point error. The figure with every digit is `formatUsdc` in
 * fund/amount.ts, and each page that rounds also offers it.
 */
const CENT = 10_000n
const group = (whole: bigint) => whole.toLocaleString('en-US')

/** Divides and rounds to the nearest whole number, halves up. */
const nearest = (amount: bigint, unit: bigint) => (amount + unit / 2n) / unit

/** Two decimals, to the nearest cent. Something that is not nothing never reads as nothing. */
export function money(units: bigint): string {
  if (units > 0n && units < CENT) return 'less than 0.01'
  const cents = nearest(units, CENT)
  return `${group(cents / 100n)}.${String(cents % 100n).padStart(2, '0')}`
}

/** For amounts somebody chose in whole USDC, such as 1,000. Anything finer falls back to two decimals. */
export const round = (units: bigint) => (units % (100n * CENT) === 0n ? group(units / (100n * CENT)) : money(units))

/** The simulations count millionths in ordinary numbers. They stay exact below nine billion USDC. */
export const micro = (units: number) => BigInt(Math.round(units))

/** A part of a whole, to the nearest hundredth of a percent. Only all of it reads 100%, and only nothing reads 0%. */
export function share(part: bigint, whole: bigint): string {
  if (whole <= 0n || part <= 0n) return '0%'
  if (part === whole) return '100%'
  const basis = nearest(part * 10_000n, whole)
  if (basis === 0n) return 'less than 0.01%'
  if (part < whole && basis >= 10_000n) return 'more than 99.99%'
  return `${group(basis / 100n)}.${String(basis % 100n).padStart(2, '0')}%`
}

/** The contract's own ratios are in 4,096ths. The simulations keep them as a number from 0 to 1. */
export const ratio = (value: number) => share(BigInt(Math.round(value * 4096)), 4096n)

/** Any other part of one, such as an average the simulation worked out. */
export const fraction = (value: number) => share(micro(value * 1e9), 1_000_000_000n)
