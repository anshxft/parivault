import { CHAIN_ID, EXPLORER, FUND, IS_DEPLOYED } from '../config'
import { Button } from '../ui/Button'
import { Clip } from '../ui/Clip'
import { PillLink } from '../ui/PillLink'
import { useSourceMatch } from './useAnswers'

/** Whether the code anyone can read is the code that runs, in the words of a service that is not ours. */
export function SourceProof() {
  if (!IS_DEPLOYED) return null
  return (
    <section aria-labelledby="source" data-dark className="on-dark mt-24 grid grid-cols-1 overflow-clip rounded-[1.75rem] bg-night text-paper md:mt-32 md:grid-cols-2">
      <div className="p-6 sm:p-10 lg:p-14">
        <h2 id="source" className="title max-w-[12ch]">
          Is this the code that runs?
        </h2>
        <Verdict />
        <p className="mt-8 text-paper/90">The fund lives at</p>
        <a href={`${EXPLORER}/address/${FUND}`} className="mt-1 inline-block py-1 font-mono text-[0.95rem] break-all underline underline-offset-4">
          {FUND}
        </a>
        <PillLink look="light" className="mt-8 flex w-fit" href={`https://repo.sourcify.dev/${CHAIN_ID}/${FUND}`}>
          Read the code
        </PillLink>
      </div>
      <div className="relative min-h-72">
        <Clip name="glass" className="absolute inset-0" />
      </div>
    </section>
  )
}

function Verdict() {
  const { data, isError, isFetching, refetch } = useSourceMatch()
  return (
    <div role="status" className="mt-5 min-h-24 max-w-[46ch] text-lg leading-relaxed">
      {data === true ? (
        <p>Yes. Sourcify, a public checker we do not run, built the source again and got the same code as the one on the chain.</p>
      ) : data === false ? (
        <p>Sourcify has no matching source for this address.</p>
      ) : isError && !isFetching ? (
        <>
          <p>Sourcify did not answer.</p>
          <Button look="light" className="mt-3" onClick={() => void refetch()}>
            Ask again
          </Button>
        </>
      ) : (
        <p>Asking Sourcify…</p>
      )}
    </div>
  )
}
