import { useQuery } from '@tanstack/react-query'
import { useZamaSDK } from '@zama-fhe/react-sdk'
import type { Hex } from 'viem'
import { CHAIN_ID, FUND } from '../config'
import type { PastRound } from '../fund/useLedger'
import { fetchInTime } from '../lib/patience'

/** Zama usually takes five to fifteen seconds. After this the page says that there is no answer, and offers to ask again. */
const PATIENCE_MS = 40_000

const SOURCIFY_PATIENCE_MS = 12_000

class TooLate extends Error {}

function inTime<T>(answer: Promise<T>): Promise<T> {
  let timer = 0
  const late = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new TooLate('Zama did not answer in time.')), PATIENCE_MS)
  })
  return Promise.race([answer, late]).finally(() => window.clearTimeout(timer))
}

export type Totals = { requested: bigint; paid: bigint }
export type Answer = { solvent: boolean; totals: Totals | undefined }

/** Asks Zama to open what one closed round made public: the solvency answer, and the totals once they are published. */
export function useAnswer(round: PastRound, minCrowd: number) {
  const sdk = useZamaSDK()
  const showsTotals = round.disclosed && round.crowd >= minCrowd
  const handles: Hex[] = showsTotals ? [round.solvent, round.requested, round.paid] : [round.solvent]
  return useQuery({
    queryKey: ['answer', ...handles],
    staleTime: Infinity, // a closed round never changes
    retry: (failures, error) => failures < 1 && !(error instanceof TooLate), // the visitor has waited long enough
    queryFn: async (): Promise<Answer> => {
      const { clearValues } = await inTime(sdk.decryption.decryptPublicValues(handles))
      const solvent = clearValues[round.solvent]
      if (typeof solvent !== 'boolean') throw new Error('Zama gave no answer for this round.')
      const requested = clearValues[round.requested]
      const paid = clearValues[round.paid]
      const opened = typeof requested === 'bigint' && typeof paid === 'bigint'
      return { solvent, totals: opened ? { requested, paid } : undefined }
    },
  })
}

/** Sourcify's own answer on whether the published source produces the code at the fund's address. */
export function useSourceMatch() {
  return useQuery({
    queryKey: ['source', FUND],
    staleTime: Infinity,
    retry: 1,
    queryFn: ({ signal }) => fetchInTime(`https://sourcify.dev/server/v2/contract/${CHAIN_ID}/${FUND}`, SOURCIFY_PATIENCE_MS, sourceMatches, { signal }),
  })
}

async function sourceMatches(response: Response): Promise<boolean> {
  if (response.status === 404) return false
  if (!response.ok) throw new Error(`Sourcify answered with ${response.status}.`)
  const body = (await response.json()) as { runtimeMatch?: string | null; creationMatch?: string | null }
  const matched = (value: unknown) => value === 'match' || value === 'exact_match'
  return matched(body.runtimeMatch) && matched(body.creationMatch)
}
