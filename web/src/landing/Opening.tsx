import { useRef } from 'react'
import { FLOW, gsap, MOVING, STAGE, useScrollScene, type Build } from '../motion/scroll'
import { Hero } from './Hero'
import { SameMove } from './SameMove'

/** The first two sections share one object: the coin leaves the mosaic and lands in the middle of the ring. */
export function Opening() {
  const root = useRef<HTMLDivElement>(null)
  useScrollScene(root, MOVING, openMosaic)
  useScrollScene(root, MOVING, carryCoin)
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
  const hidden = () => Math.max(0, parseFloat(getComputedStyle(frame!.parentElement!.lastElementChild!).width))
  const side = () => (frame!.offsetWidth - hidden()) / 2
  const scene = gsap.timeline({
    defaults: { ease: 'none', duration: 1 },
    scrollTrigger: { trigger: root, start: 'top top', endTrigger: frame, end: 'bottom 12%', scrub: true, invalidateOnRefresh: true },
  })
  scene
    .fromTo(frame!, { clipPath: () => `inset(0px ${side()}px)` }, { clipPath: 'inset(0px 0px)' }, 0)
    .to(find('[data-edge="left"]'), { x: () => -side() }, 0)
    .to(find('[data-edge="right"]'), { x: () => side() }, 0)
    .to(find('[data-corner]'), { autoAlpha: 0, duration: 0.25 }, 0)
  find('[data-row]').forEach((row, i) => scene.to(row, { x: () => (i % 2 ? -1.5 : 1.5) * tile() }, 0))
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
    if (window.matchMedia(STAGE).matches) return track!.getBoundingClientRect().top - top
    return middle(core!.getBoundingClientRect()).y - top - window.innerHeight * 0.6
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

const passingMoves: Build = (_, find) => {
  const words = find('[data-word]')
  gsap.fromTo(
    words,
    { opacity: DIM },
    { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: words[0]!.parentElement, start: 'top 80%', end: 'bottom 45%', scrub: true } },
  )
  const [ring] = find('[data-ring]')
  gsap
    .timeline({ scrollTrigger: { trigger: ring, start: 'top 55%', end: 'bottom 55%', scrub: true } })
    .to(find('[data-move]'), { rotationY: 180, duration: 0.35, stagger: 0.1 }, 0)
}
