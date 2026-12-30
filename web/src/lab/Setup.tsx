import { useId } from 'react'
import { LIMITS, PRESETS, tidy, type Setup as Settings, type Sizes } from '../sim/crowd'
import { Button } from '../ui/Button'
import { Choice } from '../ui/Choice'

const SIZES: { value: Sizes; label: string }[] = [
  { value: 'equal', label: 'Equal' },
  { value: 'mixed', label: 'Mixed' },
  { value: 'whale', label: 'One giant' },
]
const FIELD = 'mt-1.5 min-h-12 w-full rounded-2xl border border-paper/35 bg-deep px-4 text-lg font-semibold text-paper'
type Props = { setup: Settings; onChange: (setup: Settings) => void }

/** Ten ready stories, and every number behind them for those who want to change one. */
export function Setup({ setup, onChange }: Props) {
  const change = (part: Partial<Settings>) => onChange(tidy({ ...setup, ...part }))
  const preset = PRESETS.find(({ setup: known }) => JSON.stringify(known) === JSON.stringify(setup))
  return (
    <div className="mt-10">
      <div className="flex flex-wrap items-end gap-x-5 gap-y-4">
        <div role="group" aria-label="Pick a story" className="hidden w-full flex-wrap gap-2 md:flex">
          {PRESETS.map(({ id, name, setup: ready }) => (
            <button key={id} type="button" aria-pressed={preset?.id === id} onClick={() => onChange(ready)}
              className="press min-h-11 rounded-full border border-paper/30 px-4 font-semibold transition-[background-color,transform] duration-160 hover:border-paper aria-pressed:border-paper aria-pressed:bg-paper aria-pressed:text-ink">
              {name}
            </button>
          ))}
        </div>
        <label className="w-full max-w-sm md:hidden">
          <span className="font-semibold">Pick a story</span>
          <select
            value={preset?.id ?? ''}
            onChange={(event) => onChange(PRESETS.find(({ id }) => id === event.target.value)!.setup)}
            className={`${FIELD} cursor-pointer`}
          >
            {!preset && <option value="">Your own</option>}
            {PRESETS.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <Button look="light" className="min-h-12" onClick={() => change({ seed: setup.seed + 1 })}>
          Draw other people
        </Button>
        {!preset && <Button look="quiet" className="min-h-12 border-paper/30 hover:border-paper" onClick={() => onChange(PRESETS[1]!.setup)}>Reset</Button>}
      </div>
      <details className="answer mt-6">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">Change the numbers</summary>
        <div className="grid gap-x-12 gap-y-6 pt-4 pb-2 sm:grid-cols-2 lg:grid-cols-3">
          <NumberField label="People in the fund" name="people" setup={setup} change={change} />
          <NumberField label="Money in the fund, in USDC" name="size" setup={setup} change={change} />
          <Choice name="sizes" legend="How it is spread" showLegend look="dark" options={SIZES} value={setup.sizes} onChange={(sizes) => change({ sizes })} />
          <Slider label="Cash when it starts" name="cash" setup={setup} change={change} unit="%" />
          <Slider label="People who leave in round 1" name="leaving" setup={setup} change={change} unit="%" />
          <Slider label="Of the rest, how many join each round" name="joining" setup={setup} change={change} unit="%" />
          <Slider label="Of those who stay, how many send a blank" name="blanks" setup={setup} change={change} unit="%" />
          <Slider label="Rounds" name="rounds" setup={setup} change={change} />
          <Slider label="Locked money comes back before round" name="unlock" setup={setup} change={change} none="never" />
        </div>
      </details>
      {setup.cash < 25 && (
        <p className="mt-4 max-w-[64ch] text-paper/90">
          The live fund cannot lock its way down to this. New locks must leave a quarter of what it owes in cash, so it gets
          here only after people have been paid out.
        </p>
      )}
    </div>
  )
}

type FieldProps = { label: string; name: keyof typeof LIMITS; setup: Settings; change: (part: Partial<Settings>) => void }

function NumberField({ label, name, setup, change }: FieldProps) {
  const id = useId()
  const [min, max] = LIMITS[name]
  const commit = (input: HTMLInputElement) => {
    const wanted = input.value === '' ? setup[name] : tidy({ ...setup, [name]: Number(input.value) })[name]
    input.value = String(wanted) // what counts, also when a number beyond the limit ends up as the one that was there
    if (wanted !== setup[name]) change({ [name]: wanted })
  }
  return (
    <div>
      <label htmlFor={id} className="font-semibold">{label}</label>
      <input
        key={setup[name]}
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        defaultValue={setup[name]}
        aria-describedby={`${id}-range`}
        onBlur={(event) => commit(event.currentTarget)}
        onKeyDown={(event) => event.key === 'Enter' && commit(event.currentTarget)}
        className={FIELD}
      />
      <p id={`${id}-range`} className="mt-1 text-[0.95rem] text-paper/80">
        {min.toLocaleString('en-US')} to {max.toLocaleString('en-US')}
      </p>
    </div>
  )
}

function Slider({ label, name, setup, change, unit = '', none }: FieldProps & { unit?: string; none?: string }) {
  const [min, max] = LIMITS[name]
  const value = setup[name]
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3 font-semibold">
        {label} <span className="text-xl">{none && value === 0 ? none : `${value}${unit}`}</span>
      </span>
      <input type="range" min={min} max={max} value={value} onChange={(event) => change({ [name]: Number(event.target.value) })} className="mt-1 h-11 w-full cursor-pointer accent-paper" />
    </label>
  )
}
