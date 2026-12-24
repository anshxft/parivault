import { formatUsdc } from '../fund/amount'
import { SightTable, type SightRow } from '../ui/SightTable'
import { MIN_CROWD, total, type Person } from './scenario'

const VISIBLE = 'Visible'

/** What the round gave away, to whom. The same rules the contract enforces. */
export function WhoSees({ people }: { people: Person[] }) {
  const you = people.find((person) => person.isYou)!
  const leavers = people.filter((person) => person.request > 0n)
  const moved = people.filter((person) => person.moved)
  const neighbour = leavers.find((person) => !person.isYou)
  const open = leavers.length >= MIN_CROWD
  const requested = formatUsdc(open ? total(leavers.map((person) => person.request)) : 0n)
  const later = open ? `${requested}, after a delay` : 'Shows 0.00'

  const rows: SightRow[] = [
    { what: 'Wallets that moved', cells: [moved.length, moved.length, moved.length] },
    { what: 'Whether you deposited, withdrew or sent a blank', cells: [null, null, you.moved ? VISIBLE : 'You did nothing'] },
    ...(neighbour ? [{ what: `${neighbour.name}'s amount`, cells: [null, null, null] }] : []),
    { what: 'Your amounts', cells: [null, null, VISIBLE] },
    { what: 'Total asked for in the round', cells: [later, open ? requested : 'Shows 0.00', later] },
    { what: 'Whether the fund holds what it owes', cells: [VISIBLE, VISIBLE, VISIBLE] },
  ]
  return (
    <section aria-labelledby="who" className="mt-24">
      <h2 id="who" className="text-3xl">
        Who could see what in this round
      </h2>
      <div className="mt-6">
        <SightTable labelledBy="who" viewers={['Anyone on the internet', 'The fund manager', 'You']} rows={rows} />
      </div>
      {!open && (
        <p className="mt-4 max-w-[62ch]">
          Fewer than {MIN_CROWD} people withdrew, so the contract publishes zero in place of the total. Otherwise the
          total would give away one person's amount.
        </p>
      )}
    </section>
  )
}
