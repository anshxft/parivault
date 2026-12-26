import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { fairRound, openQueueRound } from '../demo/round'
import { micro, money } from '../lib/money'
import { Button } from '../ui/Button'
import { Written } from '../motion/Written'
import { gsap, STAGE, useScrollScene, type Build } from '../motion/scroll'

const PEOPLE = 20
const ASK = 1_000
const UNIT = 1_000_000n
const HEIGHT = 340
const PAD = { top: 20, right: 8, bottom: 34, left: 48 }
const START = { cash: 50, place: 14 }
const RANGE = 'mt-1 h-11 w-full cursor-pointer accent-cobalt'

const requests = Array.from({ length: PEOPLE }, () => BigInt(ASK) * UNIT)
const usd = (value: number) => Math.round(value).toLocaleString('en-US')

function payouts(cashPercent: number) {
  const cash = (BigInt(PEOPLE * ASK) * UNIT * BigInt(cashPercent)) / 100n
  const fair = fairRound(cash, requests, requests)
  const inUsdc = (paid: bigint) => Number(paid) / Number(UNIT)
  const { paid: net, left } = fair[0]! // every place gets the same
  const gross = requests[0]! - left
  return { open: openQueueRound(cash, requests, requests).map((one) => inUsdc(one.paid)), fair: fair.map((one) => inUsdc(one.paid)), gross, net, left }
}

/** What each place in line is paid, in an open queue and in Parivault, by the contract's own arithmetic. */
export function LinePosition() {
  const [cash, setCash] = useState(START.cash)
  const [place, setPlace] = useState(START.place)
  const { open, fair, gross, net, left } = payouts(cash)
  const inQueue = open[place - 1]!

  const root = useRef<HTMLElement>(null)
  useScrollScene(root, STAGE, raisePanel)

  return (
    <section ref={root} aria-labelledby="line" className="relative bg-sky">
      <Squares />
      <div className="relative flex items-center justify-center px-5 py-28 stage:sticky stage:top-0 stage:h-svh stage:py-0">
        <h2 id="line" className="max-w-[13ch] text-center text-[clamp(2.75rem,7vw,6.5rem)] leading-[1.02]">
          <Written>Your place in line stops mattering</Written>
        </h2>
      </div>
      <div data-panel className="relative mx-3 rounded-[1.75rem] bg-page text-ink sm:mx-5">
        <div className="mx-auto grid max-w-[84rem] gap-x-20 gap-y-12 px-5 py-12 sm:px-10 lg:grid-cols-[1fr_1.7fr] lg:py-16">
          <div>
            <Written as="p" className="max-w-[34ch] text-xl leading-relaxed font-medium">
              Twenty people each ask for {usd(ASK)} USDC on the same day. Move the cash and your place in line.
            </Written>
            <label className="mt-10 block">
              <span className="flex items-baseline justify-between gap-4 font-semibold">
                Your place in line <span className="text-2xl">{place}</span>
              </span>
              <input type="range" min={1} max={PEOPLE} value={place} onChange={(event) => setPlace(Number(event.target.value))} className={RANGE} />
            </label>
            <label className="mt-5 block">
              <span className="flex items-baseline justify-between gap-4 font-semibold">
                Cash the fund has <span className="text-2xl">{cash}%</span>
              </span>
              <input type="range" min={10} max={100} step={5} value={cash} onChange={(event) => setCash(Number(event.target.value))} className={RANGE} />
            </label>
            <p role="status" className="mt-5 min-h-14 max-w-[36ch] leading-relaxed">
              {inQueue === ASK ? 'The queue reaches you before the cash is gone.' : inQueue > 0 ? 'The cash runs out while the queue is paying you.' : 'The cash is gone before the queue reaches you.'}{' '}
              In Parivault every place gets the same.
            </p>
            <Button look="quiet" className="mt-3" onClick={() => { setCash(START.cash); setPlace(START.place) }}>Reset</Button>
          </div>
          <figure className="min-w-0">
            <figcaption className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
              <Paid name="An open queue pays you" color="queue-line" value={open[place - 1]!} />
              <Paid name="Parivault pays you" color="bg-cobalt" value={fair[place - 1]!} />
            </figcaption>
            <Chart open={open} fair={fair} place={place} onPlace={setPlace} />
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-ink/20 pt-4 sm:grid-cols-4">
              <Part name="Your share of the cash" value={money(gross)} />
              <Part name="Exit cost" value={money(gross - net)} />
              <Part name="Paid to you" value={money(net)} />
              <Part name="Still yours, inside" value={money(left)} />
            </dl>
            <details className="mt-3">
              <summary className="min-h-11 cursor-pointer py-2.5 font-medium underline underline-offset-4">See the numbers</summary>
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Payout by place in line">
                <table className="mt-2 w-full max-w-md text-right">
                  <thead>
                    <tr className="border-b-2 border-ink">
                      <th scope="col" className="py-2 text-left font-semibold">Place</th>
                      <th scope="col" className="py-2 font-semibold">Open queue</th>
                      <th scope="col" className="py-2 font-semibold">Parivault</th>
                    </tr>
                  </thead>
                  <tbody>
                    {open.map((value, i) => (
                      <tr key={i} className="border-b border-ink/15">
                        <th scope="row" className="py-1.5 text-left font-medium">{i + 1}</th>
                        <td>{money(micro(value * 1e6))}</td>
                        <td>{money(micro(fair[i]! * 1e6))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
            <p className="mt-2 max-w-[64ch] text-ink/80">
              Computed with the contract's arithmetic, including the cost of leaving a short round. What Parivault does
              not pay out today is still yours, inside the fund, apart from that cost.
            </p>
          </figure>
        </div>
      </div>
      <div className="h-3 sm:h-5" />
    </section>
  )
}

const raisePanel: Build = (_, find) => {
  const [panel] = find('[data-panel]')
  gsap.fromTo(panel!, { scale: 0.9 }, { scale: 1, ease: 'none', transformOrigin: '50% 0%', scrollTrigger: { trigger: panel, start: 'top bottom', end: 'top 15%', scrub: true } })
}

/** Loose squares of lighter paint in two corners, on the same grid as the mosaic. */
const SQUARES = [[0, 0, 0.42], [1, 0, 0.21], [0, 1, 0.21], [2, 1, 0.15], [13, 5, 0.21], [14, 5, 0.42], [14, 6, 0.21], [12, 6, 0.3], [13, 7, 0.15], [11, 7, 0.21], [14, 7, 0.36]] as const
function Squares() {
  return (
    <div aria-hidden="true" className="absolute inset-x-0 top-0 h-svh overflow-hidden">
      {SQUARES.map(([x, y, opacity]) => (
        <span key={`${x}-${y}`} className="absolute size-[6.67vw] bg-white" style={{ left: `${x * 6.67}vw`, top: `${y * 6.67}vw`, opacity }} />
      ))}
    </div>
  )
}

function Part({ name, value }: { name: string; value: string }) {
  return (
    <div>
      <dt className="text-ink/85">{name}</dt>
      <dd className="text-xl font-semibold">{value}</dd>
    </div>
  )
}

function Paid({ name, color, value }: { name: string; color: string; value: number }) {
  return (
    <div>
      <p className="flex items-center gap-2.5 font-semibold">
        <span aria-hidden="true" className={`h-1 w-6 rounded-full ${color}`} /> {name}
      </p>
      <p className="mt-1 text-[clamp(2.4rem,5vw,4rem)] leading-none display">
        {usd(value)} <span className="text-lg font-medium">USDC</span>
      </p>
    </div>
  )
}

type ChartProps = { open: number[]; fair: number[]; place: number; onPlace: (place: number) => void }

function Chart({ open, fair, place, onPlace }: ChartProps) {
  const box = useRef<HTMLDivElement>(null)
  const width = useWidth(box)
  const slot = (width - PAD.left - PAD.right) / PEOPLE
  const x = (i: number) => PAD.left + i * slot
  const y = (value: number) => PAD.top + (1 - value / ASK) * (HEIGHT - PAD.top - PAD.bottom)
  const steps = (values: number[]) =>
    values.map((value, i) => `${i === 0 ? 'M' : 'L'}${x(i)} ${y(value)}H${x(i + 1)}`).join('')

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const left = event.clientX - event.currentTarget.getBoundingClientRect().left
    onPlace(Math.min(PEOPLE, Math.max(1, Math.floor((left - PAD.left) / slot) + 1)))
  }
  const middle = x(place - 1) + slot / 2

  return (
    <div ref={box} className="mt-8 touch-pan-y">
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label="Payout by place in line. The open queue pays the first places in full and the rest nothing. Parivault pays every place the same."
          onPointerMove={pick}
          onPointerDown={pick}
          className="block cursor-crosshair"
        >
          {[0, 500, 1000].map((value) => (
            <g key={value}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(value)} y2={y(value)} stroke="var(--color-ink)" strokeOpacity={value === 0 ? 0.5 : 0.14} />
              <text x={PAD.left - 10} y={y(value) + 4} textAnchor="end" fontSize="13" fill="var(--color-ink)">{usd(value)}</text>
            </g>
          ))}
          <rect x={x(place - 1)} y={PAD.top} width={slot} height={HEIGHT - PAD.top - PAD.bottom} fill="var(--color-ink)" fillOpacity="0.08" />
          <path d={steps(open)} fill="none" stroke="var(--color-ink)" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" strokeLinejoin="round" />
          <path d={steps(fair)} fill="none" stroke="var(--color-cobalt)" strokeWidth="3.5" strokeLinejoin="round" />
          <circle cx={middle} cy={y(open[place - 1]!)} r="6" fill="var(--color-ink)" stroke="var(--color-page)" strokeWidth="2" />
          <circle cx={middle} cy={y(fair[place - 1]!)} r="6" fill="var(--color-cobalt)" stroke="var(--color-page)" strokeWidth="2" />
          <text x={x(0)} y={HEIGHT - 8} fontSize="13" fill="var(--color-ink)">First in line</text>
          <text x={width - PAD.right} y={HEIGHT - 8} textAnchor="end" fontSize="13" fill="var(--color-ink)">Last</text>
        </svg>
      )}
    </div>
  )
}

function useWidth(box: RefObject<HTMLDivElement | null>): number {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!box.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [box])
  return width
}
