import { useEffect } from 'react'
import { useOpened } from '../fund/useOpened'
import type { SealedRound } from '../fund/useFund'

const TRY_AGAIN_MS = 10_000

/** Asks Zama for the public yes or no by itself. Right after a close the answer takes a little while. */
export function Solvency({ round }: { round: SealedRound }) {
  const { mutate, data, isError, submittedAt } = useOpened()
  const { solvent } = round
  useEffect(() => mutate([solvent]), [mutate, solvent])
  useEffect(() => {
    if (!isError) return
    const timer = setTimeout(() => mutate([solvent]), TRY_AGAIN_MS)
    return () => clearTimeout(timer)
  }, [isError, submittedAt, mutate, solvent])

  const answer = data?.clearValues[solvent]
  return (
    <div role="status">
      <p className="text-paper/80">Holds what it owes</p>
      <p className="text-3xl font-semibold">{answer === undefined ? '…' : answer ? 'Yes' : 'No'}</p>
      <p className="text-[0.95rem] text-paper/80">
        {answer !== undefined
          ? `Proven at the close of round ${round.id + 1n}`
          : isError
            ? 'Zama has not opened the proof yet. Asking again'
            : 'Asking Zama for the proof'}
      </p>
    </div>
  )
}
