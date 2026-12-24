import { EXPLORER, FUND, IS_DEPLOYED } from '../addresses'
import { explain } from '../fund/errors'
import { useFund } from '../fund/useFund'
import { useLedger, type Ledger } from '../fund/useLedger'
import { Providers } from '../Providers'
import { SiteFooter } from '../ui/SiteFooter'
import { SiteNav } from '../ui/SiteNav'
import { VaultHeader } from '../ui/VaultHeader'
import { RoundProof } from './RoundProof'
import { SourceProof } from './SourceProof'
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
  const { ledger, error: ledgerError } = useLedger(state?.round ?? 0n)
  const problem = error ?? ledgerError
  return (
    <div className="min-h-dvh">
      <SiteNav />
      <VaultHeader label="Check the fund" bolts={ledger?.rounds[0]?.crowd ?? 0} locked>
        <h1 className="max-w-[11ch] text-[clamp(2.4rem,6vw,5rem)] leading-[0.98]">Check the fund yourself</h1>
        <p className="mt-5 max-w-[38ch] text-lg leading-relaxed text-paper/90">
          You need no wallet here. The answers come straight from BNB testnet, Zama and Sourcify while you watch.
        </p>
      </VaultHeader>
      <main tabIndex={-1} className="mx-auto max-w-7xl px-5 py-16 sm:px-8 md:py-24">
        <section aria-labelledby="rounds">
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
            <Rounds ledger={ledger} minCrowd={state.minCrowd} open={state.round} />
          ) : (
            <p role="status" className="mt-10 text-lg font-medium">
              {problem ? `The fund could not be read. ${explain(problem)}` : 'Reading the fund…'}
            </p>
          )}
        </section>
        <SourceProof />
        <TryItYourself />
      </main>
      <SiteFooter />
    </div>
  )
}

function Rounds({ ledger, minCrowd, open }: { ledger: Ledger; minCrowd: number; open: bigint }) {
  if (open === 0n) return <p className="mt-10 text-lg font-medium">No round has closed yet.</p>
  return (
    <>
      <ul className="mt-10 grid gap-3 sm:gap-5">
        {ledger.rounds.map((round) => (
          <RoundProof key={String(round.id)} round={round} minCrowd={minCrowd} />
        ))}
      </ul>
      <p className="mt-5 max-w-[70ch] text-ink/85">
        {open > BigInt(ledger.rounds.length) && 'These are the latest rounds. '}
        Round {String(open + 1n)} is open now. Older entries are in{' '}
        <a className="underline underline-offset-4" href={`${EXPLORER}/address/${FUND}#events`}>
          the contract's public log
        </a>
        .
      </p>
    </>
  )
}
