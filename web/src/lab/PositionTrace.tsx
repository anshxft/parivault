import { useState } from 'react'
import type { Result, System } from '../sim/simulate'
import type { StoryStep } from './steps'

const usdc = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const amount = (units: number) => usdc.format(units / 1e6)

/** Replay a single invented holder from the same frames that drive the crowd. */
export function PositionTrace({ result, step }: { result: Result; step: StoryStep }) {
  const [index, setIndex] = useState(() => Math.max(0, result.place.indexOf(0)))
  const deposit = result.deposits[index]!
  const round = result.rounds[step.closed - 1]
  const shared = round?.frames.shared
  const assets = shared ? shared.cash + shared.locked : result.start.cash + result.start.locked
  const positions = shared?.inside.reduce((sum, value) => sum + value, 0) ?? assets
  const first = result.leftIn[index]!
  const cost = round && round.fill > 0 ? (round.fill - round.pay) / round.fill : undefined
  const systems: [System, string][] = [['queue', 'Open queue'], ['shared', 'Public shares & Parivault']]

  return (
    <section aria-labelledby="trace" className="mt-10 border-y border-ink/20 py-6 tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="trace" className="text-2xl">Follow one investor</h2>
          <p className="mt-1">{step.closed ? `After round ${step.closed}` : 'Before the first payout'}, in simulated USDC</p>
        </div>
        <label className="flex w-full max-w-sm flex-wrap items-center justify-between gap-x-4 font-semibold">
          Investor {index + 1} of {result.deposits.length}
          <input type="range" min={1} max={result.deposits.length} value={index + 1}
            onChange={(event) => setIndex(Number(event.target.value) - 1)}
            className="h-11 w-full cursor-pointer accent-emerald" />
        </label>
      </div>
      <p className="mt-2">
        Started with <strong>{amount(deposit)}</strong>. {first < 0 || first >= step.asked
          ? 'No withdrawal requested yet.'
          : `First asked in round ${first + 1}, number ${result.place[index]! + 1} in the queue.`}
      </p>
      <div className="mt-6 grid gap-6 md:grid-cols-2 md:gap-12">
        {systems.map(([system, label]) => {
          const frame = round?.frames[system]
          const paid = frame?.received[index] ?? 0
          const left = frame?.inside[index] ?? deposit
          return (
            <div key={system}>
              <h3 className="font-semibold">{label}</h3>
              <div aria-hidden="true" className="my-3 h-3 overflow-hidden rounded-sm bg-ink/20">
                <span className="block h-full origin-left bg-emerald transition-transform duration-500 motion-reduce:transition-none"
                  style={{ transform: `scaleX(${paid + left ? paid / (paid + left) : 0})` }} />
              </div>
              <dl className="flex flex-wrap justify-between gap-x-6 gap-y-2">
                <div><dt>Paid to date</dt><dd className="text-xl font-semibold text-emerald">{amount(paid)}</dd></div>
                <div><dt>Still held</dt><dd className="text-xl font-semibold">{amount(left)}</dd></div>
              </dl>
            </div>
          )
        })}
      </div>
      <p className="mt-5 max-w-[78ch]">
        {round && cost !== undefined && round.fill < 1
          ? `Round ${step.closed} deducted ${(cost * 100).toFixed(2)}% of the gross allocation in both proportional funds. `
          : ''}
        Exit costs, later credits and rounding can change the total. On chain, Zama hides individual amounts from other investors.
      </p>
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold underline underline-offset-4">Can the fund cover its positions?</summary>
        <p className="max-w-[78ch]">
          {amount(assets)} USDC in cash and locks {assets >= positions ? 'covers' : 'falls short of'} {amount(positions)} USDC
          in simulated Parivault positions. This counts locked assets at face value even if they never return.
          It excludes uncredited costs from positions. <a className="underline underline-offset-4" href="#proof">Check live solvency separately</a>.
        </p>
      </details>
    </section>
  )
}
