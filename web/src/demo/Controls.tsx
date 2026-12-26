import type { ReactNode } from 'react'
import { Choice } from '../ui/Choice'
import { FUND_SIZE, MAX_OTHERS, type Choice as Decision, type Setup } from './scenario'

const CHOICES: { value: Decision; label: string }[] = [
  { value: 'withdraw', label: 'Withdraw all' },
  { value: 'stay', label: 'Stay' },
  { value: 'blank', label: 'Blank move' },
]
const MEANING: Record<Decision, string> = {
  withdraw: 'You ask for your whole 1,000 USDC, after the others have asked.',
  stay: 'You do nothing. Your wallet does not show up in this round.',
  blank: 'Your wallet moves, but the amount is zero. Nobody can tell it from a withdrawal.',
}
const MAX_CASH = Number(FUND_SIZE / 1_000_000n)
const SLIDER = 'mt-1 h-11 w-full cursor-pointer accent-paper'

type Props = { setup: Setup; onChange: (setup: Setup) => void; children: ReactNode }

/** The three steps of a round, in the order they happen. The last one, closing it, comes in as `children`. */
export function Controls({ setup, onChange, children }: Props) {
  return (
    <ol className="grid gap-x-12 gap-y-10 md:grid-cols-3">
      <li>
        <h2 className="text-2xl">1. Set the cash</h2>
        <label className="mt-4 block">
          <span className="flex items-baseline justify-between gap-3 font-semibold">
            Cash the fund has today <span className="text-xl">{setup.cash.toLocaleString('en-US')}</span>
          </span>
          <input
            type="range"
            min={0}
            max={MAX_CASH}
            step={100}
            value={setup.cash}
            onChange={(event) => onChange({ ...setup, cash: Number(event.target.value) })}
            className={SLIDER}
          />
        </label>
        <label className="mt-3 block">
          <span className="flex items-baseline justify-between gap-3 font-semibold">
            Others who withdraw before you <span className="text-xl">{setup.others}</span>
          </span>
          <input
            type="range"
            min={0}
            max={MAX_OTHERS}
            value={setup.others}
            onChange={(event) => onChange({ ...setup, others: Number(event.target.value) })}
            className={SLIDER}
          />
        </label>
      </li>
      <li>
        <h2 className="text-2xl">2. Choose what you do</h2>
        <div className="mt-4">
          <Choice
            name="choice"
            legend="What you do"
            look="dark"
            options={CHOICES}
            value={setup.choice}
            onChange={(choice) => onChange({ ...setup, choice })}
          />
        </div>
        <p className="mt-4 max-w-[40ch] leading-relaxed text-paper/90">{MEANING[setup.choice]}</p>
      </li>
      <li>
        <h2 className="text-2xl">3. Close the round</h2>
        {children}
      </li>
    </ol>
  )
}
