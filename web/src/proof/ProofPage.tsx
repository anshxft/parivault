import { useState } from 'react'
import { EXPLORER, FUND, IS_DEPLOYED } from '../addresses'
import { explain } from '../fund/errors'
import { useFund } from '../fund/useFund'
import { SHOWN, useLedger, type Ledger } from '../fund/useLedger'
import { Button } from '../ui/Button'
import { Providers } from '../Providers'
import { SiteFooter } from '../ui/SiteFooter'
import { SiteNav } from '../ui/SiteNav'
import { VaultHeader } from '../ui/VaultHeader'
import { Costs } from './Costs'
import { Evidence } from './Evidence'
import { RoundProof } from './RoundProof'
import { SourceProof } from './SourceProof'
import { StatusList } from './StatusList'
import { TryItYourself } from './TryItYourself'

/** Everything a stranger can check about the live fund, without a wallet. */
export default function ProofPage() {
  return (
    <Providers>
      <Proof />
    </Providers>
  )
}

function Proof() {
  const { state, error } = useFund()
  const [skip, setSkip] = useState(0n)
  const { ledger: newest } = useLedger(state?.round ?? 0n)
  const { ledger, error: ledgerError } = useLedger(state?.round ?? 0n, skip)
  const problem = error ?? ledgerError
  return (
    <div className="min-h-dvh">
      <SiteNav />
      <VaultHeader label="Check the fund" bolts={newest?.rounds[0]?.crowd ?? 0} locked>
        <h1 className="max-w-[11ch] text-[clamp(2.4rem,6vw,5rem)] leading-[0.98]">Check the fund yourself</h1>
        <p className="mt-5 max-w-[38ch] text-lg leading-relaxed text-paper/90">
          You need no wallet here. The answers come straight from BNB testnet, Zama, Sourcify and GitHub while you watch.
        </p>
      </VaultHeader>
      <main tabIndex={-1} className="mx-auto max-w-7xl px-5 py-16 sm:px-8 md:py-24">
        <section aria-labelledby="now">
          <h2 id="now" className="title max-w-[18ch]">Right now</h2>
          <StatusList ledger={newest} minCrowd={state?.minCrowd ?? 0} />
        </section>
        <section aria-labelledby="rounds" className="mt-24 md:mt-32">
          <h2 id="rounds" className="title scroll-mt-28 max-w-[18ch]">
            Did the fund hold what it owed?
          </h2>
          <p className="mt-5 max-w-[60ch] text-lg leading-relaxed">
            Each time a round closes, the contract compares its cash and locks with everything it owes. It does so on
            encrypted numbers and publishes only a yes or a no.
          </p>
          {!IS_DEPLOYED ? (
            <p className="mt-10 text-lg font-medium">No fund address is set for this build.</p>
          ) : state && ledger ? (
            <Rounds ledger={ledger} minCrowd={state.minCrowd} open={state.round} skip={skip} onSkip={setSkip} />
          ) : (
            <p role="status" className="mt-10 text-lg font-medium">
              {problem ? `The fund could not be read. ${explain(problem)}` : 'Reading the fund…'}
            </p>
          )}
        </section>
        <SourceProof />
        <Costs />
        <Evidence />
        <TryItYourself />
      </main>
      <SiteFooter />
    </div>
  )
}

type RoundsProps = { ledger: Ledger; minCrowd: number; open: bigint; skip: bigint; onSkip: (skip: bigint) => void }

function Rounds({ ledger, minCrowd, open, skip, onSkip }: RoundsProps) {
  const page = BigInt(SHOWN)
  if (open === 0n) return <p className="mt-10 text-lg font-medium">No round has closed yet.</p>
  return (
    <>
      <ul className="mt-10 grid gap-3 sm:gap-5">
        {ledger.rounds.map((round) => (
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
