import { useEffect, useRef, useState, type RefObject } from 'react'
import { useReducedMotion } from '../lib/watch'
import { cn } from '../lib/utils'
import { GLIDE, gsap } from '../motion/scroll'
import { vaultFile } from './file'
import { LAST, openFilm, SHUT } from './film'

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
    const film = openFilm(target, portrait ? 'tall' : 'wide', () => setReady(true))
    const head = { frame: OPEN }
    const show = () => film.show(head.frame)
    const story = gsap.timeline({
      defaults: { ease: 'none' },
      onUpdate: show,
      scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: GLIDE },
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
    return () => {
      near.disconnect()
      story.scrollTrigger?.kill()
      story.kill()
      film.close()
    }
  }, [track, still, portrait])

  const cut = portrait ? 'tall' : 'wide'
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-sky">
      <img src={vaultFile(`${cut}/${still ? '0097' : '0001'}.webp`)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      <canvas ref={canvas} className={cn('absolute inset-0 size-full object-cover motion-reduce:hidden', !ready && 'opacity-0')} />
      <div className="chapter-shade absolute inset-0 motion-reduce:hidden" />
    </div>
  )
}
