import { useRef, type CSSProperties } from 'react'
import { useReducedMotion, useSeen } from '../lib/watch'

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
const WAIT_MS = 90

/** A number whose digits roll up to their place when it comes into view. */
export function Rolling({ children: text }: { children: string }) {
  const box = useRef<HTMLSpanElement>(null)
  const still = useReducedMotion()
  const seen = useSeen(box)
  if (still) return <>{text}</>
  return (
    <span ref={box}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" data-seen={seen} className="rolling inline-flex h-[1em] overflow-hidden leading-none">
        {[...text].map((sign, i) =>
          /\d/.test(sign) ? (
            <span key={i} className="roll flex flex-col" style={{ '--wait': `${i * WAIT_MS}ms`, transform: `translateY(${seen ? -Number(sign) : 0}em)` } as CSSProperties}>
              {DIGITS.map((digit) => (
                <span key={digit} className="block h-[1em]">{digit}</span>
              ))}
            </span>
          ) : (
            <span key={i}>{sign}</span>
          ),
        )}
      </span>
    </span>
  )
}
