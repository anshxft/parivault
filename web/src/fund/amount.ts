import { formatUnits, parseUnits } from 'viem'
import { USDC_DECIMALS } from '../usdc.ts'

/** The contract moves nothing for a deposit above this, so the form refuses it first. */
const MAX_UNITS = 1n << 50n

export function formatUsdc(units: bigint): string {
  const [whole, fraction = ''] = formatUnits(units, USDC_DECIMALS).split('.')
  const decimals = fraction.padEnd(2, '0')
  return `${BigInt(whole).toLocaleString('en-US')}.${decimals}`
}

export type ParsedAmount = { ok: true; units: bigint } | { ok: false; reason: string }

export function parseUsdc(input: string): ParsedAmount {
  const text = input.trim()
  if (text === '') return { ok: false, reason: 'Enter an amount.' }
  if (!/^(?:\d+|[1-9]\d{0,2}(?:,\d{3})+)(?:\.\d{1,6})?$/.test(text)) {
    return { ok: false, reason: 'Use a decimal point and up to 6 decimal places. Use commas only for thousands, like 1,250.50.' }
  }
  const units = parseUnits(text.replaceAll(',', ''), USDC_DECIMALS)
  if (units === 0n) return { ok: false, reason: 'Enter more than zero, or send a blank move.' }
  if (units >= MAX_UNITS) return { ok: false, reason: 'That is above what the fund can hold.' }
  return { ok: true, units }
}
