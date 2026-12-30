import { useEffect, useRef } from 'react'
import { useQueries, useQueryClient } from '@tanstack/react-query'
import { usePublicClient } from 'wagmi'
import { TransactionNotFoundError, TransactionReceiptNotFoundError, type Hash } from 'viem'
import { CHAIN_ID } from '../config'
import { fateOf, isOpen, isOver, type Fate } from './fate'

const LOOK_AGAIN_MS = 5_000
/** For each transaction, the looks in a row without news. */
const misses = new Map<Hash, number>()

/** What became of these transactions. It asks the chain, so it also knows after the page was left and opened again. */
export function useFates(hashes: Hash[]): (Fate | undefined)[] {
  const client = usePublicClient({ chainId: CHAIN_ID })
  const queries = useQueryClient()
  const fates = useQueries({
    queries: hashes.map((hash) => ({
      queryKey: ['fate', hash],
      queryFn: async (): Promise<Fate> => {
        const receipt = await client.getTransactionReceipt({ hash }).catch(unless(TransactionReceiptNotFoundError))
        const transaction = receipt ? undefined : await client.getTransaction({ hash }).catch(unless(TransactionNotFoundError))
        const fate = fateOf({ receipt, transaction, misses: misses.get(hash) ?? 0 })
        misses.set(hash, receipt || fate === 'waiting' ? 0 : (misses.get(hash) ?? 0) + 1)
        return fate
      },
      staleTime: ({ state }: { state: { data?: Fate } }) => (state.data === 'confirmed' || state.data === 'failed' ? Infinity : 0),
      refetchInterval: ({ state }: { state: { data?: Fate } }) => (isOver(state.data, misses.get(hash) ?? 0) ? false : LOOK_AGAIN_MS),
    })),
  }).map(({ data }) => data)

  // Balances on screen were read before it got through.
  const open = fates.filter(isOpen).length
  const before = useRef(open)
  useEffect(() => {
    if (open < before.current) void queries.invalidateQueries({ predicate: ({ queryKey }) => String(queryKey[0]).startsWith('readContract') })
    before.current = open
  }, [open, queries])
  return fates
}

const unless = (expected: new (...args: never[]) => Error) => (error: unknown) => {
  if (error instanceof expected) return undefined
  throw error
}
