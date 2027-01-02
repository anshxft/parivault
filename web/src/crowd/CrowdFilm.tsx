import { useEffect, useRef, useState, type RefObject } from 'react'
import { useCalm } from '../lib/calm'
import { TOUCH, useReducedMotion } from '../lib/watch'
import { GLIDE, gsap } from '../motion/scroll'
import { vaultFile } from '../vault/file'
import type { Crowd } from './scene'

/**
 * The picture behind the story, played by the scroll: a crowd of requests that anyone can read, then sealed until they all look
 * alike, and in the end each is paid the same part. It runs on the same scroll range as the words, so the two stay together.
 * Someone who asked for less motion, or whose browser cannot draw it, sees the last picture.
 */
export function CrowdFilm({ track }: { track: RefObject<HTMLElement | null> }) {
  const host = useRef<HTMLDivElement>(null)
  const shade = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const calm = useCalm()
  const calmNow = useRef(calm)
  const [failed, setFailed] = useState(false)
  const [portrait, setPortrait] = useState(() => window.innerWidth < window.innerHeight)
  const still = reduced || failed

  useEffect(() => {
    calmNow.current = calm
  }, [calm])

  useEffect(() => {
    const query = window.matchMedia('(orientation: portrait)')
    const turn = () => setPortrait(query.matches)
    query.addEventListener('change', turn)
    return () => query.removeEventListener('change', turn)
  }, [])

  useEffect(() => {
    const [place, section] = [host.current, track.current]
    if (still || !place || !section) return
    let [crowd, gone, visible, waves]: [Crowd | undefined, boolean, boolean, number] = [undefined, false, false, 0]
    const fail = () => !gone && setFailed(true)

    const head = { progress: 0 }
    const story = gsap.to(head, { progress: 1, ease: 'none', scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: GLIDE } })
    let [live, drawn] = [false, -1]
    const frame = (seconds: number, ms: number) => {
      if (!visible || !live || !crowd) return
      if (!calmNow.current) waves += Math.min(ms, 50) / 1000
      else if (drawn === head.progress) return // nothing moves by itself any more, so the last picture still holds
      drawn = head.progress
      const night = crowd.draw(head.progress, seconds, waves)
      if (shade.current) shade.current.style.opacity = String(1 - night)
    }

    const load = async () => {
      try {
        const { openCrowd } = await import('./scene')
        if (gone) return
        crowd = openCrowd(place, fail)
        await crowd.ready
        if (gone) return
        live = true
        section.dataset.crowd = 'live' // the words over the dark part turn light: see index.css
      } catch {
        fail() // no WebGL, or the file did not arrive. The picture takes its place.
      }
    }
    const near = new IntersectionObserver(([entry]) => {
      if (!entry!.isIntersecting) return
      near.disconnect()
      void load()
    }, { rootMargin: '150% 0px' })
    near.observe(section)
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry!.isIntersecting
    })
    seen.observe(section)
    const size = new ResizeObserver(() => {
      crowd?.resize()
      drawn = -1
    })
    size.observe(place)
    const move = (event: PointerEvent) => crowd?.point({ x: (event.clientX / window.innerWidth) * 2 - 1, y: 1 - (event.clientY / window.innerHeight) * 2 })
    if (!TOUCH) window.addEventListener('pointermove', move, { passive: true })
    gsap.ticker.add(frame)
    return () => {
      gone = true
      gsap.ticker.remove(frame)
      window.removeEventListener('pointermove', move)
      near.disconnect()
      seen.disconnect()
      size.disconnect()
      story.scrollTrigger?.kill()
      story.kill()
      crowd?.close()
      delete section.dataset.crowd
    }
  }, [track, still, portrait])

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-sky">
      {still && <img src={vaultFile(portrait ? 'crowd-tall.webp' : 'crowd-wide.webp')} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />}
      <div ref={host} className="crowd absolute inset-0" />
      <div ref={shade} className="chapter-shade absolute inset-0 motion-reduce:hidden" />
    </div>
  )
}
