import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock'
import { EyeIcon } from '@phosphor-icons/react/dist/csr/Eye'
import { LockSimpleIcon } from '@phosphor-icons/react/dist/csr/LockSimple'
import { cn } from '../lib/utils'
import { Written } from '../motion/Written'
import { SightTable } from '../ui/SightTable'
import { FACTS, sightOf, type Fact, type Role } from './rules'

const VIEWERS: { role: Role; name: string }[] = [
  { role: 'you', name: 'You' },
  { role: 'council', name: 'The council' },
  { role: 'public', name: 'Everyone' },
]
const LOOKS = {
  open: { Icon: EyeIcon, look: 'bg-bronze text-paper' },
  later: { Icon: ClockIcon, look: 'bg-sky text-ink' },
  hidden: { Icon: LockSimpleIcon, look: 'bg-ink text-paper' },
}

/** The rules of the page in one look: open, open later, or hidden, for the three that matter most. */
export function Glance() {
  return (
    <section aria-labelledby="glance" className="mb-24">
      <h2 id="glance" className="title max-w-[18ch]"><Written>You, the council, everyone</Written></h2>
      <div className="mt-8">
        <SightTable
          dense
          labelledBy="glance"
          viewers={VIEWERS.map(({ name }) => name)}
          rows={FACTS.flatMap((fact) => (fact.short ? [{ what: fact.short, cells: VIEWERS.map(({ role }) => <Sight key={role} fact={fact} role={role} />) }] : []))}
        />
      </div>
      <p className="mt-5 max-w-[66ch] text-lg leading-relaxed">
        This is what each may open directly. In a quiet round the council can work out more than that from the cash left after two closes.
        We found this after the contract went live, and only a new version can remove it.
      </p>
    </section>
  )
}

function Sight({ fact, role }: { fact: Fact; role: Role }) {
  const sight = sightOf(fact, role)
  const { Icon, look } = LOOKS[sight === null ? 'hidden' : fact.when?.[role] ? 'later' : 'open']
  return (
    <span className={cn('flex w-full max-w-44 items-center gap-2 rounded-lg px-2.5 py-2 leading-tight max-md:min-h-14 max-md:flex-col max-md:items-start max-md:gap-1 max-md:text-[0.95rem]', look)}>
      <Icon aria-hidden="true" weight="bold" className="shrink-0" /> {sight ?? 'Hidden'}
    </span>
  )
}
