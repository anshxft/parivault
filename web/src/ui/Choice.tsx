import { cn } from '../lib/utils'

type Props<T extends string> = {
  name: string
  legend: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  look?: 'light' | 'dark'
  showLegend?: boolean
}

/** A row of options where the marker slides to the one you pick. */
export function Choice<T extends string>({ name, legend, options, value, onChange, look = 'light', showLegend = false }: Props<T>) {
  const at = options.findIndex((option) => option.value === value)
  const dark = look === 'dark'
  return (
    <fieldset>
      <legend className={showLegend ? 'mb-2 font-semibold' : 'sr-only'}>{legend}</legend>
      <div className={cn('relative grid rounded-full p-1', dark ? 'bg-deep' : 'bg-ink/10')} style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
        <span
          aria-hidden="true"
          className={cn('absolute inset-y-1 left-1 rounded-full transition-transform duration-250 ease-(--ease-out) motion-reduce:transition-none', dark ? 'bg-paper' : 'bg-ink')}
          style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${at * 100}%)` }}
        />
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'relative flex min-h-11 cursor-pointer items-center justify-center rounded-full px-1 text-center text-[0.95rem] leading-tight font-semibold transition-colors duration-200 has-focus-visible:outline-3 has-focus-visible:outline-offset-2',
              dark ? 'has-focus-visible:outline-paper' : 'has-focus-visible:outline-ink',
              option.value === value && (dark ? 'text-ink' : 'text-paper'),
            )}
          >
            <input type="radio" name={name} className="sr-only" checked={option.value === value} onChange={() => onChange(option.value)} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
