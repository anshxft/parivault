import { useState } from 'react'
import { EXPLORER, FUND, IS_DEPLOYED } from '../addresses'
import { formatUsdc } from '../fund/amount'
import { money, round, share } from '../lib/money'
import { Button } from '../ui/Button'
import { Exact } from '../ui/Exact'
import { Hidden } from '../ui/Hidden'
import { VaultHeader } from '../ui/VaultHeader'
import { AFTER } from '../lib/places'
import { SiteFooter } from '../ui/SiteFooter'
import { SiteNav } from '../ui/SiteNav'
import { Controls } from './Controls'
import { ExitCost } from './ExitCost'
import { Payouts } from './Payouts'
import { costOf, HELD, play, total, type Person, type Setup } from './scenario'
import { WhoSees } from './WhoSees'

const OPENING: Setup = { cash: 1_500, others: 3, choice: 'withdraw' }

/** A shortage anyone can play through. No wallet, no network: the contract's arithmetic on made-up people. */
export default function DemoPage() {
  const [setup, setSetup] = useState(OPENING)
  const [closed, setClosed] = useState(false)
  const people = play(setup)

  const change = (next: Setup) => {
    setSetup(next)
    setClosed(false)
  }

  const moved = people.filter((person) => person.moved).length
  const wanted = Number(total(people.map((person) => person.request)) / 1_000_000n)
  const shortage = wanted === 0 ? 0 : 1 - Math.min(1, setup.cash / wanted)
  const you = people.find((person) => person.isYou)
  const payable = wanted === 0 ? 0 : Math.min(100, (setup.cash / wanted) * 100)

  return (
    <div className="min-h-dvh">
      <SiteNav />
      <VaultHeader label="Simulation without a wallet" bolts={moved} locked={closed}>
        <h1 className="max-w-[12ch] text-[clamp(2.4rem,6vw,5rem)] leading-[0.98]">{shortage > 0 ? 'The fund is short of cash today' : 'The fund has enough cash today'}</h1>
        <p className="mt-5 max-w-[40ch] text-lg leading-relaxed text-paper/90">
          Six people hold {round(HELD)} USDC each, and some want out. Set the cash, make your move and close the round. This is a
          simulation, so nothing here is encrypted or sent.
        </p>
      </VaultHeader>
      <section aria-label="Set the scene" className="on-dark daylight mx-2 rounded-b-[1.75rem] bg-ink text-paper sm:mx-3">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
          <Controls setup={setup} onChange={change}>
            <p className="mt-4 max-w-[40ch] leading-relaxed text-paper/90">
              {moved === 0 ? 'No wallet has moved yet.' : `${moved} of 6 wallets moved. Each one threw a bolt on the door, whichever way its money goes.`}
            </p>
            <Button look="light" className="mt-5 min-h-13 px-6 text-lg" onClick={() => setClosed(true)} disabled={closed}>
              {closed ? 'Round closed' : 'Close the round'}
            </Button>
          </Controls>
          <p role="status" className={closed ? 'mt-10 max-w-[64ch] border-t border-paper/15 pt-8 text-xl leading-relaxed' : undefined}>
            {closed ? summary(people) : ''}
          </p>
          {closed && you && you.request > 0n && (
            <dl className="mt-8 grid gap-x-16 gap-y-6 sm:grid-cols-2">
              <YourPay where="An open queue pays you" amount={you.open.paid} />
              <YourPay where="Parivault pays you" amount={you.fair.paid} />
            </dl>
          )}
        </div>
      </section>

      <main tabIndex={-1} className="mx-auto max-w-7xl px-5 py-16 sm:px-8 md:py-24">
        <h2 className="title">{closed ? '4. Compare the two funds' : 'Before the round closes'}</h2>
        <p className="mt-4 mb-10 max-w-[62ch] text-lg leading-relaxed">
          {closed
            ? 'Every bar is the 1,000 USDC a person started with, and where it is after this round.'
            : 'The same requests, as each fund shows them to everybody else.'}
        </p>
        <div className="grid gap-x-16 gap-y-14 md:grid-cols-2">
          <section aria-labelledby="open">
            <h3 id="open" className="text-2xl font-semibold">
              An open queue
            </h3>
            <p className="mt-2 max-w-[48ch] text-ink/85">
              Requests are public and paid in the order they arrive, until the cash is gone.
            </p>
            {closed ? <Payouts people={people} pick={(person) => person.open} /> : <PublicQueue people={people} />}
          </section>
          <section aria-labelledby="fair">
            <h3 id="fair" className="text-2xl font-semibold">
              Parivault
            </h3>
            <p className="mt-2 max-w-[48ch] text-ink/85">
              Proportional settlement gives everyone the same share of their request. On chain, FHE keeps the requests encrypted.
            </p>
            {closed ? <Payouts people={people} pick={(person) => person.fair} /> : <Moved people={people} />}
          </section>
        </div>
        {closed && <Figures people={people} />}
        {closed && <WhoSees people={people} />}
        {closed && <a href="#lab" className="mt-6 inline-block py-3 font-semibold underline underline-offset-4">Explore recovery over several rounds in the lab</a>}
        <ExitCost key={closed ? payable : 'open'} now={closed && payable > 0 ? payable : undefined} />
        <p className="mt-16 max-w-[70ch] border-t border-ink/20 pt-6 text-ink/85">
          This page runs the contract's arithmetic in your browser on invented people. Payouts assume that everyone collects before the next round closes, which is when
          everyone with money still in the fund earns a part of the exit cost.{' '}
          {IS_DEPLOYED && (
            <a className="underline underline-offset-4" href={`${EXPLORER}/address/${FUND}`}>
              Inspect the fund on BNB testnet
            </a>
          )}
        </p>
      </main>
      <SiteFooter next={AFTER.demo} />
    </div>
  )
}

function YourPay({ where, amount }: { where: string; amount: bigint }) {
  return (
    <div>
      <dt className="font-semibold">{where}</dt>
      <dd className="mt-1 text-[clamp(2.6rem,6vw,4.6rem)] leading-none display">
        {money(amount)} <span className="text-lg font-medium">USDC</span>
      </dd>
    </div>
  )
}

/** Everything the bars show, to the last digit. */
function Figures({ people }: { people: Person[] }) {
  return (
    <section aria-labelledby="figures" className="mt-16">
      <h2 id="figures" className="text-3xl">5. Check the figures</h2>
      <Exact
        columns={['Asked for', 'Queue paid', 'Parivault paid', 'Exit cost', 'Still in Parivault', 'Credited later']}
        rows={people.map((person) => ({
          name: person.name,
          cells: [person.request, person.open.paid, person.fair.paid, costOf(person.fair), person.fair.left, person.fair.credit].map(formatUsdc),
        }))}
        note="In USDC, with all six decimals. The page rounds to the nearest cent. The exit cost includes up to 0.000002 that the contract loses when it rounds down, and it is what later credits are paid from."
      />
    </section>
  )
}

function PublicQueue({ people }: { people: Person[] }) {
  const queue = people.filter((person) => person.request > 0n)
  if (queue.length === 0) return <p className="mt-5 font-medium">Nobody has asked to leave.</p>
  return (
    <ol className="mt-5 divide-y divide-ink/15">
      {queue.map((person, i) => (
        <li key={person.name} className="flex items-baseline justify-between gap-4 py-2.5">
          <span className={person.isYou ? 'font-bold' : 'font-medium'}>
            {i + 1}. {person.name}
          </span>
          <span className="font-semibold">wants {money(person.request)}</span>
        </li>
      ))}
    </ol>
  )
}

/** What the same moment looks like on chain: who moved, and nothing else. */
function Moved({ people }: { people: Person[] }) {
  const moved = people.filter((person) => person.moved)
  if (moved.length === 0) return <p className="mt-5 font-medium">No wallet has moved.</p>
  return (
    <ul className="mt-5 divide-y divide-ink/15">
      {moved.map((person) => (
        <li key={person.name} className="flex items-center justify-between gap-4 py-2.5">
          <span className={person.isYou ? 'font-bold' : 'font-medium'}>{person.name}</span>
          <span className="flex w-36 items-center gap-2 font-semibold">
            moved <Hidden />
          </span>
        </li>
      ))}
    </ul>
  )
}

function summary(people: Person[]): string {
  const leavers = people.filter((person) => person.request > 0n)
  if (leavers.length === 0) return 'Nobody withdrew, so nobody was paid.'
  const full = leavers.filter((person) => person.open.paid === person.request).length
  const nothing = leavers.filter((person) => person.open.paid === 0n).length
  const rest = nothing > 0 ? `, and ${nothing} got nothing` : ''
  if (full === leavers.length) return 'There was enough cash for everyone, so both funds paid in full.'
  const paid = total(leavers.map((p) => p.fair.paid))
  const everyone =
    leavers.length === 1 ? 'the only person leaving' : leavers.length === 2 ? 'both people leaving' : `all ${leavers.length} people leaving`
  if (paid === 0n) return 'There was no cash, so neither fund could pay anyone. The money stays in the fund.'
  return `The open queue paid ${full} of ${leavers.length} in full${rest}. Parivault paid ${everyone} ${share(paid, total(leavers.map((p) => p.request)))} of what they asked for.`
}
