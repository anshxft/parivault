import { useEffect, useRef, useState } from 'react'
import { DOCS } from '../addresses'
import { cn } from '../lib/utils'
import { CENTER, COLUMNS, mosaic } from '../mosaic/pattern'
import { Tile } from '../mosaic/Tile'
import { useReducedMotion } from '../lib/watch'
import { PillLink } from '../ui/PillLink'
import { RoundStatus } from './RoundStatus'

const SECRETS = ['withdrawal', 'deposit', 'balance']
const SECRET_MS = 2600
const MORE = [
  { href: '#demo', label: 'Try the demo' },
  { href: '#proof', label: 'Check it on the chain' },
  { href: DOCS, label: 'Read the documents' },
]
const TILES = mosaic()
const TURN_MS = 600
const OPENING_TURNS = 7
const NEAR = 4 // columns either side of the middle that are in view before you scroll
const CORNERS = [
  { label: 'Deposits', place: 'left-0 top-0 -translate-y-full pb-2 md:-translate-x-full md:pr-3' },
  { label: 'Withdrawals', place: 'right-0 top-0 -translate-y-full pb-2 md:translate-x-full md:pl-3' },
  { label: 'Balances', place: 'left-0 bottom-0 translate-y-full pt-2 md:-translate-x-full md:pr-3' },
  { label: 'Payouts', place: 'right-0 bottom-0 translate-y-full pt-2 md:translate-x-full md:pl-3' },
]

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-x-clip pt-28 pb-16 md:pt-30">
      <div className="mx-auto grid max-w-[90rem] items-center gap-x-10 gap-y-6 px-5 sm:px-8 lg:grid-cols-[1.55fr_1fr]">
        <h1 id="hero-title" className="text-[clamp(2rem,10.2vw,5rem)] leading-[1.01] lg:text-[clamp(3rem,6.2vw,5.65rem)]">
          <span className="sr-only">Parivault encrypts your withdrawal, your deposit or your balance</span>
          <span aria-hidden="true">
            Parivault encrypts
            <br />
            your <span className="text-emerald"><Secret /></span>
          </span>
        </h1>
        <div className="md:pb-2">
          <p className="max-w-[48ch] text-lg leading-snug font-medium text-pretty lg:text-xl">
            Zama FHE keeps requests encrypted. If the fund runs short, each withdrawal gets the same percentage in that round.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1">
            <PillLink href="#challenge">Take the bank run challenge</PillLink>
            <RoundStatus />
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-5 text-[0.95rem] font-medium">
            {MORE.map(({ href, label }) => (
              <li key={href}>
                <a href={href} className="inline-flex min-h-11 items-center underline decoration-ink/35 underline-offset-4 hover:text-emerald hover:decoration-current">{label}</a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <Mosaic />
    </section>
  )
}

/** Runs through the words once and comes back to the first. */
function Secret() {
  const still = useReducedMotion()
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
    <div ref={box} aria-hidden="true" className="mosaic relative mt-24 border-y border-ink/20 md:mt-[clamp(3.5rem,9svh,7rem)]">
      <div data-window className="relative h-[calc(var(--tile)*3)] overflow-x-clip [clip-path:inset(0_calc((100%-var(--tile)*var(--shown))/2))]">
        {TILES.map((row, r) => (
          <div key={r} data-row className="absolute left-1/2 flex" style={{ top: `calc(var(--tile) * ${r})`, marginLeft: `calc(var(--tile) * ${-COLUMNS / 2})` }}>
            {row.map((look, c) =>
              r === CENTER.row && c === CENTER.column ? (
                <div key={c} data-slot className="size-(--tile) shrink-0">
                  <Disc data-slot-disc />
                </div>
              ) : (
                <div key={c} style={{ '--wait': `${Math.abs(c - CENTER.column) * 45 + r * 40}ms` } as React.CSSProperties}>
                  <Tile {...look} className="[animation-delay:var(--wait)]" />
                </div>
              ),
            )}
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-1/2 w-[calc(var(--tile)*var(--shown))] -translate-x-1/2">
        <Edge side="left" />
        <Edge side="right" />
        {CORNERS.map(({ label, place }) => (
          <span key={label} data-corner className={cn('absolute text-sm font-medium', place)}>
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}

function Edge({ side }: { side: 'left' | 'right' }) {
  return (
    <span data-edge={side} className={cn('absolute -inset-y-24 w-px bg-ink/20', side === 'left' ? 'left-0' : 'right-0')}>
      <i className="absolute top-24 -left-[3px] size-[7px] -translate-y-1/2 bg-ink" />
      <i className="absolute bottom-24 -left-[3px] size-[7px] translate-y-1/2 bg-ink" />
    </span>
  )
}

/** The logo as a steel coin, rendered in Blender. */
export function Disc(props: { [data: `data-${string}`]: boolean }) {
  return <img {...props} src="/vault/coin.webp" alt="" className="size-full" />
}

/** A few tiles make a quarter turn when the page opens. After that, a tile turns when you point at it. */
function useTurningTiles(box: React.RefObject<HTMLDivElement | null>) {
  const still = useReducedMotion()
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
    const timer = window.setInterval(() => {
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
  }, [box, still])
}
