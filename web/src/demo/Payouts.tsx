import { micro, money } from '../lib/money'
import { cn } from '../lib/utils'
import type { Outcome } from './round'
import { costOf, HELD, type Person } from './scenario'

type Props = { people: Person[]; pick: (person: Person) => Outcome }

const width = (part: bigint) => ({ width: `${Number((part * 10_000n) / HELD) / 100}%` })

function standing(asked: bigint, paid: bigint, blank: boolean): string {
  if (asked === 0n) return blank ? 'Sent a blank move' : 'Stayed'
  if (paid === 0n) return 'Paid nothing'
  return paid >= asked ? 'Paid in full' : 'Paid a part'
}

/** One bar per person for the 1,000 they started with: paid out, kept as exit cost, still inside. */
export function Payouts({ people, pick }: Props) {
  const cost = people.some((person) => costOf(pick(person)) >= micro(5_000))
  return (
    <>
      <ul className="mt-6 space-y-4">
        {people.map((person) => {
          const outcome = pick(person)
          const { paid, left, credit } = outcome
          const nothing = person.request > 0n && paid === 0n
          return (
            <li key={person.name}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span>
                  <span className={person.isYou ? 'font-bold' : 'font-medium'}>{person.name}</span>
                  <span className={cn('ml-3', nothing ? 'font-semibold text-alert' : 'text-ink/80')}>{standing(person.request, paid, person.moved)}</span>
                </span>
                <span className="text-right font-semibold">
                  {person.request > 0n ? money(paid) : credit > 0n ? `${money(credit)} later` : money(0n)}
                </span>
              </div>
              <div className="mt-1.5 flex h-3.5 gap-px overflow-hidden rounded-xs" aria-hidden="true">
                <span className="bar-in origin-left bg-cobalt" style={width(paid)} />
                <span className="bar-in origin-left bg-ink" style={width(costOf(outcome))} />
                <span className="bar-in flex-1 origin-left bg-sky" />
              </div>
              <span className="sr-only">
                {costOf(outcome) > 0n && `${money(costOf(outcome))} exit cost, `}
                {money(left)} still in the fund
              </span>
            </li>
          )
        })}
      </ul>
      <ul aria-hidden="true" className="mt-5 flex flex-wrap gap-x-6 gap-y-1">
        <Key color="bg-cobalt">Paid out</Key>
        {cost && <Key color="bg-ink">Exit cost</Key>}
        <Key color="bg-sky">Still in the fund</Key>
      </ul>
    </>
  )
}

function Key({ color, children }: { color: string; children: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className={cn('size-3 rounded-xs', color)} />
      {children}
    </li>
  )
}
