import { useMemo, useState } from 'react'
import { fraction, micro, money, ratio } from '../lib/money'
import type { Result, System } from '../sim/simulate'
import { Exact } from '../ui/Exact'
import type { StoryStep } from './steps'

const amount = (units: number) => money(micro(units))

/** Replay a single invented holder from the same frames that drive the crowd. */
export function PositionTrace({ result, step }: { result: Result; step: StoryStep }) {
  const [index, setIndex] = useState(() => Math.max(0, result.place.indexOf(0)))
  const deposit = result.deposits[index]!
  const round = result.rounds[step.closed - 1]
  const shared = round?.frames.shared
  const assets = shared ? shared.cash + shared.locked : result.start.cash + result.start.locked
  const positions = useMemo(() => shared?.inside.reduce((sum, value) => sum + value, 0) ?? assets, [shared, assets])
  /** What reached this person in one round, and not since the start. */
  const paidIn = (r: number, system: System) =>
    result.rounds[r]!.frames[system].received[index]! - (r > 0 ? result.rounds[r - 1]!.frames[system].received[index]! : 0)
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
          Investor {(index + 1).toLocaleString('en-US')} of {result.deposits.length.toLocaleString('en-US')}
          <input type="range" min={1} max={result.deposits.length} value={index + 1}
            onChange={(event) => setIndex(Number(event.target.value) - 1)}
            className="h-11 w-full cursor-pointer accent-bronze" />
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
                <span className="block h-full origin-left bg-bronze transition-transform duration-400 motion-reduce:transition-none"
                  style={{ transform: `scaleX(${paid + left ? paid / (paid + left) : 0})` }} />
              </div>
              <dl className="flex flex-wrap justify-between gap-x-6 gap-y-2">
                {round && <div><dt>Paid in round {step.closed}</dt><dd className="text-xl font-semibold">{amount(paidIn(step.closed - 1, system))}</dd></div>}
                <div><dt>Paid to date</dt><dd className="text-xl font-semibold text-bronze-deep">{amount(paid)}</dd></div>
                <div><dt>Still held</dt><dd className="text-xl font-semibold">{amount(left)}</dd></div>
              </dl>
            </div>
          )
        })}
      </div>
      <p className="mt-5 max-w-[78ch]">
        {round && cost !== undefined && round.fill < 1
          ? `In round ${step.closed} the cash covered ${ratio(round.fill)} of what people asked for, which is the gross share. The exit cost took ${fraction(cost)} of that, so both proportional funds paid ${ratio(round.pay)}, which is the net share. `
          : ''}
        Exit costs, later credits and rounding can change the total. On chain, Zama hides individual amounts from other investors.
      </p>
      {step.closed > 0 && (
        <Exact
          label="See every round so far"
          columns={['Queue paid', 'Parivault paid', 'Still in the queue', 'Still in Parivault']}
          rows={result.rounds.slice(0, step.closed).map(({ frames }, r) => ({
            name: `Round ${r + 1}`,
            cells: [amount(paidIn(r, 'queue')), amount(paidIn(r, 'shared')), amount(frames.queue.inside[index]!), amount(frames.shared.inside[index]!)],
          }))}
          note="Payouts are for that round alone. What is still inside is the position after it closed."
        />
      )}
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
