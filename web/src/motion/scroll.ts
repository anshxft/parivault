import { useEffect, useLayoutEffect, type RefObject } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { TOUCH } from '../lib/watch'
import 'lenis/dist/lenis.css'

gsap.registerPlugin(ScrollTrigger)

/** Any screen, as long as the person has not asked for less motion. */
export const MOVING = '(prefers-reduced-motion: no-preference)'
/** Wide enough for the pinned scenes. The `stage:` variant in index.css uses the same query. */
export const STAGE = '(min-width: 1024px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)'
/** Every other screen that may move: the same scenes, played as the page scrolls past instead of pinned. */
export const FLOW =
  '(max-width: 1023.98px) and (prefers-reduced-motion: no-preference), (max-height: 619.98px) and (prefers-reduced-motion: no-preference)'

/** How the film and its words follow the scroll. A finger moves in steps, so on a phone they glide between them. */
export const GLIDE = TOUCH ? 0.35 : true

export type Build = (root: HTMLElement, find: (selector: string) => HTMLElement[]) => void | (() => void)

/** Runs `build` while `query` matches, and removes every trigger and inline style when it stops or the page changes. */
export function useScrollScene(root: RefObject<HTMLElement | null>, query: string, build: Build) {
  useLayoutEffect(() => {
    const element = root.current
    if (!element) return
    const media = gsap.matchMedia()
    media.add(query, () => build(element, gsap.utils.selector(element)))
    return () => media.revert()
  }, [root, query, build])
}

const REFRESH_WAIT = 150

/**
 * One clock for the smooth scroll and every scrubbed scene, so they never disagree about where the page is. Phones keep their
 * own scroll: it is smoother than anything a script can do.
 */
export function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled || TOUCH) return
    const lenis = new Lenis({ lerp: 0.11, anchors: true })
    const tick = (seconds: number) => lenis.raf(seconds * 1000)
    lenis.on('scroll', ScrollTrigger.update)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    return () => {
      gsap.ticker.remove(tick)
      lenis.destroy()
    }
  }, [enabled])

  useEffect(() => {
    // An answer that opens, or a font that arrives, moves everything below it.
    let wait = 0
    const observer = new ResizeObserver(() => {
      window.clearTimeout(wait)
      wait = window.setTimeout(() => ScrollTrigger.refresh(), REFRESH_WAIT)
    })
    observer.observe(document.body)
    return () => {
      window.clearTimeout(wait)
      observer.disconnect()
    }
  }, [])
}

export { gsap }
