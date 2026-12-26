import { useEffect, useState, type RefObject } from 'react'

/** A phone or tablet. It scrolls by itself, off the main thread, and nothing here may get in its way. */
export const TOUCH = window.matchMedia('(pointer: coarse)').matches

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return reduced
}

export function useOnScreen(target: RefObject<HTMLElement | null>): boolean {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    if (!target.current) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry!.isIntersecting))
    observer.observe(target.current)
    return () => observer.disconnect()
  }, [target])
  return visible
}

/** False until the target has come into view once, a little above the bottom of the window. */
export function useSeen(target: RefObject<HTMLElement | null>): boolean {
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (!target.current) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return
        setSeen(true)
        observer.disconnect()
      },
      // In a row of cards on a phone, the edge of the next card is not in view yet.
      { rootMargin: window.innerWidth < 768 && target.current.closest('.swipe') ? '0px -16% -12% -16%' : '0px 0px -12% 0px' },
    )
    observer.observe(target.current)
    return () => observer.disconnect()
  }, [target])
  return seen
}

const SHOW_MS = 500 // a slow phone needs this long to bring a drawn page to its screen
const IDLE_LIMIT_MS = 1_500
const SAFARI_WAIT_MS = 400 // it has no requestIdleCallback
const LONGEST_WAIT_MS = 4_000 // a picture that never arrives must not hold up the page for good

/**
 * False until everything the page asked for has arrived, the words have had time to show and the browser has a moment to spare.
 * For what is heavy and may come last, so that it cannot hold up the words, nor somebody who already wants to press something.
 * Only timers: a tab in the background draws nothing, and has to be ready when somebody turns to it.
 */
export function useSettled(): boolean {
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    const done = () => setSettled(true)
    const latest = setTimeout(done, LONGEST_WAIT_MS)
    let shown = 0
    let idle = 0
    const canIdle = 'requestIdleCallback' in window
    const whenIdle = () => {
      idle = canIdle ? window.requestIdleCallback(done, { timeout: IDLE_LIMIT_MS }) : window.setTimeout(done, SAFARI_WAIT_MS)
    }
    const whenLoaded = () => {
      shown = window.setTimeout(whenIdle, SHOW_MS)
    }
    if (document.readyState === 'complete') whenLoaded()
    else window.addEventListener('load', whenLoaded, { once: true })
    return () => {
      window.removeEventListener('load', whenLoaded)
      clearTimeout(latest)
      clearTimeout(shown)
      if (canIdle) window.cancelIdleCallback(idle)
      else clearTimeout(idle)
    }
  }, [])
  return settled
}
