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
      { rootMargin: '0px 0px -12% 0px' },
    )
    observer.observe(target.current)
    return () => observer.disconnect()
  }, [target])
  return seen
}

const IDLE_LIMIT_MS = 1_500
const SHOW_MS = 500 // a slow phone needs this long to bring a drawn page to its screen
const SAFARI_WAIT_MS = 400 // it has no requestIdleCallback

/**
 * False until the page is drawn, everything it asked for has arrived and the browser has a moment to spare. For what is
 * heavy and may come last, so that it cannot hold up the words, nor somebody who already wants to press something.
 */
export function useSettled(): boolean {
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    let cancel = () => {}
    const whenIdle = () => {
      const done = () => setSettled(true)
      if ('requestIdleCallback' in window) {
        const id = window.requestIdleCallback(done, { timeout: IDLE_LIMIT_MS })
        cancel = () => window.cancelIdleCallback(id)
      } else {
        const id = setTimeout(done, SAFARI_WAIT_MS)
        cancel = () => clearTimeout(id)
      }
    }
    const afterPaint = () => {
      const frame = requestAnimationFrame(() => {
        const id = setTimeout(whenIdle, SHOW_MS) // a frame callback runs just before drawing, a timer after it
        cancel = () => clearTimeout(id)
      })
      cancel = () => cancelAnimationFrame(frame)
    }
    if (document.readyState === 'complete') afterPaint()
    else window.addEventListener('load', afterPaint, { once: true })
    return () => {
      window.removeEventListener('load', afterPaint)
      cancel()
    }
  }, [])
  return settled
}
