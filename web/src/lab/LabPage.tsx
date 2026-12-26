import { Written } from '../motion/Written'
import { memo, useMemo, useState } from 'react'
import { PRESETS, type Setup as Settings } from '../sim/crowd'
import { summarise, type Result, type System } from '../sim/simulate'
import { useSimulation } from '../sim/useSimulation'
import { fraction } from '../lib/money'
import { cn } from '../lib/utils'
import { Button } from '../ui/Button'
import { Choice } from '../ui/Choice'
import { PageTop } from '../ui/PageTop'
import { SightTable, type SightRow } from '../ui/SightTable'
import { AFTER } from '../lib/places'
import { SiteFooter } from '../ui/SiteFooter'
import { SiteNav } from '../ui/SiteNav'
import { Waiting } from '../ui/Waiting'
import { PeopleField } from './PeopleField'
import { PositionTrace } from './PositionTrace'
import { Player } from './Player'
import { usePlayer } from './usePlayer'
import { Setup } from './Setup'
import { people } from './steps'

type View = 'got' | 'seen'
const VIEWS: { value: View; label: string }[] = [
  { value: 'got', label: 'What people got so far' },
  { value: 'seen', label: 'What anyone can see' },
]
const FUNDS: { name: string; system: System; encrypted: boolean; rule: string }[] = [
  { name: 'Open queue', system: 'queue', encrypted: false, rule: 'Paid in the order they came, until the cash is gone.' },
  { name: 'Public equal shares', system: 'shared', encrypted: false, rule: 'Collected in rounds. Everyone in a round gets the same share.' },
  { name: 'Parivault', system: 'shared', encrypted: true, rule: 'The same equal shares, on encrypted amounts.' },
]

/** One run on three funds. Rounds make it fair, and encryption keeps it private: the middle fund is there to tell them apart. */
export default function LabPage() {
  const [setup, setSetup] = useState(PRESETS[1]!.setup)
  const { result, setup: shownSetup, busy, failed } = useSimulation(setup)
  return (
    <div className="min-h-dvh">
      <SiteNav />
      <PageTop title="Run on the fund as often as you like">
        <p className="mt-5 max-w-[56ch] text-lg leading-relaxed text-paper/90">
          Simulate the same withdrawals in three funds. Track one investor as cash runs low and locked assets mature.
          All amounts are simulated. Nothing is encrypted or sent to the testnet.
        </p>
        <Setup setup={setup} onChange={setSetup} />
      </PageTop>
      <main tabIndex={-1} aria-busy={busy} className="mx-auto max-w-7xl px-5 py-12 sm:px-8 md:py-16">
        {failed ? (
          <p role="alert" className="text-lg font-medium">The simulation stopped. Reload the page to start it again.</p>
        ) : result && shownSetup ? (
          <Story key={JSON.stringify(shownSetup)} result={result} setup={shownSetup} />
        ) : (
          <div className="min-h-[150vh]"><Waiting>Working out the first story…</Waiting></div>
        )}
      </main>
      <SiteFooter next={AFTER.lab} />
    </div>
  )
}

function Story({ result, setup }: { result: Result; setup: Settings }) {
  const player = usePlayer(result)
  const [view, setView] = useState<View>('got')
  const { step } = player
  const { closed } = step
  const summaries = useMemo(
    () => (closed > 0 ? { queue: summarise(result, closed - 1, 'queue'), shared: summarise(result, closed - 1, 'shared') } : undefined),
    [result, closed],
  )
  return (
    <>
      <Player result={result} player={player} />
      {view === 'got' && <PositionTrace result={result} step={step} />}
      <div className="mt-8 max-w-md">
        <Choice name="view" legend="What the dots show" options={VIEWS} value={view} onChange={setView} />
      </div>
      <div className="mt-8 grid gap-x-12 gap-y-14 md:grid-cols-3">
        {FUNDS.map(({ name, system, encrypted, rule }) => {
          const hidden = encrypted && view === 'seen'
          const summary = summaries?.[system]
          const movers = step.asked > 0 ? result.rounds[step.asked - 1]!.moved.reduce((sum, one) => sum + one, 0) : 0
          const line = hidden
            ? `${movers === 0 ? 'No wallet has' : movers === 1 ? '1 wallet has' : `${movers.toLocaleString('en-US')} wallets have`} moved in this round. Some of them may be blanks.`
            : !summary ? 'Nobody has been paid yet.'
            : summary.full + summary.part + summary.nothing === 0 ? 'Nobody has asked to leave.'
            : `${people(summary.full)} out, ${summary.part.toLocaleString('en-US')} paid a part, ${summary.nothing.toLocaleString('en-US')} paid nothing.`
          return (
            <section key={name} aria-label={name}>
              <h2 className="text-3xl">{name}</h2>
              <p className="mt-2 min-h-12 text-ink/85">{rule}</p>
              <div className="mt-5">
                <PeopleField result={result} closed={step.closed} asked={step.asked} system={system} hidden={hidden} label={`${name}: ${line}`} />
              </div>
              <p className="mt-3 min-h-12 font-semibold">{line}</p>
            </section>
          )
        })}
      </div>
      <Key view={view} />
      <Findings result={result} setup={setup} />
    </>
  )
}

function Key({ view }: { view: View }) {
  const item = 'flex items-center gap-2'
  const dot = 'size-4 rounded-full'
  return (
    <ul className="mt-6 flex flex-wrap gap-x-8 gap-y-2 border-t border-ink/20 pt-4 text-[0.95rem]">
      <li className={item}><span aria-hidden="true" className={cn(dot, 'scale-60 bg-ink/20')} /> Stays</li>
      <li className={item}><span aria-hidden="true" className={cn(dot, 'border-2 border-ink')} /> Asked and has nothing yet</li>
      <li className={item}>
        <span aria-hidden="true" className={cn(dot, 'border-2 border-cobalt bg-[linear-gradient(to_top,var(--color-cobalt)_50%,transparent_50%)]')} /> Has this much of their money
      </li>
      {view === 'seen' && <li className={item}><span aria-hidden="true" className={cn(dot, 'bg-ink')} /> Moved, and that is all you learn</li>}
    </ul>
  )
}

/** Sorts everyone in the fund several times, so it only runs again for another story. */
const Findings = memo(function Findings({ result, setup }: { result: Result; setup: Settings }) {
  const last = result.rounds.length - 1
  const queue = summarise(result, last, 'queue')
  const shared = summarise(result, last, 'shared')
  const firstQueue = summarise(result, 0, 'queue')
  const firstShared = summarise(result, 0, 'shared')
  const row = (what: string, pick: (summary: typeof queue) => string, a = queue, b = shared): SightRow => ({ what, cells: [pick(a), pick(b), pick(b)] })
  const rows = [
    row('After round 1, the first tenth of the line has', (s) => fraction(s.firstTenth), firstQueue, firstShared),
    row('After round 1, the last tenth has', (s) => fraction(s.lastTenth), firstQueue, firstShared),
    row(`After round ${last + 1}, still paid nothing`, (s) => people(s.nothing)),
    { what: 'Others can see who wants out and with how much', cells: ['Yes', 'Yes', 'No'] },
    { what: 'Being faster gets you more', cells: ['Yes', 'No', 'No'] },
  ]
  const save = () => {
    const rounds = result.rounds.map((round, r) => ({
      round: r + 1, asking: round.asking, walletsThatMoved: round.moved.reduce((sum, one) => sum + one, 0), fill: round.fill, pay: round.pay,
      openQueue: summarise(result, r, 'queue'), equalShares: summarise(result, r, 'shared'),
    }))
    const text = JSON.stringify({ what: 'Simulation with invented people. Not on-chain data.', settings: setup, rounds }, null, 2)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    link.download = 'parivault-simulation.json'
    link.click()
    URL.revokeObjectURL(link.href)
  }
  return (
    <section aria-labelledby="findings" className="mt-24">
      <h2 id="findings" className="title max-w-[18ch]"><Written>What each part is good for</Written></h2>
      <p className="mt-5 max-w-[62ch] text-lg leading-relaxed">
        Proportional settlement gives everyone the same share of their request within a round. FHE lets Parivault
        calculate that share while keeping individual requests encrypted. Wallet addresses and timing remain public.
      </p>
      <div className="mt-8">
        <SightTable labelledBy="findings" viewers={FUNDS.map(({ name }) => name)} rows={rows} />
      </div>
      <Button look="quiet" className="mt-6" onClick={save}>Save these results</Button>
      <div className="mt-16 grid gap-x-16 gap-y-10 md:grid-cols-2">
        <div>
          <h3 className="text-xl font-semibold">What this leaves out</h3>
          <ul className="mt-4 grid max-w-[56ch] list-disc gap-3 pl-5 leading-relaxed marker:text-cobalt">
            <li>The people do the same in all three funds. Whether fear spreads less when nobody can watch is a hope, not something this shows.</li>
            <li>Shares are equal within a round. If locked money never comes back, people who ask in a later round find less, here as anywhere.</li>
            <li>In a short round, up to about 6.1% of the gross payout is set aside for later credits.</li>
            <li>There is no interest, no fees for transactions, and everyone collects as soon as they can.</li>
          </ul>
        </div>
        <div>
          <h3 className="text-xl font-semibold">Why you can trust the sums</h3>
          <p className="mt-4 max-w-[56ch] leading-relaxed">
            The page runs the contract's arithmetic step by step. Ten stories over several rounds are played on the encrypted
            contract as well, in a local test, and every ratio, payout and position has to agree to the last unit. The queue is
            our own model of a usual fund.
          </p>
        </div>
      </div>
    </section>
  )
})
