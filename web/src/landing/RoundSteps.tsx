import { useRef } from 'react'
import { gsap, STAGE, useScrollScene, type Build } from '../motion/scroll'
import { Written } from '../motion/Written'
import { Clip, type ClipName } from '../ui/Clip'
import { Swipe } from '../ui/Swipe'

const RADIUS = 1150
const STEP = 29 // degrees between two cards on the wheel
const STEPS: { title: string; clip: ClipName; points: string[] }[] = [
  {
    title: 'People move',
    clip: 'coins',
    points: ['Each move is encrypted in the browser.', 'A blank move gives the others company without moving money.'],
  },
  {
    title: 'The round closes',
    clip: 'dial',
    points: ['When the timer ends, anyone can close it.', 'The contract adds up the encrypted requests and sets one share.'],
  },
  {
    title: 'Everyone collects',
    clip: 'drawers',
    points: ['Each person is paid the same share in private USDC.', 'The unfilled part stays in your position. The exit cost comes out of your allocation.'],
  },
  {
    title: 'The totals open',
    clip: 'clock',
    points: ['After 30 minutes anyone can publish the round totals.', 'With fewer than three withdrawing wallets, the requested total and the net allocation read zero.'],
  },
]

/** One round in the order it happens. The four cards ride a wheel that stops at each of them. */
export function RoundSteps() {
  const root = useRef<HTMLElement>(null)
  useScrollScene(root, STAGE, turnWheel)
  return (
    <section ref={root} id="how" aria-labelledby="how-title" className="relative stage:h-[360svh]">
      <div className="overflow-x-clip px-5 pt-28 pb-24 sm:px-8 stage:sticky stage:top-0 stage:h-svh stage:overflow-clip stage:pt-[max(6rem,13svh)] stage:pb-0">
        <h2 id="how-title" className="title text-center">
          <Written>How a round works</Written>
        </h2>
        <Written as="p" className="mx-auto mt-4 max-w-[46ch] text-center text-lg text-ink/85">
          On testnet a round takes minutes. A fund with real assets would run one over days.
        </Written>
        <div data-wheel className="relative mt-12 stage:mt-[7svh]" style={{ transformOrigin: `50% ${RADIUS}px` }}>
          <Dial />
          <Swipe label="The four steps of a round" count={STEPS.length} className="gap-5 max-md:-mx-5 md:grid md:grid-cols-2 stage:block">
            {STEPS.map(({ title, clip, points }, i) => (
              <li
                key={title}
                className="stage:absolute stage:left-1/2 stage:w-[23rem] stage:rotate-(--turn) stage:-ml-[11.5rem]"
                style={{ '--turn': `${i * STEP}deg`, transformOrigin: `50% ${RADIUS}px` } as React.CSSProperties}
              >
                <article className="swipe-face max-md:p-4 max-md:shadow-none flex h-full flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-[0_24px_60px_-30px_rgb(16_37_47/0.35)]">
                  <div className="h-52 overflow-hidden max-md:rounded-2xl">
                    <Clip name={clip} />
                  </div>
                  <div className="p-6 max-md:px-2 max-md:pb-2">
                    <h3 className="display text-2xl">
                      <Written>{`${i + 1}. ${title}`}</Written>
                    </h3>
                    <ul className="mt-3 divide-y divide-ink/12">
                      {points.map((point) => (
                        <li key={point} className="py-2.5 leading-snug">
                          <Written>{point}</Written>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              </li>
            ))}
          </Swipe>
        </div>
      </div>
    </section>
  )
}

/** Tick marks along the rim, so you can see the wheel turn between two cards. */
function Dial() {
  const size = RADIUS * 2
  const rim = RADIUS - 150
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="absolute top-0 left-1/2 hidden max-w-none -translate-x-1/2 stage:block">
      <circle cx={RADIUS} cy={RADIUS} r={rim} fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="14" strokeDasharray="1.5 8" />
    </svg>
  )
}

const turnWheel: Build = (root, find) => {
  const wheel = gsap.timeline({
    defaults: { duration: 1, ease: 'power2.inOut' },
    scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: true },
  })
  wheel.fromTo(find('[data-wheel]'), { rotation: 0 }, { rotation: -STEP }, 0.4)
  STEPS.slice(2).forEach((_, i) => wheel.to(find('[data-wheel]'), { rotation: -STEP * (i + 2) }, `+=0.5`))
  wheel.to({}, { duration: 0.4 })
}
