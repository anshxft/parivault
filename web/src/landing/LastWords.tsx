import { useRef } from 'react'
import { gsap, MOVING, useScrollScene, type Build } from '../motion/scroll'

const WORDS = ['Take', 'the', 'last', 'place.', 'It', 'pays', 'the', 'same.']
const OFFSET = [0.4, -1, 0.7, -0.5, 1, -0.8, 0.5, -0.3] // how far each word starts from the line, in its own heights

/** The words arrive at different heights and come to rest on one line. */
export function LastWords() {
  const root = useRef<HTMLHeadingElement>(null)
  useScrollScene(root, MOVING, settle)
  return (
    <h2 ref={root} className="mx-auto flex max-w-[90rem] flex-wrap justify-center gap-x-[0.26em] px-5 pt-28 pb-24 text-paper text-[clamp(2.6rem,5.1vw,6rem)] leading-[1.02] md:pt-40 md:pb-36">
      {WORDS.map((word, i) => (
        <span key={i} data-word>
          {word}
        </span>
      ))}
    </h2>
  )
}

const settle: Build = (root, find) => {
  gsap.fromTo(
    find('[data-word]'),
    { yPercent: (i: number) => OFFSET[i]! * 100 },
    { yPercent: 0, ease: 'power1.out', scrollTrigger: { trigger: root, start: 'top bottom', end: 'center 45%', scrub: true } },
  )
}
