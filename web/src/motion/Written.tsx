import { useLayoutEffect, useRef, useState, type HTMLAttributes, type Ref } from 'react'
import { useReducedMotion, useSeen } from '../lib/watch'

const LETTER_MS = 20 // a short line, letter by letter
const LONGEST_MS = 1_900 // a paragraph is written faster, so that nobody waits for its end

/**
 * The browser colours stretches of text without a change to the page (CSS Custom Highlight). Older browsers have no such pen,
 * and there the words rise into place instead. The colours are in index.css.
 */
const CAN_WRITE = 'highlights' in CSS
const [pen, blank] = CAN_WRITE ? [new Highlight(), new Highlight()] : []
if (pen && blank) {
  CSS.highlights.set('pen', pen)
  CSS.highlights.set('blank', blank)
}

type Phase = 'writing' | 'drying' | 'rising' | 'done'
type Props = HTMLAttributes<HTMLElement> & { as?: 'span' | 'p' | 'h3' | 'dt' | 'dd' }

/** Text that is written in bronze when it comes into view, and then dries. The words are there for a screen reader all along. */
export function Written({ as: Tag = 'span', className, children, ...rest }: Props) {
  const box = useRef<HTMLElement>(null)
  const still = useReducedMotion()
  const seen = useSeen(box)
  const [phase, setPhase] = useState<Phase>(CAN_WRITE ? 'writing' : 'rising')
  const now = still || phase === 'done' ? undefined : seen ? phase : 'waiting'
  useLayoutEffect(() => {
    if (now === 'writing') return write(box.current!, () => setPhase('drying'))
  }, [now])

  return (
    <Tag
      {...rest}
      ref={box as Ref<never>}
      data-ink={now}
      onAnimationEnd={(event) => event.target === event.currentTarget && setPhase('done')}
      className={className}
    >
      {children}
    </Tag>
  )
}

/** Moves the pen through the text of `box`. Returns how to put it down at once. */
function write(box: HTMLElement, onEnd: () => void): () => void {
  const letters = box.textContent.length
  const lasts = Math.min(letters * LETTER_MS, LONGEST_MS)
  let started: number | undefined
  let frame = 0
  let drawn: [Range, Range] | undefined
  const lift = () => {
    if (!drawn) return
    pen!.delete(drawn[0])
    blank!.delete(drawn[1])
  }
  const step = (now: number) => {
    started ??= now
    // The first frame can carry a time from just before the start.
    const share = Math.max(0, Math.min(1, (now - started) / lasts))
    if (share === 1) return onEnd()
    const [before, after] = split(box, Math.floor(share * letters))
    lift()
    drawn = [before, after]
    pen!.add(before)
    blank!.add(after)
    frame = requestAnimationFrame(step)
  }
  step(performance.now()) // before the first paint, or the whole text would flash up
  return () => {
    cancelAnimationFrame(frame)
    lift()
  }
}

/** What is written so far, and what is not. The text is read again each time, since React may have changed it. */
function split(box: HTMLElement, at: number): [Range, Range] {
  const before = document.createRange()
  const after = document.createRange()
  before.selectNodeContents(box)
  after.selectNodeContents(box)
  const texts = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
  let left = at
  for (let node = texts.nextNode() as Text | null; node; node = texts.nextNode() as Text | null) {
    if (left <= node.length) {
      before.setEnd(node, left)
      after.setStart(node, left)
      break
    }
    left -= node.length
  }
  return [before, after]
}
