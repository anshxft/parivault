import { Written } from '../motion/Written'
import { useLayoutEffect, useRef, useState } from 'react'
import { EXPLORER, FUND, IS_DEPLOYED } from '../addresses'
import { formatUsdc } from '../fund/amount'
import { micro, money, round as whole, share } from '../lib/money'
import { cn } from '../lib/utils'
import type { System } from '../sim/simulate'
import { Button } from '../ui/Button'
import { PillLink } from '../ui/PillLink'
import { SightTable } from '../ui/SightTable'
import { AFTER } from '../lib/places'
import { SiteFooter } from '../ui/SiteFooter'
import { SiteNav } from '../ui/SiteNav'
import { VaultHeader } from '../ui/VaultHeader'
import { CASH_PERCENT, PART, PEOPLE, play, standing, statement, verdict, wanted, yours, YOURS, type Decision, type Game } from './play'

const CHOICES: { value: Decision; name: string; note: string }[] = [
  { value: 'all', name: 'Take out everything', note: 'You ask for all 100,000.' },
  { value: 'part', name: `Take out ${PART.toLocaleString('en-US')}`, note: 'The rest stays in.' },
  { value: 'stay', name: 'Stay', note: 'You do nothing.' },
  { value: 'blank', name: 'Send a blank move', note: 'You stay, but look like someone who acts.' },
]
const FUNDS: { name: string; system: System; watched: boolean; who: string }[] = [
  { name: 'Open queue', system: 'queue', watched: true, who: 'Pays in the order people came. Requests are public.' },
  { name: 'Public equal shares', system: 'shared', watched: true, who: 'Pays everyone the same share. Requests are public.' },
  { name: 'Parivault', system: 'shared', watched: false, who: 'Pays the same equal share, on encrypted requests.' },
]
const USDC = 1_000_000
type Scene = 'rumour' | 'closed' | 'recovered'

/** One decision under pressure, played on three funds at once. */
export default function ChallengePage() {
  const [attempt, setAttempt] = useState(1)
  const [scene, setScene] = useState<Scene>('rumour')
  const [game, setGame] = useState<Game>()
  const outcome = useRef<HTMLHeadingElement>(null)

  // Focus after React commits the new scene, without stealing focus on first load.
  useLayoutEffect(() => {
    if (scene !== 'rumour' || attempt > 1) outcome.current?.focus()
  }, [scene, attempt])

  const decide = (decision: Decision) => {
    setGame(play(decision, attempt))
    setScene('closed')
  }
  const again = () => {
    setAttempt(attempt + 1)
    setGame(undefined)
    setScene('rumour')
    window.scrollTo(0, 0)
  }
  const moved = game?.result.rounds[0]!.moved.reduce((sum, one) => sum + one, 0) ?? 0

  return (
    <div className="min-h-dvh">
      <SiteNav />
      <VaultHeader label="The bank run challenge" bolts={Math.min(moved, 12)} locked={scene === 'closed'}>
        {scene === 'rumour' || !game ? (
          <>
            <h1 ref={outcome} tabIndex={-1} className="max-w-[13ch] text-[clamp(2.4rem,5.4vw,4.5rem)] leading-[1.05]">Your fund is in trouble. What do you do?</h1>
            <p className="mt-6 text-lg text-paper/90">Your money in it</p>
            <p className="display text-[clamp(2.4rem,5vw,3.75rem)] leading-tight">{whole(micro(YOURS * USDC))} <span className="text-xl tracking-normal">USDC</span></p>
            <p className="mt-2 max-w-[42ch] text-lg leading-relaxed text-paper/90">
              {PEOPLE} other people have money in the same fund, and some of them are starting to leave.
            </p>
            <Liquidity />
            <ul className="mt-7 grid max-w-xl gap-2.5 sm:grid-cols-2">
              {CHOICES.map(({ value, name, note }) => (
                <li key={value}>
                  <button
                    type="button"
                    onClick={() => decide(value)}
                    className="press min-h-20 w-full cursor-pointer rounded-2xl bg-paper px-5 py-3.5 text-left text-ink transition-[background-color,transform] duration-160 ease-(--ease-out) hover:bg-white"
                  >
                    <span className="block text-lg leading-tight font-semibold">{name}</span>
                    <span className="mt-1 block text-[0.95rem] text-ink/80">{note}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-5 w-fit rounded-2xl text-[0.95rem] text-paper/90 md:max-lg:bg-night/80 md:max-lg:px-4 md:max-lg:py-2">A simulation with invented people. No wallet, and nothing is sent.</p>
          </>
        ) : (
          <>
            <h1 ref={outcome} tabIndex={-1} className="max-w-[13ch] text-[clamp(2.4rem,5.4vw,4.5rem)] leading-[1.05] outline-none">
              {scene === 'closed' ? headline(game) : 'The locked money is back'}
            </h1>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-paper/90">
              {scene === 'closed'
                ? verdict(game)
                : 'The lock ended before round two. The queue paid those still waiting. Both proportional funds paid the rest once people asked for it again.'}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              {scene === 'closed' && <Button look="light" className="min-h-13 px-6 text-lg" onClick={() => setScene('recovered')}>See what happens next</Button>}
              {scene === 'recovered' && <Button look="quiet" className="min-h-13 border-paper/50 bg-night/80 px-6 text-lg text-paper" onClick={() => setScene('closed')}>Review first round</Button>}
              <Button look={scene === 'closed' ? 'quiet' : 'light'} className={cn('min-h-13 px-6 text-lg', scene === 'closed' && 'border-paper/50 bg-night/80 text-paper hover:border-paper')} onClick={again}>
                Play again
              </Button>
            </div>
          </>
        )}
      </VaultHeader>
      <main tabIndex={-1} className="mx-auto max-w-7xl px-5 py-14 sm:px-8 md:py-20">
        {game && scene !== 'rumour' ? <Outcome game={game} round={scene === 'closed' ? 0 : 1} /> : <Rules />}
      </main>
      <SiteFooter next={AFTER.challenge} />
    </div>
  )
}

function headline(game: Game): string {
  const asked = wanted(game.decision)
  if (asked === 0) return 'You stayed in'
  const { hand } = yours(game, 0, 'queue')
  return hand >= asked ? 'You were quick enough' : hand === 0 ? 'You were too slow' : 'You nearly made it'
}

/** How much of the fund can be paid today. The reason why the decision is hard. */
function Liquidity() {
  return (
    <div className="mt-6 max-w-xl">
      <div aria-hidden="true" className="flex h-3 gap-0.5 overflow-hidden rounded-xs">
        <span className="bg-bronze" style={{ width: `${CASH_PERCENT}%` }} />
        <span className="flex-1 bg-deep" />
      </div>
      <dl className="mt-2 flex justify-between gap-6 font-semibold">
        <div className="flex gap-2"><dt>Cash today</dt><dd>{CASH_PERCENT}%</dd></div>
        <div className="flex gap-2"><dt>Locked until later</dt><dd>{100 - CASH_PERCENT}%</dd></div>
      </dl>
    </div>
  )
}

function Outcome({ game, round }: { game: Game; round: 0 | 1 }) {
  return (
    <section aria-labelledby="yours">
      <h2 id="yours" className="title max-w-[18ch]">{round === 0 ? 'Your 100,000, after the first day' : 'Your 100,000, in the end'}</h2>
      <p className="mt-5 max-w-[58ch] text-lg leading-relaxed font-medium">{personal(game, round)}</p>
      <Payout game={game} round={round} />
      <div className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-3">
        {FUNDS.map(({ name, system, who }) => {
          const { hand, inside } = yours(game, round, system)
          return (
            <section key={name} aria-label={name} className="border-t-2 border-ink pt-5">
              <h3 className="text-xl font-semibold">{name}</h3>
              <p className="mt-1 max-w-[34ch] text-ink/80 md:min-h-12">{who}</p>
              <p className="mt-4 text-ink/80">Paid to you so far, in USDC</p>
              <p className="display text-[clamp(2.2rem,3.6vw,3.2rem)] leading-tight">{money(micro(hand * USDC))}</p>
              <div aria-hidden="true" key={round} className="mt-3 flex h-3 gap-0.5 overflow-hidden rounded-xs">
                <span className="bar-in origin-left bg-bronze" style={{ width: `${(hand / YOURS) * 100}%` }} />
                <span className="bar-in origin-left bg-sky" style={{ width: `${(inside / YOURS) * 100}%` }} />
              </div>
              <p className="mt-3"><span className="font-semibold">{money(micro(inside * USDC))}</span> still in the fund</p>
              <p className="mt-1 font-semibold">{standing(game, round, system)}</p>
            </section>
          )
        })}
      </div>
      <SideBySide game={game} round={round} />
      {round === 1 && <Recovery />}
      <Receipt game={game} round={round} />
      <div className="mt-16 grid gap-x-16 gap-y-10 border-t border-ink/20 pt-10 md:grid-cols-2">
        <div>
          <h3 className="text-2xl font-semibold tracking-tight">Same payout, different privacy</h3>
          <p className="mt-3 max-w-[54ch] leading-relaxed">
            Encryption does not pay you more. Public equal shares pays the same amount, because both funds give each request in a
            round the same share. What Zama’s fully homomorphic encryption (FHE) adds is that Parivault can calculate that share
            while the requests stay encrypted. Wallet addresses and timing remain public.
          </p>
          <p className="mt-4 max-w-[54ch] leading-relaxed">
            In a shortage, up to about 6.1% of the gross allocation funds later credits for active positions. If locked
            money never came back, equal shares could not bring it back either.
          </p>
        </div>
        <div className="flex flex-col items-start gap-4">
          <h3 className="text-2xl font-semibold tracking-tight">Now check that it is real</h3>
          <p className="max-w-[54ch] leading-relaxed">This page only plays with numbers. The contract that follows the same rules runs on BNB testnet.</p>
          <PillLink href="#proof">Check the evidence</PillLink>
          <ul className="flex flex-wrap gap-x-6 font-medium">
            <li><a className="inline-flex min-h-11 items-center underline underline-offset-4" href="#lab">Change the whole story in the lab</a></li>
            {IS_DEPLOYED && <li><a className="inline-flex min-h-11 items-center underline underline-offset-4" href={`${EXPLORER}/address/${FUND}`}>Inspect the fund on BscScan</a></li>}
          </ul>
        </div>
      </div>
    </section>
  )
}

/** What became of your request in Parivault: the payout first, then where the rest of it went. */
function Payout({ game, round }: { game: Game; round: 0 | 1 }) {
  const s = statement(game, round)
  if (s.requested === 0) return null
  const waiting = s.requested - s.paid - s.cost
  const parts = [
    { name: 'Paid to you', value: s.paid, look: 'bg-bronze' },
    { name: 'Exit cost', value: s.cost, look: 'bg-ink' },
    ...(round === 0 ? [{ name: 'Not paid, still invested', value: waiting, look: 'bg-sky' }] : []),
  ]
  return (
    <div className="mt-9 border-t-2 border-ink pt-5">
      <p className="text-lg">Paid to you by Parivault, in USDC</p>
      <p className="flex flex-wrap items-baseline gap-x-6">
        <span className="display text-[clamp(3rem,9vw,7rem)] leading-none tabular-nums">{money(micro(s.paid))}</span>
        <span className="text-xl font-semibold text-bronze-deep">{share(micro(s.paid), micro(s.requested))} of the {whole(micro(s.requested))} you asked for</span>
      </p>
      <div aria-hidden="true" key={round} className="bar-in mt-6 flex h-6 origin-left gap-0.5 overflow-hidden rounded-xs">
        {parts.map(({ name, value, look }) => value > 0 && <span key={name} className={look} style={{ flexGrow: value / s.requested, flexBasis: 0 }} />)}
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-2">
        {parts.map(({ name, value, look }) => (
          <div key={name}>
            <dt className="flex items-center gap-2"><span aria-hidden="true" className={cn('size-3 rounded-sm', look)} /> {name}</dt>
            <dd className="text-xl font-semibold tabular-nums">{money(micro(value))}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** Your own result in Parivault, in two sentences that add up. */
function personal(game: Game, round: 0 | 1): string {
  const s = statement(game, round)
  const inside = money(micro(s.inside))
  if (s.requested === 0) {
    const credit = s.credits > 0 ? ` ${money(micro(s.credits))} of it was credited from the exit cost of others.` : ''
    return `You asked for nothing. Your position in Parivault is ${inside} USDC.${credit}`
  }
  const cost = money(micro(s.cost))
  const start = `You asked for ${whole(micro(s.requested))} USDC. `
  if (round === 0) return `${start}Parivault paid you ${money(micro(s.net))} after an exit cost of ${cost}. Your remaining position is ${inside} USDC.`
  return `${start}Parivault paid you ${money(micro(s.paid))} over two rounds, after an exit cost of ${cost}. ${s.inside > 0 ? `Your remaining position is ${inside} USDC.` : 'Nothing of yours is left in the fund.'}`
}

/** The same questions put to all three funds. */
function SideBySide({ game, round }: { game: Game; round: 0 | 1 }) {
  const asked = wanted(game.decision)
  const s = statement(game, round)
  const queue = yours(game, round, 'queue')
  const requested = asked > 0 ? whole(micro(s.requested)) : 'Nothing'
  const of = (paid: number) => (asked === 0 ? 'No request' : share(micro(paid), micro(s.requested)))
  const cost = money(micro(s.cost))
  const seen = asked > 0 ? `That you want ${requested}` : game.decision === 'stay' ? 'Nothing' : 'A move of zero'
  const both = <T,>(value: T) => [value, value]
  const rows = [
    { what: 'You asked for', cells: [requested, ...both(requested)] },
    { what: 'Paid to you so far', cells: [money(micro(queue.hand * USDC)), ...both(money(micro(s.paid)))] },
    ...(asked > 0 && round === 0 ? [{ what: 'Your part of the cash, before the exit cost', cells: [of(queue.hand * USDC), ...both(of(s.gross))] }] : []),
    { what: 'Your payout, as a share of your request', cells: [of(queue.hand * USDC), ...both(of(s.paid))] },
    { what: 'Exit cost', cells: ['0.00', ...both(cost)] },
    { what: 'Still in the fund', cells: [money(micro(queue.inside * USDC)), ...both(money(micro(s.inside)))] },
    ...(game.place ? [{ what: 'Your place', cells: [`${game.place} of ${game.leavers}`, ...both('No order')] }] : []),
    { what: 'What others could see', cells: [seen, seen, game.decision === 'stay' ? 'Nothing' : 'That you moved'] },
  ]
  return (
    <section aria-labelledby="side" className="mt-14">
      <h3 id="side" className="text-2xl font-semibold">Side by side</h3>
      <div className="mt-4"><SightTable dense labelledBy="side" viewers={FUNDS.map(({ name }) => name)} rows={rows} /></div>
    </section>
  )
}

/** What had to happen between the first screen and this one. */
function Recovery() {
  return (
    <section aria-labelledby="recovery" className="mt-14">
      <h3 id="recovery" className="text-2xl font-semibold">How the rest was paid</h3>
      <ol className="mt-4 grid gap-x-12 gap-y-5 md:grid-cols-3">
        <li><p className="font-semibold">1. The lock ended</p><p className="mt-1 text-ink/85">The locked money came back as cash. Anyone can return a lock whose time is up.</p></li>
        <li><p className="font-semibold">2. People asked again</p><p className="mt-1 text-ink/85">In both proportional funds the unpaid part had stayed invested, so it had to be asked for again. The open queue kept its line.</p></li>
        <li><p className="font-semibold">3. Everyone was paid</p><p className="mt-1 text-ink/85">There was enough cash for every request, so the second round had no exit cost.</p></li>
      </ol>
    </section>
  )
}

function Rules() {
  return (
    <section aria-labelledby="rules" className="grid gap-x-16 gap-y-8 md:grid-cols-2">
      <h2 id="rules" className="title max-w-[14ch]"><Written>One decision, three funds</Written></h2>
      <p className="max-w-[56ch] text-lg leading-relaxed">
        Whatever you choose happens in three funds at the same time, among the same people. One pays in the order of the line.
        One pays everyone the same share in public. The third is Parivault, which does that on encrypted amounts. How fast you
        are is up to chance, as it would be in a real run.
      </p>
    </section>
  )
}

const exact = (units: number) => formatUsdc(micro(units))

function Receipt({ game, round }: { game: Game; round: 0 | 1 }) {
  const s = statement(game, round)
  const gap = s.start - s.paid - s.inside // in whole millionths, so nothing is lost
  const entries: [string, number][] = [
    ['Initial investment', s.start], ['Requested withdrawal', s.requested],
    ['Gross allocation', s.gross], ['Exit cost', s.cost],
    ['Net payout', s.net], ['Remaining after round one', s.left],
  ]
  if (round === 1) entries.push(['Recovery payout', s.recovery], ['Remaining after recovery', s.inside])
  entries.push(['Accrued credits in position', s.credits], ['Rounding difference', s.rounding])
  return (
    <section aria-labelledby="receipt" className="mt-12 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2 md:gap-14">
      <div>
        <h3 id="receipt" className="text-2xl font-semibold">{round ? 'Final value' : 'Value after settlement'}</h3>
        <p className="mt-2">Simulated round {round + 1} of 2, in USDC</p>
        <p className="display mt-2 text-[clamp(1.8rem,5vw,3.5rem)] leading-tight tabular-nums">{money(micro(s.value))}</p>
        <p className="mt-2">{money(micro(s.paid))} paid + {money(micro(s.inside))} still invested</p>
        <p className="mt-5 max-w-[46ch] leading-relaxed">
          {gap > 0
            ? <>The {money(micro(gap))} difference comes from the {money(micro(s.cost))} exit cost and {money(micro(s.rounding))} in rounding, less any credits.</>
            : gap < 0
              ? <>Your position earned {money(micro(s.credits))} from exit costs on other requests.{s.cost > 0 && ' This more than offset your own cost and rounding.'}</>
              : 'Your entire investment remains in the fund.'}
        </p>
        <p className="mt-3 max-w-[46ch] text-ink/80">Amounts on this page are rounded to the nearest cent. The list beside this keeps all six decimals, so it adds up exactly. Both proportional funds use these figures.</p>
      </div>
      <dl className="divide-y divide-ink/15">
        {entries.map(([label, amount]) => (
          <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2">
            <dt>{label}</dt>
            <dd className="ml-auto font-semibold tabular-nums">{exact(amount)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
