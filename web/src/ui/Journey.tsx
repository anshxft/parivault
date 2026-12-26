import { cn } from '../lib/utils'

/** The steps of something that takes more than one visit, with the one it is at now. */
export function Journey({ steps, at }: { steps: string[]; at: number }) {
  return (
    <ol className="mt-4 grid grid-cols-2 gap-x-2 gap-y-3 min-[400px]:grid-cols-4 text-[0.95rem]">
      {steps.map((step, i) => (
        <li key={step} aria-current={i === at ? 'step' : undefined} className={cn('border-t-[3px] pt-1.5', i <= at ? 'border-cobalt' : 'border-ink/25 text-ink/75', i === at && 'font-semibold')}>
          {step}
        </li>
      ))}
    </ol>
  )
}
