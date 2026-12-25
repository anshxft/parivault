import { useState } from 'react'
import { EXPLORER, FUND, IS_DEPLOYED } from '../addresses'
import { formatUsdc } from '../fund/amount'
import { Button } from '../ui/Button'
import { Hidden } from '../ui/Hidden'
import { VaultHeader } from '../ui/VaultHeader'
import { SiteFooter } from '../ui/SiteFooter'
import { SiteNav } from '../ui/SiteNav'
import { Controls } from './Controls'
import { ExitCost } from './ExitCost'
import { Payouts } from './Payouts'
import { HELD, play, total, type Person, type Setup } from './scenario'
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

  return (
    <div className="graph min-h-dvh">
      <SiteNav />
      <VaultHeader label="Simulation without a wallet" bolts={moved} locked={closed}>
        <h1 className="max-w-[12ch] text-[clamp(2.4rem,6vw,5rem)] leading-[0.98]">{shortage > 0 ? 'The fund is short of cash today' : 'The fund has enough cash today'}</h1>
        <p className="mt-5 max-w-[40ch] text-lg leading-relaxed text-paper/90">
          Six people hold {formatUsdc(HELD).replace('.00', '')} USDC each. The cash slider sets how much is available. Every
          wallet that moves throws one bolt on the door, whichever way its money goes.
        </p>
      </VaultHeader>
      <section data-dark aria-label="Set the scene" className="on-dark mx-2 rounded-b-[1.75rem] bg-ink text-paper sm:mx-3">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
          <Controls setup={setup} onChange={change} />
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button look="light" className="min-h-13 px-6 text-lg" onClick={() => setClosed(true)} disabled={closed}>
              Close the round
            </Button>
            <p role="status" className="max-w-[64ch] text-lg text-paper/90">
              {closed ? summary(people) : ''}
            </p>
          </div>
          {closed && you && you.request > 0n && (
            <dl className="mt-8 grid gap-x-16 gap-y-6 border-t border-paper/15 pt-8 sm:grid-cols-2">
              <YourPay where="An open queue pays you" amount={you.open.paid} />
              <YourPay where="Parivault pays you" amount={you.fair.paid} />
            </dl>
          )}
        </div>
      </section>

      <main tabIndex={-1} className="mx-auto max-w-7xl px-5 py-16 sm:px-8 md:py-24">
        <div className="grid gap-x-16 gap-y-14 md:grid-cols-2">
          <section aria-labelledby="open">
            <h2 id="open" className="text-3xl">
              An open queue
            </h2>
            <p className="mt-2 max-w-[48ch] text-ink/85">
              Requests are public and paid in the order they arrive, until the cash is gone.
            </p>
            {closed ? <Payouts people={people} pick={(person) => person.open} /> : <PublicQueue people={people} />}
          </section>
          <section aria-labelledby="fair">
            <h2 id="fair" className="text-3xl">
              Parivault
            </h2>
            <p className="mt-2 max-w-[48ch] text-ink/85">
              Proportional settlement gives everyone the same share of their request. On chain, FHE keeps the requests encrypted.
            </p>
            {closed ? <Payouts people={people} pick={(person) => person.fair} /> : <Moved people={people} />}
          </section>
        </div>
        {closed && <WhoSees people={people} />}
        {closed && <a href="#lab" className="mt-6 inline-block py-3 font-semibold underline underline-offset-4">Explore recovery over several rounds in the lab</a>}
        <ExitCost />
        <p className="mt-16 max-w-[70ch] border-t border-ink/20 pt-6 text-ink/85">
          This page is a simulation. It runs the contract's arithmetic in your browser on invented people, so nothing here
          is encrypted or sent. Payouts assume that everyone collects before the next round closes, which is when
          everyone with money still in the fund earns a part of the exit cost.{' '}
          {IS_DEPLOYED && (
            <a className="underline underline-offset-4" href={`${EXPLORER}/address/${FUND}`}>
              Inspect the fund on BNB testnet
            </a>
          )}
        </p>
      </main>
      <SiteFooter onDemo />
    </div>
  )
}

function YourPay({ where, amount }: { where: string; amount: bigint }) {
  return (
    <div>
      <dt className="font-semibold">{where}</dt>
      <dd className="mt-1 text-[clamp(2.6rem,6vw,4.6rem)] leading-none display">
        {formatUsdc(amount)} <span className="text-lg font-medium">USDC</span>
      </dd>
    </div>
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
          <span className="font-semibold">wants {formatUsdc(person.request)}</span>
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
  const percent = Number((total(leavers.map((p) => p.fair.paid)) * 1000n) / total(leavers.map((p) => p.request))) / 10
  const everyone =
    leavers.length === 1 ? 'the only person leaving' : leavers.length === 2 ? 'both people leaving' : `all ${leavers.length} people leaving`
  if (percent === 0) return 'There was no cash, so neither fund could pay anyone. The money stays in the fund.'
  return `The open queue paid ${full} of ${leavers.length} in full${rest}. Parivault paid ${everyone} ${percent}% of what they asked for.`
}
