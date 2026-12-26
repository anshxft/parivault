import { useRef } from 'react'
import { TOUCH } from '../lib/watch'
import { FLOW, gsap, STAGE, useScrollScene, type Build } from '../motion/scroll'
import { Hero } from './Hero'
import { SameMove } from './SameMove'

/** The first two sections share one object: the coin leaves the mosaic and lands in the middle of the ring. */
export function Opening() {
  const root = useRef<HTMLDivElement>(null)
  useScrollScene(root, STAGE, openMosaic)
  useScrollScene(root, STAGE, carryCoin)
  useScrollScene(root, FLOW, driftRows)
  useScrollScene(root, STAGE, pinnedMoves)
  useScrollScene(root, FLOW, passingMoves)
  return (
    <div ref={root} className="to-sky">
      <Hero />
      <SameMove />
    </div>
  )
}

/** The mosaic opens to the full width and its rows drift apart. */
const openMosaic: Build = (root, find) => {
  const [frame] = find('[data-window]')
  const tile = () => find('[data-slot]')[0]!.offsetWidth
  const shown = () => tile() * Number(getComputedStyle(frame!).getPropertyValue('--shown'))
  const side = () => Math.max(0, (frame!.offsetWidth - shown()) / 2)
  const scene = gsap.timeline({
    defaults: { ease: 'none', duration: 1 },
    scrollTrigger: { trigger: root, start: 'top top', endTrigger: frame, end: 'bottom 12%', scrub: true, invalidateOnRefresh: true },
  })
  scene.fromTo(frame!, { clipPath: () => `inset(0px ${side()}px)` }, { clipPath: 'inset(0px 0px)' }, 0)
  find('[data-row]').forEach((row, i) => scene.to(row, { x: () => (i % 2 ? -1.5 : 1.5) * tile() }, 0))
}

/** Without the pinned scenes the rows only slide apart a little. On a phone they lie still: the scroll is worth more there. */
const driftRows: Build = (root, find) => {
  if (TOUCH) return
  const [frame] = find('[data-window]')
  const scene = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: root, start: 'top top', endTrigger: frame, end: 'bottom top', scrub: true } })
  find('[data-row]').forEach((row, i) => scene.to(row, { xPercent: i % 2 ? -5 : 5 }, 0))
}

const carryCoin: Build = (root, find) => {
  const [track] = find('[data-track]')
  const [stage] = find('[data-stage]')
  const [core] = find('[data-core]')
  const [slot] = find('[data-slot]')
  const [disc] = find('[data-disc]')
  const middle = (box: DOMRect) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 })
  /** From the ring back up to the mosaic, measured as if the stage had not been pinned. */
  const gap = () => {
    const pinned = stage!.getBoundingClientRect().top - track!.getBoundingClientRect().top
    const from = middle(slot!.getBoundingClientRect())
    const to = middle(core!.getBoundingClientRect())
    const drift = Number(gsap.getProperty(slot!.parentElement, 'x'))
    return { x: from.x - drift - to.x, y: from.y - (to.y - pinned) }
  }
  /** How far the page scrolls before the coin is home. */
  const landing = () => {
    const top = root.getBoundingClientRect().top
    return track!.getBoundingClientRect().top - top
  }
  gsap.set(find('[data-slot-disc]'), { autoAlpha: 0 })
  gsap.fromTo(
    disc!,
    { x: () => gap().x, y: () => gap().y, scale: () => slot!.offsetWidth / core!.offsetWidth, rotation: -120 },
    {
      x: 0,
      y: 0,
      scale: 1,
      rotation: 0,
      ease: 'none',
      scrollTrigger: {
        trigger: root,
        start: 'top top',
        end: () => `+=${landing()}`,
        scrub: true,
        invalidateOnRefresh: true,
      },
    },
  )
}

const DIM = 0.16

const pinnedMoves: Build = (_, find) => {
  gsap
    .timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: find('[data-track]')[0], start: 'top 25%', end: 'bottom bottom', scrub: true } })
    .fromTo(find('[data-word]'), { opacity: DIM }, { opacity: 1, duration: 0.2, stagger: { amount: 1 } }, 0)
    .fromTo(find('[data-ring]'), { rotation: -50 }, { rotation: 40, duration: 2.6 }, 0)
    .to(find('[data-move]'), { rotationY: 180, duration: 0.35, ease: 'power2.inOut', stagger: 0.12 }, 1.1)
}

/** The coins turn over once, on their own time, when the ring is in view. */
const passingMoves: Build = (_, find) => {
  const [ring] = find('[data-ring]')
  gsap
    .timeline({ scrollTrigger: { trigger: ring, start: 'top 45%', once: true } })
    .to(find('[data-move]'), { rotationY: 180, duration: 0.7, ease: 'power2.inOut', stagger: 0.09 }, 0)
}
