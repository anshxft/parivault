import { useEffect, useRef } from 'react'
import { useQueries, useQueryClient } from '@tanstack/react-query'
import { usePublicClient } from 'wagmi'
import { TransactionNotFoundError, TransactionReceiptNotFoundError, type Hash } from 'viem'
import { CHAIN_ID } from '../config'

/** `mined` is in a block whose receipt the endpoint has forgotten, so only BscScan knows how it ended. */
export type Fate = 'waiting' | 'confirmed' | 'failed' | 'mined' | 'unknown'

const LOOK_AGAIN_MS = 5_000
/** An endpoint can take a moment to hear of a new transaction. After this many looks it is not going to. */
const LOOKS_FOR_UNKNOWN = 24

/** What became of these transactions. It asks the chain, so it also knows after the page was left and opened again. */
export function useFates(hashes: Hash[]): (Fate | undefined)[] {
  const client = usePublicClient({ chainId: CHAIN_ID })
  const queries = useQueryClient()
  const fates = useQueries({
    queries: hashes.map((hash) => ({
      queryKey: ['fate', hash],
      queryFn: async (): Promise<Fate> => {
        const receipt = await client.getTransactionReceipt({ hash }).catch(unless(TransactionReceiptNotFoundError))
        if (receipt) return receipt.status === 'success' ? 'confirmed' : 'failed'
        const known = await client.getTransaction({ hash }).catch(unless(TransactionNotFoundError))
        if (!known) return 'unknown'
        return known.blockNumber === null ? 'waiting' : 'mined'
      },
      staleTime: ({ state }: { state: { data?: Fate } }) => (state.data === 'confirmed' || state.data === 'failed' ? Infinity : 0),
      refetchInterval: ({ state }: { state: { data?: Fate; dataUpdateCount: number } }) =>
        state.data === 'waiting' || state.data === undefined || (state.data === 'unknown' && state.dataUpdateCount < LOOKS_FOR_UNKNOWN) ? LOOK_AGAIN_MS : false,
    })),
  }).map(({ data }) => data)

  // Balances on screen were read before it got through.
  const waiting = fates.filter((fate) => fate === 'waiting').length
  const before = useRef(waiting)
  useEffect(() => {
    if (waiting < before.current) void queries.invalidateQueries({ predicate: ({ queryKey }) => String(queryKey[0]).startsWith('readContract') })
    before.current = waiting
  }, [waiting, queries])
  return fates
}

const unless = (expected: new (...args: never[]) => Error) => (error: unknown) => {
  if (error instanceof expected) return undefined
  throw error
}
