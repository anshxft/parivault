import { EXPLORER, FUND, IS_DEPLOYED } from '../addresses'
import { useEvidence, type EvidenceIndex, type Kind, type Story } from './useEvidence'

const KINDS: { value: Kind; name: string; what: string }[] = [
  { value: 'on-chain', name: 'On BNB testnet', what: 'Anyone can look these up without us.' },
  { value: 'fork test', name: 'On a copy of BNB testnet', what: 'Real contracts, but nothing was sent to the network.' },
  { value: 'local test', name: 'In our own tests', what: 'They show what we checked. They are not proof of anything we did not think of. You can run them yourself.' },
  { value: 'simulation', name: 'Simulated', what: 'Invented people and play money.' },
]
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

/** Every file behind the claims on this site, sorted by how much it proves. */
export function Evidence() {
  const { data, isError } = useEvidence<EvidenceIndex>('index.json')
  const story = data?.files.find(({ file }) => file === 'testnet-run.json')
  return (
    <section aria-labelledby="evidence" className="mt-24 md:mt-32">
      <h2 id="evidence" className="title max-w-[18ch]">What we can show you</h2>
      {!data ? (
        <p role="status" className="mt-8 text-lg font-medium">{isError ? 'The list could not be loaded.' : 'Loading the list…'}</p>
      ) : (
        <>
          <p className="mt-5 max-w-[62ch] text-lg leading-relaxed">
            Files from the repository, last made on {day.format(new Date(data.generatedAt))}. They are sorted by where they come
            from, because a test on our computer proves less than a transaction on a public chain.
          </p>
          {story?.status === 'ready' ? <Receipts checksum={story.sha256} /> : (
            <p role="status" className="mt-7 border-l-2 border-ink/40 pl-4">
              <strong>Settlement and recovery receipts pending.</strong> No public shortage run is included in this snapshot.
            </p>
          )}
          <div className="mt-10 grid gap-y-12">
            {KINDS.map(({ value, name, what }) => {
              const files = data.files.filter(({ kind }) => kind === value)
              if (files.length === 0) return null
              return (
                <section key={value} aria-label={name} className="grid gap-x-16 gap-y-4 border-t-2 border-ink pt-5 md:grid-cols-[1fr_2fr]">
                  <div>
                    <h3 className="text-xl font-semibold">{name}</h3>
                    <p className="mt-1 max-w-[34ch] text-ink/85">{what}</p>
                  </div>
                  <ul className="divide-y divide-ink/15">
                    {files.map(({ file, title, what: about, status }) => (
                      <li key={file} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 py-3 first:pt-0">
                        <span className="max-w-[48ch]"><span className="block font-semibold">{title}</span>{about}</span>
                        {status === 'ready' ? (
                          <a href={`/evidence/${file}`} aria-label={`Download ${title}`} download={`parivault-${file}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Download</a>
                        ) : (
                          <span className="text-ink/80">Not done yet</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}

function Receipts({ checksum }: { checksum?: string }) {
  const { data, isError, refetch } = useEvidence<Story>('testnet-run.json', Boolean(checksum), checksum)
  if (isError || !checksum) return (
    <p role="status" className="mt-6 text-alert">
      Could not verify the receipt file against the index.{' '}
      {checksum && <button className="min-h-11 underline" onClick={() => void refetch()}>Try again</button>}
    </p>
  )
  if (!data) return <p role="status" className="mt-6">Checking the receipt file…</p>
  if (!IS_DEPLOYED || data.chainId !== 97 || typeof data.fund !== 'string' || data.fund.toLowerCase() !== FUND.toLowerCase()) {
    return <p role="status" className="mt-6">The receipt file cannot be matched to this deployment.</p>
  }
  const txs = data.transactions
  if (!Number.isSafeInteger(data.round) || !Array.isArray(txs) || !txs.length ||
    !txs.every(tx => tx && /^0x[0-9a-f]{64}$/i.test(tx.hash) && typeof tx.what === 'string' &&
      typeof tx.succeeded === 'boolean' && Number.isSafeInteger(tx.block) && Number.isSafeInteger(tx.gasUsed))) {
    return <p role="status" className="mt-6 text-alert">Incomplete receipt data. Check the original file below.</p>
  }
  const successes = txs.filter(tx => tx.succeeded)
  const collected = successes.filter(tx => tx.step === 'collect').length
  const recovery = successes.some(tx => tx.step === 'collectRest')
  return (
    <div className="mt-8 border-l-2 border-ink pl-5">
      <h3 className="text-xl font-semibold">Round {data.round} · Testnet shortage</h3>
      <p className="mt-2">{collected} successful collection receipts. {recovery ? 'Recovery collection recorded.' : 'No recovery collection recorded.'}</p>
      {txs.length > successes.length && <p className="text-alert">{txs.length - successes.length} failed transactions.</p>}
      {!data.complete && <p>Some amounts could not be read.</p>}
      <p className="mt-2 text-ink/80">File matches the published index. Open a receipt to check it independently on BscScan.</p>
      <details className="answer mt-3">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold underline underline-offset-4">
          Inspect {txs.length} transactions
        </summary>
        <ol className="max-w-4xl divide-y divide-ink/15 border-y border-ink/15">
          {txs.map(({ what, hash, block, gasUsed, succeeded }) => (
            <li key={hash} className="flex flex-wrap items-center justify-between gap-x-8 py-2">
              <span>{what}{!succeeded && <strong className="text-alert"> · Failed</strong>}</span>
              <a href={`${EXPLORER}/tx/${hash}`} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
                Block {block.toLocaleString('en-US')} · {gasUsed.toLocaleString('en-US')} gas
              </a>
            </li>
          ))}
        </ol>
      </details>
    </div>
  )
}
