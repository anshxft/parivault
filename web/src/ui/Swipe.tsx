import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../lib/utils'
import { useReducedMotion } from '../lib/watch'

const PHONE = '(max-width: 767.98px)' // the same width as .swipe in index.css

type Props = { label: string; count: number; className?: string; children: ReactNode }

/** Cards that a phone shows one at a time, to swipe sideways. A wider screen lays the same list out by `className`. */
export function Swipe({ label, count, className, children }: Props) {
  const list = useRef<HTMLUListElement>(null)
  const still = useReducedMotion()
  const [at, setAt] = useState(0)
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE).matches)
  useEffect(() => {
    const query = window.matchMedia(PHONE)
    const update = () => setPhone(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    const track = list.current
    if (!track || !phone) return
    // The card that crosses the middle of the row is the one in front.
    const middle = new IntersectionObserver(
      (entries) => entries.forEach(({ isIntersecting, target }) => isIntersecting && setAt([...track.children].indexOf(target))),
      { root: track, rootMargin: '0px -49.5% 0px -49.5%' },
    )
    for (const card of track.children) middle.observe(card)
    return () => middle.disconnect()
  }, [phone])
  useEffect(() => {
    ;[...(list.current?.children ?? [])].forEach((card, i) => card.setAttribute('data-front', String(i === at)))
  }, [at])

  const show = (i: number) => {
    const track = list.current!
    const card = track.children[i] as HTMLElement
    track.scrollTo({ left: card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' })
  }
  return (
    <>
      <ul ref={list} role="list" aria-label={label} tabIndex={phone ? 0 : undefined} className={cn('swipe', className)}>
        {children}
      </ul>
      <div role="group" aria-label={`Choose a card: ${label}`} className="flex justify-center md:hidden">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" aria-label={`Card ${i + 1} of ${count}`} aria-current={i === at ? 'true' : undefined} onClick={() => show(i)} className="swipe-dot grid size-11 cursor-pointer place-items-center">
            <span aria-hidden="true" />
          </button>
        ))}
      </div>
    </>
  )
}
