import { useMemo, useState } from 'react'
import { useReadContracts } from 'wagmi'
import type { Address, Hex } from 'viem'
import { CHAIN_ID, FUND, IS_DEPLOYED } from '../config'
import { fundAbi } from './abi'
import type { Tranche } from './lockState'

const REFRESH_MS = 12_000
export const SHOWN = 5
const fund = { address: FUND, abi: fundAbi, chainId: CHAIN_ID } as const

export type PastRound = {
  id: bigint
  crowd: number
  sealedAt: number
  opensAt: number
  disclosed: boolean
  requested: Hex
  paid: Hex
  solvent: Hex
  cashAfter: Hex
}
/** A list is undefined until it has been read, which is not the same as empty. */
export type Ledger = { manager: Address; rounds: PastRound[] | undefined; tranches: Tranche[] | undefined }

/** Five closed rounds and the latest locks, newest first. `round` is the one still open, `skip` leaves out newer rounds. */
export function useLedger(round: bigint | undefined, skip = 0n) {
  const base = useReadContracts({
    allowFailure: false,
    contracts: [
      { ...fund, functionName: 'manager' },
      { ...fund, functionName: 'disclosureDelay' },
      { ...fund, functionName: 'trancheCount' },
    ],
    query: { enabled: IS_DEPLOYED, refetchInterval: REFRESH_MS },
  })
  const roundIds = latest(round !== undefined && round > skip ? round - skip : 0n)
  const trancheIds = latest(base.data?.[2] ?? 0n)
  const rounds = useReadContracts({
    allowFailure: false,
    contracts: roundIds.map((id) => ({ ...fund, functionName: 'epochOf', args: [id] }) as const),
    query: { enabled: roundIds.length > 0, refetchInterval: REFRESH_MS },
  })
  const tranches = useReadContracts({
    allowFailure: false,
    contracts: trancheIds.map((id) => ({ ...fund, functionName: 'trancheOf', args: [id] }) as const),
    query: { enabled: trancheIds.length > 0, refetchInterval: REFRESH_MS },
  })

  const delay = base.data?.[1]
  const newest = roundIds[0]
  const read = useMemo(() => {
    if (delay === undefined || newest === undefined) return undefined
    return rounds.data?.map((epoch, i): PastRound => ({
      id: newest - BigInt(i),
      crowd: epoch.crowd,
      sealedAt: Number(epoch.sealedAt),
      opensAt: Number(epoch.sealedAt + delay),
      disclosed: epoch.disclosed,
      requested: epoch.requested,
      paid: epoch.paid,
      solvent: epoch.solvent,
      cashAfter: epoch.liquidAfter,
    }))
  }, [rounds.data, delay, newest])
  const known = useLastKnown(read, skip)

  const ledger: Ledger | undefined = base.data && {
    manager: base.data[0],
    rounds: roundIds.length === 0 && round !== undefined ? [] : known,
    tranches: trancheIds.length === 0 ? [] : tranches.data?.map((tranche, i) => ({
      id: trancheIds[i]!,
      announcedIn: tranche.announcedIn,
      unlocksAt: Number(tranche.unlocksAt),
      returned: tranche.returned,
    })),
  }
  const refresh = async () => {
    await Promise.all([base.refetch(), rounds.refetch(), tranches.refetch()])
  }
  return { ledger, error: base.error ?? rounds.error ?? tranches.error, refresh }
}

/** When a round closes, the list one longer has to be read first. Until then the last one stays, with its own numbers on it. */
function useLastKnown(rounds: PastRound[] | undefined, skip: bigint): PastRound[] | undefined {
  const [last, setLast] = useState<{ rounds: PastRound[]; skip: bigint }>()
  if (rounds && (rounds !== last?.rounds || skip !== last.skip)) setLast({ rounds, skip })
  return rounds ?? (last?.skip === skip ? last.rounds : undefined)
}

/** The ids just below `count`, newest first. */
function latest(count: bigint): bigint[] {
  const shown = Math.min(Number(count), SHOWN)
  return Array.from({ length: shown }, (_, i) => count - 1n - BigInt(i))
}
