import { Written } from '../motion/Written'
import { useEffect, useState } from 'react'
import { EXPLORER, FUND, IS_DEPLOYED } from '../addresses'
import { explain } from '../fund/errors'
import { useFund } from '../fund/useFund'
import { SHOWN, useLedger, type PastRound } from '../fund/useLedger'
import { Providers } from '../Providers'
import { Button } from '../ui/Button'
import { Waiting } from '../ui/Waiting'
import { Costs } from './Costs'
import { Evidence } from './Evidence'
import { PublicRun } from './PublicRun'
import { RoundProof } from './RoundProof'
import { SourceProof } from './SourceProof'
import { StatusList } from './StatusList'
import { TryItYourself } from './TryItYourself'

type ChecksProps = { onCrowd: (crowd: number) => void }

/** The part that talks to the chain. A download of its own, so that the page can open before it. */
export default function Checks(props: ChecksProps) {
  return (
    <Providers>
      <Answers {...props} />
    </Providers>
  )
}

function Answers({ onCrowd }: ChecksProps) {
  const { state, error } = useFund()
  const [skip, setSkip] = useState(0n)
  const { ledger: newest, error: newestError } = useLedger(state?.round)
  const { ledger, error: ledgerError } = useLedger(state?.round, skip)
  const problem = error ?? ledgerError
  const crowd = newest?.rounds?.[0]?.crowd ?? 0
  useEffect(() => onCrowd(crowd), [crowd, onCrowd])
  return (
    <>
      <Contents />
      <section aria-labelledby="now">
        <h2 id="now" className="title max-w-[18ch]"><Written>Right now</Written></h2>
        <p className="mt-5 max-w-[60ch] text-lg leading-relaxed">
          These answers come live from BNB testnet, Sourcify, Zama and the keeper. Each one is asked for on its own, so one that
          fails does not hide the others.
        </p>
        <StatusList ledger={newest} failed={Boolean(error ?? newestError)} minCrowd={state?.minCrowd ?? 0} />
      </section>
      <section aria-labelledby="rounds" className="mt-24 md:mt-32">
        <h2 id="rounds" className="title scroll-mt-28 max-w-[18ch]"><Written>
          Did the fund hold what it owed?
        </Written></h2>
        <p className="mt-5 max-w-[60ch] text-lg leading-relaxed">
          Each time a round closes, the contract compares its cash and locks with everything it owes. It does so on
          encrypted numbers and publishes only a yes or a no.
        </p>
        {!IS_DEPLOYED ? (
          <p className="mt-10 text-lg font-medium">No fund address is set for this build.</p>
        ) : state && ledger?.rounds ? (
          <Rounds rounds={ledger.rounds} minCrowd={state.minCrowd} open={state.round} skip={skip} onSkip={setSkip} />
        ) : problem ? (
          <p role="status" className="mt-10 text-lg font-medium">The fund could not be read. {explain(problem)}</p>
        ) : (
          <div className="mt-10"><Waiting rows={4}>Reading the fund…</Waiting></div>
        )}
      </section>
      <PublicRun />
      <SourceProof />
      <Costs />
      <Evidence />
      <TryItYourself />
    </>
  )
}

const PARTS = [
  { id: 'now', name: 'Right now' },
  { id: 'rounds', name: 'Closed rounds' },
  { id: 'public-run', name: 'Recorded run' },
  { id: 'source', name: 'Source code' },
  { id: 'costs', name: 'Encryption limits' },
  { id: 'evidence', name: 'Files' },
  { id: 'limits', name: 'What it does not prove' },
]

/** Jumps within the page. Buttons, because an address after # belongs to a page of its own here. */
function Contents() {
  const go = (id: string) => {
    const heading = document.getElementById(id)
    if (!heading) return
    heading.tabIndex = -1
    heading.style.scrollMarginTop = '7rem'
    heading.focus({ preventScroll: true })
    heading.scrollIntoView()
  }
  return (
    <nav aria-label="On this page" className="mb-14 flex flex-wrap gap-2">
      {PARTS.map(({ id, name }) => (
        <button key={id} type="button" onClick={() => go(id)} className="press min-h-11 cursor-pointer rounded-full border border-ink/25 px-4 font-medium transition-[border-color,transform] duration-160 hover:border-ink">
          {name}
        </button>
      ))}
    </nav>
  )
}

type RoundsProps = { rounds: PastRound[]; minCrowd: number; open: bigint; skip: bigint; onSkip: (skip: bigint) => void }

function Rounds({ rounds, minCrowd, open, skip, onSkip }: RoundsProps) {
  const page = BigInt(SHOWN)
  if (open === 0n) return <p className="mt-10 text-lg font-medium">No round has closed yet.</p>
  return (
    <>
      <ul className="mt-10 grid gap-3 sm:gap-5">
        {rounds.map((round) => (
          <RoundProof key={String(round.id)} round={round} minCrowd={minCrowd} />
        ))}
      </ul>
      {open > page && (
        <div className="mt-5 flex gap-3">
          <Button look="quiet" disabled={skip === 0n} onClick={() => onSkip(skip - page)}>Newer rounds</Button>
          <Button look="quiet" disabled={skip + page >= open} onClick={() => onSkip(skip + page)}>Older rounds</Button>
        </div>
      )}
      <p className="mt-5 max-w-[70ch] text-ink/85">
        Round {String(open + 1n)} is open now. Everything that ever happened is in{' '}
        <a className="underline underline-offset-4" href={`${EXPLORER}/address/${FUND}#events`}>
          the contract's public log
        </a>
        .
      </p>
    </>
  )
}
