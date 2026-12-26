import { useState } from 'react'
import { money, round } from '../lib/money'
import { Exact } from '../ui/Exact'
import { cappedRatio, fairRound, keptFromPayout, ONE } from './round'
import { HELD } from './scenario'

const WIDTH = 640
const HEIGHT = 260
const LEFT = 52
const BOTTOM = 38
const TOP = 14
const MOST = 7
const x = (percent: number) => LEFT + (percent / 100) * (WIDTH - LEFT - 14)
const y = (cost: number) => HEIGHT - BOTTOM - (cost / MOST) * (HEIGHT - BOTTOM - TOP)

const LEAVERS = 4
const PEOPLE = 6
const SCALE = 10_000
const scaled = (percent: number) => BigInt(Math.round(percent * SCALE))
const fillOf = (percent: number) => cappedRatio(scaled(percent), BigInt(100 * SCALE))
const READ_OUT = [10, 25, 33, 50, 75, 100]
// Match the downward rounding of the cash/request ratio used by fairRound.
const costAt = (percent: number) => keptFromPayout(Number(fillOf(percent)) / Number(ONE)) * 100
const curve = Array.from({ length: 100 }, (_, i) => i + 1)
  .map((percent) => `${x(percent).toFixed(1)},${y(costAt(percent)).toFixed(1)}`)
  .join(' ')

/** The exit cost at every size of shortage, from the same arithmetic as the contract. */
export function ExitCost({ now }: { now?: number | undefined }) {
  const [percent, setPercent] = useState(now ?? 25)
  const cost = costAt(percent)
  const requests = Array.from({ length: PEOPLE }, (_, i) => (i < LEAVERS ? HELD : 0n))
  const cash = (HELD * BigInt(LEAVERS) * scaled(percent)) / BigInt(100 * SCALE)
  const people = fairRound(cash, requests.map(() => HELD), requests)

  return (
    <section aria-labelledby="exit-cost" className="mt-24">
      <h2 id="exit-cost" className="max-w-[20ch] text-3xl">
        The less cash there is, the more leaving costs
      </h2>
      <p className="mt-2 max-w-[62ch] text-ink/85">
        The exit cost is at most about 6.1% of the gross payout. It is nothing when there is cash for everyone. When less than
        a third can be paid it climbs four times as fast. The small steps are the contract's rounding.
        {now !== undefined && ` The fund could pay ${plain(now)} of the requests in your round, so the marker starts there.`}
      </p>
      <div className="mt-8 grid items-end gap-x-16 gap-y-8 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p aria-hidden="true" className="mb-2 font-semibold">Exit cost, as a part of the gross payout</p>
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full" role="img" aria-label="The part kept from a payout falls from a maximum of about 6.1% with very little cash to 2% when a third can be paid, then to zero when everyone can be paid.">
            {[0, 2, 4, 6].map((tick) => (
              <g key={tick}>
                <line x1={LEFT} x2={WIDTH - 14} y1={y(tick)} y2={y(tick)} className="stroke-ink/15" />
                <text x={LEFT - 8} y={y(tick) + 5} textAnchor="end" className="fill-ink/80 text-[24px] sm:text-[15px]">
                  {tick}%
                </text>
              </g>
            ))}
            {[0, 25, 50, 75, 100].map((tick) => (
              <text key={tick} x={x(tick)} y={HEIGHT - 10} textAnchor={tick === 100 ? 'end' : 'middle'} className="fill-ink/80 text-[24px] sm:text-[15px]">
                {tick}%
              </text>
            ))}
            <polyline points={curve} fill="none" strokeWidth={2.5} strokeLinejoin="round" className="stroke-cobalt" />
            {now !== undefined && now !== percent && (
              <circle cx={x(now)} cy={y(costAt(now))} r={7} strokeWidth={2.5} className="fill-page stroke-ink" />
            )}
            <line x1={x(percent)} x2={x(percent)} y1={TOP} y2={y(0)} className="stroke-ink/45" strokeDasharray="3 4" />
            <circle cx={x(percent)} cy={y(cost)} r={7} strokeWidth={2.5} className="fill-cobalt stroke-page" />
          </svg>
          <label className="mt-2 block font-semibold">
            <span className="flex items-baseline justify-between gap-3">
              Share of requests the fund can pay <span className="text-xl">{plain(percent)}</span>
            </span>
            <input
              type="range"
              min={1}
              max={100}
              value={percent}
              onChange={(event) => setPercent(Number(event.target.value))}
              className="mt-1 h-11 w-full cursor-pointer accent-cobalt"
            />
          </label>
          {now !== undefined && now !== percent && <p className="mt-1 text-ink/85">The open circle is your round.</p>}
        </div>
        <dl className="space-y-6">
          <Figure label="Exit cost as a share of the gross payout" value={`${cost.toFixed(2)}%`} />
          <Figure label={`Paid on a request for ${round(HELD)}`} value={money(people[0]!.paid)} />
          <Figure
            label={`Earned by each of the ${PEOPLE - LEAVERS} who stay, if ${LEAVERS} of ${PEOPLE} leave with ${round(HELD)} each`}
            value={money(people[PEOPLE - 1]!.credit)}
          />
        </dl>
      </div>
      <Exact
        label="See the curve as numbers"
        columns={READ_OUT.map(plain)}
        rows={[{ name: 'Exit cost', cells: READ_OUT.map((at) => `${costAt(at).toFixed(2)}%`) }]}
        note="The columns are the share of requests the fund can pay."
      />
    </section>
  )
}

const plain = (percent: number) => `${Number(percent.toFixed(2))}%`

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="max-w-[36ch] text-ink/85">{label}</dt>
      <dd className="mt-1 text-4xl display">{value}</dd>
    </div>
  )
}
