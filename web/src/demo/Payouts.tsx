import { formatUsdc } from '../fund/amount'
import { cn } from '../lib/utils'
import type { Outcome } from './round'
import { HELD, type Person } from './scenario'

type Props = { people: Person[]; pick: (person: Person) => Outcome }

/** One bar per person: solid is money in hand, the rest is still inside the fund. */
export function Payouts({ people, pick }: Props) {
  return (
    <ul className="mt-5 space-y-3">
      {people.map((person) => {
        const { paid, left, credit } = pick(person)
        const asked = person.request > 0n
        return (
          <li key={person.name}>
            <div className="flex items-baseline justify-between gap-4">
              <span className={cn(person.isYou ? 'font-bold' : 'font-medium')}>{person.name}</span>
              <span className={cn('text-right', asked && paid === 0n && 'font-semibold text-alert')}>
                {asked ? `${formatUsdc(paid)} paid` : credit > 0n ? `stayed, earns ${formatUsdc(credit)}` : 'stayed'}
              </span>
            </div>
            <div className="mt-1 h-3 overflow-hidden rounded-xs bg-ink/12" aria-hidden="true">
              <div className="bar-in h-full origin-left bg-ink" style={{ width: `${Number((paid * 1000n) / HELD) / 10}%` }} />
            </div>
            <span className="sr-only">{formatUsdc(left)} still in the fund</span>
          </li>
        )
      })}
    </ul>
  )
}
