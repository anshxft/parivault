import { Choice } from '../ui/Choice'
import { FUND_SIZE, MAX_OTHERS, type Choice as Decision, type Setup } from './scenario'

const CHOICES: { value: Decision; label: string }[] = [
  { value: 'withdraw', label: 'Withdraw all' },
  { value: 'stay', label: 'Stay' },
  { value: 'blank', label: 'Blank move' },
]
const MAX_CASH = Number(FUND_SIZE / 1_000_000n)
const SLIDER = 'mt-2 h-11 w-full cursor-pointer accent-paper'

type Props = { setup: Setup; onChange: (setup: Setup) => void }

export function Controls({ setup, onChange }: Props) {
  return (
    <div className="grid gap-x-12 gap-y-6 md:grid-cols-3">
      <label className="block">
        <span className="flex items-baseline justify-between gap-3 font-semibold">
          Cash the fund has today <output className="text-xl">{setup.cash.toLocaleString('en-US')}</output>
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
      <label className="block">
        <span className="flex items-baseline justify-between gap-3 font-semibold">
          Others who withdraw before you <output className="text-xl">{setup.others}</output>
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
      <Choice
        name="choice"
        legend="What you do"
        showLegend
        look="dark"
        options={CHOICES}
        value={setup.choice}
        onChange={(choice) => onChange({ ...setup, choice })}
      />
    </div>
  )
}
