import { useEffect, useState } from 'react'
import { useBlock, useReadContracts } from 'wagmi'
import { zeroHash, type Hex } from 'viem'
import { CHAIN_ID, FUND, IS_DEPLOYED } from '../config'
import { fundAbi } from './abi'

const REFRESH_MS = 6_000
const fund = { address: FUND, abi: fundAbi, chainId: CHAIN_ID } as const

export type SealedRound = { id: bigint; solvent: Hex; crowd: number; sealedAt: bigint }

export type FundState = {
  round: bigint
  crowd: number
  minCrowd: number
  roundLength: number
  startedAt: number
  lastRound: SealedRound | undefined
  /** Interest on every position while money is locked, in percent a year, and until when. */
  yearlyInterest: number
  earningUntil: number
}

export function useFund() {
  const base = useReadContracts({
    allowFailure: false,
    contracts: [
      { ...fund, functionName: 'currentEpoch' },
      { ...fund, functionName: 'currentCrowd' },
      { ...fund, functionName: 'minCrowd' },
      { ...fund, functionName: 'epochLength' },
      { ...fund, functionName: 'epochStartedAt' },
      { ...fund, functionName: 'yieldRate' },
      { ...fund, functionName: 'earningUntil' },
    ],
    query: { enabled: IS_DEPLOYED, refetchInterval: REFRESH_MS },
  })
  const round = base.data?.[0]
  const previous = round !== undefined && round > 0n ? round - 1n : undefined
  const sealed = useReadContracts({
    allowFailure: false,
    contracts: [{ ...fund, functionName: 'epochOf', args: [previous ?? 0n] }],
    query: { enabled: previous !== undefined },
  })

  const last = sealed.data?.[0]
  const state: FundState | undefined = base.data && {
    round: base.data[0],
    crowd: base.data[1],
    minCrowd: base.data[2],
    roundLength: Number(base.data[3]),
    startedAt: Number(base.data[4]),
    yearlyInterest: base.data[5] / 100,
    earningUntil: Number(base.data[6]),
    lastRound:
      last && previous !== undefined
        ? { id: previous, solvent: last.solvent, crowd: last.crowd, sealedAt: last.sealedAt }
        : undefined,
  }
  const refresh = async () => {
    await Promise.all([base.refetch(), previous !== undefined && sealed.refetch()])
  }
  return { state, error: base.error, refresh }
}

export function useHolder(account: Hex | undefined, round: bigint | undefined) {
  const query = useReadContracts({
    allowFailure: false,
    // The round and its crowd are read again here, so that this wallet and the count around it come from the same block.
    contracts: [
      { ...fund, functionName: 'holderOf', args: [account ?? zeroHash.slice(0, 42) as Hex] },
      { ...fund, functionName: 'currentEpoch' },
      { ...fund, functionName: 'currentCrowd' },
    ],
    query: { enabled: IS_DEPLOYED && account !== undefined, refetchInterval: REFRESH_MS },
  })
  const holder = query.data?.[0]
  const hasRequest = holder !== undefined && holder.requested !== zeroHash
  return {
    loaded: holder !== undefined,
    error: query.error,
    position: handleOrUndefined(holder?.position),
    requested: handleOrUndefined(holder?.requested),
    lastPayout: handleOrUndefined(holder?.lastFill),
    /** Wallets that moved in the open round, without this one. */
    othersMoved: query.data ? query.data[2] - (hasRequest && holder!.requestEpoch === query.data[1] ? 1 : 0) : 0,
    movedThisRound: hasRequest && holder.requestEpoch === round,
    payoutReady: hasRequest && round !== undefined && holder.requestEpoch < round,
    refresh: query.refetch,
  }
}

const handleOrUndefined = (handle: Hex | undefined) => (handle && handle !== zeroHash ? handle : undefined)

/** This device's clock in milliseconds, ticking every second. */
export function useDeviceClock(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

/** Chain time, ticking every second between blocks, and how many seconds this device's clock is ahead of it. */
export function useChainNow(): { now: number | undefined; behind: number } {
  const { data: block, dataUpdatedAt } = useBlock({ chainId: CHAIN_ID, query: { refetchInterval: REFRESH_MS } })
  const now = useDeviceClock()
  if (!block) return { now: undefined, behind: 0 }
  const chain = Number(block.timestamp) + Math.max(0, now - dataUpdatedAt) / 1000
  return { now: chain, behind: now / 1000 - chain }
}
