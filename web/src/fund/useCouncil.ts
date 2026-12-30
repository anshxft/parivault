import { useReadContract, useReadContracts } from 'wagmi'
import type { Address, Hex } from 'viem'
import { CHAIN_ID } from '../config'
import { councilAbi } from './abi'

const REFRESH_MS = 12_000
const SHOWN = 3n

export type Proposal = { id: bigint; amount: Hex; proposer: Address; expiresAt: number; done: boolean }

/** The three people behind the fund's manager address, and what they are deciding. */
export function useCouncil(address: Address, lastRound: bigint | undefined) {
  const council = { address, abi: councilAbi, chainId: CHAIN_ID } as const
  const base = useReadContracts({
    allowFailure: false,
    contracts: [
      { ...council, functionName: 'members' },
      { ...council, functionName: 'proposalCount' },
    ],
    query: { refetchInterval: REFRESH_MS },
  })
  const count = base.data?.[1] ?? 0n
  const ids = Array.from({ length: Number(count < SHOWN ? count : SHOWN) }, (_, i) => count - 1n - BigInt(i))
  const proposals = useReadContracts({
    allowFailure: false,
    contracts: ids.map((id) => ({ ...council, functionName: 'proposalOf', args: [id] }) as const),
    query: { enabled: ids.length > 0, refetchInterval: REFRESH_MS },
  })
  const shared = useReadContract({
    ...council,
    functionName: 'totalsShared',
    args: [lastRound ?? 0n],
    query: { enabled: lastRound !== undefined, refetchInterval: REFRESH_MS },
  })
  // Old answers stay on screen while a later look fails.
  const unread = (base.data ? null : base.error) ?? (proposals.data ? null : proposals.error)
  return {
    error: unread,
    members: base.data?.[0] ?? [],
    totalsShared: shared.data,
    proposals: (proposals.data ?? []).map(
      (p, i): Proposal => ({ id: ids[i]!, amount: p.amount, proposer: p.proposer, expiresAt: Number(p.expiresAt), done: p.done }),
    ),
    refresh: async () => {
      await Promise.all([base.refetch(), proposals.refetch(), shared.refetch()])
    },
  }
}
