import { useEffect, useRef, useState } from 'react'
import { IS_DEPLOYED } from '../addresses'
import { cn } from '../lib/utils'
import { CENTER, mosaic } from '../mosaic/pattern'
import { Tile } from '../mosaic/Tile'
import { useCalm } from '../lib/calm'
import { TOUCH, useOnScreen, useReducedMotion } from '../lib/watch'
import { Written } from '../motion/Written'
import { Clip } from '../ui/Clip'
import { vaultFile } from '../vault/file'
import { PillLink } from '../ui/PillLink'
import { TourNav } from '../ui/TourNav'
import { RoundStatus } from './RoundStatus'

const SECRETS = ['withdrawals.', 'deposits.', 'balances.']
const SECRET_MS = 2600
const TILES = mosaic()
const TURN_MS = 600
const OPENING_TURNS = 7
const PHONE_REACH = 5 // columns either side of the middle that a phone draws at all. See --columns in index.css
const NEAR = 4 // columns either side of the middle that are in view before you scroll
export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-x-clip pt-20 pb-16 sm:pt-24">
      {/* The words and the bird fill the first screen exactly. On a phone the state of the round comes right after it. */}
      <div className="mx-auto max-w-[90rem] px-5 sm:px-8 lg:grid lg:min-h-[min(calc(100svh-6rem),75rem)] lg:grid-cols-[1.2fr_1fr] lg:grid-rows-[1fr_auto_auto_1fr] lg:gap-x-10">
        <div className="grid min-h-[calc(100svh-5rem)] grid-rows-[auto_minmax(7.5rem,1fr)] sm:min-h-[calc(100svh-6rem)] lg:contents">
          <div className="lg:row-start-2">
            <h1 id="hero-title" className="text-[clamp(1.75rem,9.4vw,4.75rem)] leading-[1.06] lg:text-[clamp(3rem,5vw,4.7rem)]">
              <span className="sr-only">Private withdrawals, deposits and balances. Fair settlement.</span>
              <span aria-hidden="true">
                <Written>Private</Written> <span className="text-cobalt"><Secret /></span>
                <br />
                <Written>Fair settlement.</Written>
              </span>
            </h1>
            <p className="mt-4 max-w-[50ch] text-[1.0625rem] leading-snug text-pretty sm:mt-6 sm:text-lg lg:text-xl">
              Parivault encrypts your requests with Zama FHE. When cash runs short, everyone in the round gets the same share of
              what they asked for, less the exit cost.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 sm:mt-8">
              <PillLink href="#challenge">Take the bank run challenge</PillLink>
              <a href="#demo" className="press inline-flex min-h-11 items-center rounded-full border border-ink/35 px-5 font-semibold transition-[border-color,transform] duration-160 hover:border-ink">
                Try the demo
              </a>
              {IS_DEPLOYED && (
                <a href="#proof" className="ml-1 inline-flex min-h-11 items-center font-semibold underline decoration-ink/35 underline-offset-4 hover:decoration-current">
                  Check it on the chain
                </a>
              )}
            </div>
          </div>
          <Bird />
        </div>
        <div className="lg:col-start-1 lg:row-start-3">
          <RoundStatus />
        </div>
      </div>
      <div className="mx-auto mt-12 max-w-[90rem] px-5 sm:px-8">
        <p className="mb-4 text-lg font-semibold">Five stops, no wallet needed</p>
        <TourNav label="The way through" />
      </div>
      <Mosaic />
    </section>
  )
}

const BIRD_PLACE = '@container-size pointer-events-none relative mt-3 lg:mt-0 lg:col-start-2 lg:row-span-4 lg:row-start-1'

/**
 * The logo in glass: a kingfisher. It stands on the page itself, without a frame. A phone gets one picture with real
 * transparency that floats: a film would have to be blended with the page, and some phones draw its white ground instead.
 */
function Bird() {
  const box = useRef<HTMLDivElement>(null)
  const visible = useOnScreen(box)
  const calm = useCalm()
  if (TOUCH) {
    return (
      <div ref={box} aria-hidden="true" className={BIRD_PLACE}>
        <div data-paused={!visible || calm} className="floating bird">
          <img src={vaultFile('hero-still.webp')} alt="" width={864} height={864} fetchPriority="high" className="size-full" />
        </div>
      </div>
    )
  }
  return (
    <div aria-hidden="true" className={BIRD_PLACE}>
      <div className="afloat bird">
        <Clip name="hero" className="bg-white" />
      </div>
    </div>
  )
}

/** Runs through the words once and comes back to the first. */
function Secret() {
  const less = useReducedMotion()
  const calm = useCalm()
  const still = less || calm
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (still || step >= SECRETS.length) return
    const timer = window.setTimeout(() => setStep(step + 1), SECRET_MS)
    return () => window.clearTimeout(timer)
  }, [step, still])
  const now = step % SECRETS.length
  return (
    <span className="inline-grid overflow-hidden pb-[0.18em] -mb-[0.18em] align-bottom">
      {SECRETS.map((word, i) => (
        <span
          key={word}
          className={cn(
            'swap-word col-start-1 row-start-1',
            i !== now && 'opacity-0',
            i !== now && (i === (now + SECRETS.length - 1) % SECRETS.length ? '-translate-y-full' : 'translate-y-full'),
          )}
        >
          {word}
        </span>
      ))}
    </span>
  )
}

function Mosaic() {
  const box = useRef<HTMLDivElement>(null)
  useTurningTiles(box)
  return (
    <div ref={box} aria-hidden="true" className="mosaic relative mt-14 md:mt-[clamp(3rem,7svh,5rem)]">
      <div data-window className="relative h-[calc(var(--tile)*3)] overflow-x-clip [clip-path:inset(0_calc((100%-var(--tile)*var(--shown))/2))]">
        {TILES.map((row, r) => (
          <div key={r} data-row className="absolute left-1/2 flex" style={{ top: `calc(var(--tile) * ${r})`, marginLeft: 'calc(var(--tile) * var(--columns) / -2)' }}>
            {row.map((look, c) =>
              r === CENTER.row && c === CENTER.column ? (
                <div key={c} data-slot className="size-(--tile) shrink-0">
                  <Disc data-slot-disc />
                </div>
              ) : (
                <div key={c} className={cn(Math.abs(c - CENTER.column) > PHONE_REACH && 'max-md:hidden')} style={{ '--wait': `${Math.abs(c - CENTER.column) * 45 + r * 40}ms` } as React.CSSProperties}>
                  <Tile {...look} className="[animation-delay:var(--wait)]" />
                </div>
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

/** The logo as a coin, rendered in Blender. */
export function Disc(props: { [data: `data-${string}`]: boolean }) {
  return <img {...props} src={vaultFile('coin.webp')} alt="" className="size-full" />
}

/** A few tiles make a quarter turn when the page opens. After that, a tile turns when you point at it. */
function useTurningTiles(box: React.RefObject<HTMLDivElement | null>) {
  const still = useReducedMotion()
  const calm = useCalm()
  useEffect(() => {
    const mosaic = box.current
    if (still || !mosaic) return
    const turns = new Map<Element, number>()
    const turn = (art: SVGElement | null | undefined) => {
      if (!art) return
      const next = (turns.get(art) ?? 0) + 90
      turns.set(art, next)
      art.style.transform = `rotate(${next}deg)`
    }
    const point = ({ target, relatedTarget }: PointerEvent) => {
      const tile = target instanceof Element && target.closest('.tile')
      if (!tile || (relatedTarget instanceof Node && tile.contains(relatedTarget))) return
      turn(tile.querySelector<SVGElement>('.tile-art'))
    }

    let left = OPENING_TURNS
    const timer = calm ? undefined : window.setInterval(() => {
      const row = mosaic.querySelectorAll('[data-row]')[left % TILES.length]
      const column = CENTER.column - NEAR + Math.floor(Math.random() * (NEAR * 2 + 1))
      turn(row?.children[column]?.querySelector<SVGElement>('.tile-art'))
      left -= 1
      if (left === 0) window.clearInterval(timer)
    }, TURN_MS)
    mosaic.addEventListener('pointerover', point)
    return () => {
      window.clearInterval(timer)
      mosaic.removeEventListener('pointerover', point)
    }
  }, [box, still, calm])
}
