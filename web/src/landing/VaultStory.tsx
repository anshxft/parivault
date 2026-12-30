import { useRef, type ReactNode } from 'react'
import { cn } from '../lib/utils'
import { TOUCH } from '../lib/watch'
import { gsap, MOVING, useScrollScene, type Build } from '../motion/scroll'
import { VaultFilm } from '../vault/VaultFilm'

const SVB = 'https://www.federalreserve.gov/publications/2023-April-SVB-Executive-Summary.htm'
const SECRETS = [
  'Who is withdrawing',
  'How much they asked for',
  'What they were paid',
  'Who got nothing',
  'What they still hold',
  'What they put in',
]

/** The chapter behind the scroll: a vault anyone can look into, then locked, then opened to everyone alike. */
export function VaultStory() {
  const track = useRef<HTMLElement>(null)
  useScrollScene(track, MOVING, TOUCH ? tellInSteps : tellStory)
  return (
    <section ref={track} aria-label="How encrypted requests change a run" className="on-dark daylight relative text-paper motion-safe:h-[500svh]">
      <div data-frame className="overflow-clip bg-night motion-safe:sticky motion-safe:top-0 motion-safe:h-svh">
        {/* Without motion the still stands above the words, so none of them lie on the dark door. */}
        <div className="relative h-[62svh] motion-safe:absolute motion-safe:inset-x-0 motion-safe:top-0 motion-safe:h-svh">
          <VaultFilm track={track} />
        </div>
        <Lines />
        <Beat
          name="watch"
          first="On an open chain,"
          second="your exit is a signal"
          foot={
            <>
              In March 2023, depositors pulled{' '}
              <a href={SVB} className="underline underline-offset-4">
                more than $40 billion from Silicon Valley Bank in a day
              </a>
              .
            </>
          }
        />
        <ul data-pills className="relative mx-auto flex max-w-xl flex-wrap justify-center gap-2 px-5 pb-20 motion-safe:absolute motion-safe:inset-x-0 motion-safe:top-1/2 motion-safe:-translate-y-1/2 motion-safe:pb-0">
          {SECRETS.map((secret) => (
            <li key={secret} data-pill className="relative overflow-hidden rounded-full bg-paper px-4 py-2 font-medium text-ink sm:px-5 sm:text-lg">
              {secret}
              <span data-cover aria-hidden="true" className="absolute inset-0 origin-left bg-cobalt motion-safe:scale-x-0 motion-reduce:hidden" />
            </li>
          ))}
        </ul>
        <Beat
          name="hide"
          first="Encrypt the amounts,"
          second="keep demand private"
          foot="Wallet addresses and timing stay public. The transaction does not label a move as a deposit or a withdrawal."
        />
        <Beat
          name="share"
          first="If cash runs short,"
          second="everyone gets the same share"
          foot="The contract calculates one percentage on encrypted requests. It deducts the exit cost from each allocation. Unfilled amounts stay invested."
        />
      </div>
    </section>
  )
}

function Beat({ name, first, second, foot }: { name: string; first: string; second: string; foot: ReactNode }) {
  const half = 'display block text-[clamp(1.9rem,3.5vw,4.25rem)] leading-[1.08]'
  return (
    <div data-beat={name} className="relative flex min-h-[70svh] flex-col justify-between gap-8 px-6 pt-28 pb-8 sm:px-14 motion-safe:absolute motion-safe:inset-0 md:pt-32 md:pb-12">
      <h2 className="contents">
        <span data-first className={cn(half, 'max-w-[11ch]')}>
          {first}{' '}
        </span>
        <span data-second className={cn(half, 'mt-auto max-w-[12ch] self-end text-right')}>
          {second}
        </span>
      </h2>
      <p data-foot className="max-w-[46ch] leading-relaxed text-paper/90 md:absolute md:bottom-12 md:left-14 md:max-w-[25ch] motion-reduce:md:static">
        {foot}
      </p>
    </div>
  )
}

function Lines() {
  const dot = 'absolute size-[7px] -translate-1/2 bg-paper'
  return (
    <div data-lines aria-hidden="true" className="pointer-events-none absolute inset-0 motion-reduce:hidden">
      {['left-[3%]', 'left-[97%]'].map((x) => (
        <span key={x} className={cn('absolute inset-y-0 w-px bg-paper/25', x)}>
          <i className={cn(dot, 'top-[12%]')} />
          <i className={cn(dot, 'top-[96%]')} />
        </span>
      ))}
      {['top-[12%]', 'top-[96%]'].map((y) => (
        <span key={y} className={cn('absolute inset-x-0 h-px bg-paper/25', y)} />
      ))}
    </div>
  )
}

/** Where on the way each step begins. The last one that has begun is on the frame as `data-step`, and index.css shows its words. */
const STEPS = [
  ['watch', 0],
  ['ask', 0.06],
  ['cover', 0.34],
  ['shut', 0.4],
  ['hide', 0.46],
  ['open', 0.7],
  ['share', 0.84],
] as const

/** The same story on a phone. Moving every word with the finger cost it one frame in three, so there the words come and go by themselves. */
const tellInSteps: Build = (track, find) => {
  const [frame] = find('[data-frame]')
  const tell = (progress: number) => {
    const step = STEPS.findLast(([, from]) => progress >= from)![0]
    if (frame!.dataset.step !== step) frame!.dataset.step = step
  }
  tell(0)
  gsap.timeline({ scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', onUpdate: (self) => tell(self.progress), onRefresh: (self) => tell(self.progress) } })
  return () => delete frame!.dataset.step
}

/** The film in VaultFilm runs over the same 0 to 1: shut at 0.45, locked at 0.6, open again at 0.96. */
const tellStory: Build = (track, find) => {
  const part = (beat: string, piece: string) => find(`[data-beat="${beat}"] [data-${piece}]`)
  const enter = { opacity: 0, y: 48 }
  const pills = find('[data-pill]')
  gsap.fromTo(
    find('[data-frame]'),
    { scale: 0.95, transformOrigin: '50% 0%' },
    { scale: 1, ease: 'none', scrollTrigger: { trigger: track, start: 'top 80%', end: 'top top', scrub: true } },
  )
  const story = gsap.timeline({
    defaults: { ease: 'power2.out', duration: 0.06 },
    scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: true },
  })
  // The two halves of the sentence start together and are pushed apart by what everyone can see.
  story
    .fromTo(part('watch', 'first'), { x: '16vw', y: '20svh' }, { x: 0, y: 0, duration: 0.14, ease: 'power2.inOut' }, 0)
    .fromTo(part('watch', 'second'), { x: '-16vw', y: '-20svh' }, { x: 0, y: 0, duration: 0.14, ease: 'power2.inOut' }, 0)
    .fromTo(pills, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.05, stagger: 0.022 }, 0.06)
    .to(find('[data-cover]'), { scaleX: 1, duration: 0.05, stagger: 0.014, ease: 'power2.inOut' }, 0.34)
    .to(find('[data-beat="watch"]'), { autoAlpha: 0, duration: 0.05 }, 0.38)
    .to(pills, { opacity: 0, y: 60, stagger: 0.01 }, 0.41)
  for (const [beat, at] of [['hide', 0.46], ['share', 0.84]] as const) {
    story
      .set(find(`[data-beat="${beat}"]`), { opacity: 1 }, at)
      .fromTo(part(beat, 'first'), enter, { opacity: 1, y: 0 }, at)
      .fromTo(part(beat, 'second'), enter, { opacity: 1, y: 0 }, at + 0.02)
      .fromTo(part(beat, 'foot'), enter, { opacity: 1, y: 0 }, at + 0.04)
  }
  story.to(find('[data-beat="hide"]'), { opacity: 0, duration: 0.05 }, 0.7).set({}, {}, 1)
  // Only see-through, not hidden: a screen reader comes by without scrolling, and these words are part of the story.
  gsap.set(find('[data-beat="hide"], [data-beat="share"]'), { opacity: 0, pointerEvents: 'none' })
}
