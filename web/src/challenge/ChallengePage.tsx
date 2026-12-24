import { useRef, useState } from 'react'
import { IS_DEPLOYED } from '../addresses'
import { cn } from '../lib/utils'
import type { System } from '../sim/simulate'
import { Button } from '../ui/Button'
import { Hidden } from '../ui/Hidden'
import { PillLink } from '../ui/PillLink'
import { SiteFooter } from '../ui/SiteFooter'
import { SiteNav } from '../ui/SiteNav'
import { VaultHeader } from '../ui/VaultHeader'
import { PART, play, verdict, wanted, yours, YOURS, type Decision, type Game } from './play'

const CHOICES: { value: Decision; name: string; note: string }[] = [
  { value: 'all', name: 'Take out everything', note: 'You ask for all 100,000.' },
  { value: 'part', name: `Take out ${PART.toLocaleString('en-US')}`, note: 'The rest stays in.' },
  { value: 'stay', name: 'Stay', note: 'You do nothing.' },
  { value: 'blank', name: 'Send a blank move', note: 'You stay, but look like someone who acts.' },
]
const FUNDS: { name: string; system: System; watched: boolean; who: string }[] = [
  { name: 'Open queue', system: 'queue', watched: true, who: 'Others saw what you did, as you did it.' },
  { name: 'Public equal shares', system: 'shared', watched: true, who: 'The same payout, but others saw what you did.' },
  { name: 'Parivault', system: 'shared', watched: false, who: 'Others saw at most that your wallet moved.' },
]
type Scene = 'rumour' | 'closed' | 'recovered'

/** One decision under pressure, played on three funds at once. */
export default function ChallengePage() {
  const [attempt, setAttempt] = useState(1)
  const [scene, setScene] = useState<Scene>('rumour')
  const [game, setGame] = useState<Game>()
  const outcome = useRef<HTMLHeadingElement>(null)

  const decide = (decision: Decision) => {
    setGame(play(decision, attempt))
    setScene('closed')
    // The buttons that were pressed are gone now, so the reader is taken to what came of it.
    requestAnimationFrame(() => outcome.current?.focus())
  }
  const again = () => {
    setAttempt(attempt + 1)
    setGame(undefined)
    setScene('rumour')
    window.scrollTo(0, 0)
  }
  const moved = game?.result.rounds[0]!.moved.reduce((sum, one) => sum + one, 0) ?? 0

  return (
    <div className="graph min-h-dvh">
      <SiteNav />
      <VaultHeader label="The bank run challenge" bolts={Math.min(moved, 12)} locked={scene === 'closed'}>
        {scene === 'rumour' || !game ? (
          <>
            <h1 className="max-w-[13ch] text-[clamp(2.4rem,6vw,5rem)] leading-[0.98]">Your fund is in trouble. What do you do?</h1>
            <p className="mt-5 max-w-[42ch] text-lg leading-relaxed text-paper/90">
              You have 100,000 USDC in a fund with 40 other people. Only about a third of the money is cash today. The rest is
              locked, and people are starting to leave.
            </p>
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
            <p className="mt-5 w-fit rounded-2xl text-[0.95rem] text-paper/90 max-lg:bg-night/80 max-lg:px-4 max-lg:py-2">A simulation with invented people. No wallet, and nothing is sent.</p>
          </>
        ) : (
          <>
            <h1 ref={outcome} tabIndex={-1} className="max-w-[13ch] text-[clamp(2.4rem,6vw,5rem)] leading-[0.98] outline-none">
              {scene === 'closed' ? headline(game) : 'The locked money is back'}
            </h1>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-paper/90">
              {scene === 'closed'
                ? verdict(game)
                : 'A round later there is enough for everyone who was still waiting. The panic was about the clock, not about the money.'}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              {scene === 'closed' && <Button look="light" className="min-h-13 px-6 text-lg" onClick={() => setScene('recovered')}>See what happens next</Button>}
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
      <SiteFooter onDemo />
    </div>
  )
}

function headline(game: Game): string {
  const asked = wanted(game.decision)
  if (asked === 0) return 'You stayed in'
  const { hand } = yours(game, 0, 'queue')
  return hand >= asked ? 'You were quick enough' : hand === 0 ? 'You were too slow' : 'You nearly made it'
}

const usdc = (amount: number) => Math.floor(amount).toLocaleString('en-US')

function Outcome({ game, round }: { game: Game; round: 0 | 1 }) {
  const asked = wanted(game.decision)
  return (
    <section aria-labelledby="yours">
      <h2 id="yours" className="title max-w-[18ch]">{round === 0 ? 'Your 100,000, after the first day' : 'Your 100,000, in the end'}</h2>
      <div className="mt-10 grid gap-x-12 gap-y-12 md:grid-cols-3">
        {FUNDS.map(({ name, system, watched, who }) => {
          const { hand, inside } = yours(game, round, system)
          return (
            <section key={name} aria-label={name} className="border-t-2 border-ink pt-5">
              <h3 className="text-xl font-semibold">{name}</h3>
              <p className="mt-4 text-ink/80">In your hand</p>
              <p className="display text-[clamp(2.4rem,4.4vw,3.8rem)] leading-none">{usdc(hand)}</p>
              <div aria-hidden="true" className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-xs">
                <span className="bar-in origin-left bg-emerald" style={{ width: `${(hand / YOURS) * 100}%` }} />
                <span className="bar-in origin-left bg-sage" style={{ width: `${(inside / YOURS) * 100}%` }} />
              </div>
              <p className="mt-3"><span className="font-semibold">{usdc(inside)}</span> still in the fund</p>
              <p className="mt-5 flex items-center gap-3">
                <span>Others see</span>
                {watched ? <span className="font-semibold">{asked > 0 ? `you want ${usdc(asked)}` : 'that you stayed'}</span> : <span className="w-24"><Hidden /></span>}
              </p>
              <p className="mt-2 max-w-[34ch] text-ink/80">{who}</p>
            </section>
          )
        })}
      </div>
      <div className="mt-16 grid gap-x-16 gap-y-10 border-t border-ink/20 pt-10 md:grid-cols-2">
        <div>
          <h3 className="text-2xl font-semibold tracking-tight">Why the middle one is here</h3>
          <p className="mt-3 max-w-[54ch] leading-relaxed">
            Equal shares make it pointless to be first, and a public fund could offer them too. But there everyone watches who
            leaves and with how much, which is how a rumour turns into a run. Parivault pays the same and shows none of it.
          </p>
          <p className="mt-4 max-w-[54ch] leading-relaxed">
            The first withdrawal costs a little in a shortage: up to 6% of the payout goes to the people who stay. And if locked
            money never came back, equal shares could not bring it back either.
          </p>
        </div>
        <div className="flex flex-col items-start gap-4">
          <h3 className="text-2xl font-semibold tracking-tight">Now check that it is real</h3>
          <p className="max-w-[54ch] leading-relaxed">This page only plays with numbers. The contract that follows the same rules runs on BNB testnet.</p>
          {IS_DEPLOYED && <PillLink href="#proof">Check it on the chain</PillLink>}
          <PillLink href="#lab">Change the whole story</PillLink>
        </div>
      </div>
    </section>
  )
}

function Rules() {
  return (
    <section aria-labelledby="rules" className="grid gap-x-16 gap-y-8 md:grid-cols-2">
      <h2 id="rules" className="title max-w-[14ch]">One decision, three funds</h2>
      <p className="max-w-[56ch] text-lg leading-relaxed">
        Whatever you choose happens in three funds at the same time, among the same people. One pays in the order of the line.
        One pays everyone the same share in public. The third is Parivault, which does that on encrypted amounts. How fast you
        are is up to chance, as it would be in a real run.
      </p>
    </section>
  )
}
