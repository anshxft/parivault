import { formatUsdc } from '../fund/amount'
import { money } from '../lib/money'

/** An amount to the cent, with every digit below it when rounding left some out. */
export function Amount({ units }: { units: bigint }) {
  const exact = formatUsdc(units)
  const short = money(units)
  return (
    <>
      {short}
      {exact !== short && <span className="block font-sans text-[0.95rem] leading-snug font-normal tracking-normal opacity-80">exactly {exact}</span>}
    </>
  )
}
