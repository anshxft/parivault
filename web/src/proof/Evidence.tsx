import { Written } from '../motion/Written'
import { useEvidence, type EvidenceIndex, type Kind } from './useEvidence'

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
  return (
    <section aria-labelledby="evidence" className="mt-24 md:mt-32">
      <h2 id="evidence" className="title max-w-[18ch]"><Written>What we can show you</Written></h2>
      {!data ? (
        <p role="status" className="mt-8 text-lg font-medium">{isError ? 'The list could not be loaded.' : 'Loading the list…'}</p>
      ) : (
        <>
          <p className="mt-5 max-w-[62ch] text-lg leading-relaxed">
            Files from the repository, last made on {day.format(new Date(data.generatedAt))}. They are sorted by where they come
            from, because a test on our computer proves less than a transaction on a public chain.
          </p>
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
