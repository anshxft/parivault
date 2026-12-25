import { useEffect, useRef, useState, type RefObject } from 'react'
import { useReducedMotion } from '../lib/watch'
import { cn } from '../lib/utils'
import { gsap } from '../motion/scroll'
import { cutFor, LAST, openFilm, SHUT } from './film'

const MAX_DPR = 1.5
const OPEN = 1

/**
 * The vault door behind the story, played by the scroll: open for all to see, shut and locked, then unlocked
 * and open again. It runs on the same scroll range as the words, so the two stay together.
 */
export function VaultFilm({ track }: { track: RefObject<HTMLElement | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const still = useReducedMotion()
  const [ready, setReady] = useState(false)
  const [portrait, setPortrait] = useState(() => window.innerWidth < window.innerHeight)

  useEffect(() => {
    const query = window.matchMedia('(orientation: portrait)')
    const turn = () => setPortrait(query.matches)
    query.addEventListener('change', turn)
    return () => query.removeEventListener('change', turn)
  }, [])

  useEffect(() => {
    const [target, section] = [canvas.current, track.current]
    if (still || !target || !section) return
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio, MAX_DPR)
      const width = Math.round(target.clientWidth * dpr)
      const height = Math.round(target.clientHeight * dpr)
      if (target.width === width && target.height === height) return false
      target.width = width
      target.height = height
      return true
    }
    fit()
    const film = openFilm(target, cutFor(portrait), () => setReady(true))
    const head = { frame: OPEN }
    const show = () => film.show(head.frame)
    const story = gsap.timeline({
      defaults: { ease: 'none' },
      onUpdate: show,
      scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: true },
    })
    story
      .to(head, { frame: 14, duration: 0.3 }, 0)
      .to(head, { frame: SHUT, duration: 0.15, ease: 'power1.in' }, 0.3)
      .to(head, { frame: LAST, duration: 0.15, ease: 'power1.out' }, 0.45)
      .to(head, { frame: SHUT, duration: 0.12, ease: 'power1.in' }, 0.7)
      .to(head, { frame: OPEN, duration: 0.14, ease: 'power1.out' }, 0.82)
      .set({}, {}, 1)
    show()

    const near = new IntersectionObserver(([entry]) => film.setNear(entry!.isIntersecting), { rootMargin: '100% 0px' })
    near.observe(section)
    const size = new ResizeObserver(() => {
      if (fit()) film.redraw()
    })
    size.observe(target)
    return () => {
      near.disconnect()
      size.disconnect()
      story.scrollTrigger?.kill()
      story.kill()
      film.close()
    }
  }, [track, still, portrait])

  const cut = portrait ? 'tall' : 'wide'
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-night">
      <img src={`/vault/${cut}/${still ? '0097' : '0001'}.webp`} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      <canvas ref={canvas} className={cn('absolute inset-0 size-full motion-reduce:hidden', !ready && 'opacity-0')} />
      <div className="chapter-shade absolute inset-0" />
    </div>
  )
}
