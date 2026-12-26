import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { TOUCH, useReducedMotion, useSeen } from '../lib/watch'

const LETTER_MS = 26 // from one letter to the next. Keep in step with .letter in index.css
const DRY_MS = 900

/** A heading that is written letter by letter when it comes into view. Afterwards it is plain text again. */
export function Written({ children: text }: { children: string }) {
  const box = useRef<HTMLSpanElement>(null)
  const still = useReducedMotion()
  const seen = useSeen(box)
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!seen) return
    const timer = window.setTimeout(() => setDone(true), text.length * LETTER_MS + DRY_MS)
    return () => window.clearTimeout(timer)
  }, [seen, text])

  if (still || done) return <span ref={box}>{text}</span>
  if (TOUCH) {
    return (
      <span ref={box} className={seen ? 'rise' : 'inline-block opacity-0'}>
        {text}
      </span>
    )
  }
  const words = text.split(' ')
  const startOf = (word: number) => words.slice(0, word).join(' ').length
  return (
    <span ref={box}>
      {words.map((word, w) => (
        <span key={w}>
          <span className="whitespace-nowrap">
            {[...word].map((letter, i) => (
              <span key={i} className={seen ? 'letter' : 'text-transparent'} style={{ '--i': startOf(w) + i } as CSSProperties}>
                {letter}
              </span>
            ))}
          </span>
          {w < words.length - 1 && ' '}
        </span>
      ))}
    </span>
  )
}
