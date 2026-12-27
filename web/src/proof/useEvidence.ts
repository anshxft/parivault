import { useQuery } from '@tanstack/react-query'
import { fetchInTime } from '../lib/patience'
import type { KeeperVisit } from './status'

const KEEPER_REFRESH_MS = 5 * 60_000
/** Our own host. The largest file has a few hundred lines. */
const PATIENCE_MS = 15_000

export type Kind = 'on-chain' | 'fork test' | 'local test' | 'simulation'
export type EvidenceFile = { file: string; title: string; kind: Kind; what: string; status: 'ready' | 'pending'; sha256?: string }
export type EvidenceIndex = { generatedAt: string; files: EvidenceFile[] }
export type Cost = { total: number; depth: number }
export type Benchmarks = { limits: Cost; before: { cost: Record<string, Cost> }; after: { cost: Record<string, Cost> } }

/** A file from the evidence folder of the repository, served as it is. */
export function useEvidence<T>(file: string, wanted = true, checksum?: string) {
  return useQuery({
    queryKey: ['evidence', file, checksum],
    enabled: wanted,
    staleTime: 60_000,
    retry: 1,
    queryFn: ({ signal }) => fetchInTime(`/evidence/${file}`, PATIENCE_MS, async (response): Promise<T> => {
      if (!response.ok) throw new Error(`The site answered with ${response.status}.`)
      const text = (await response.text()).replaceAll('\r\n', '\n')
      if (checksum) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
        const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
        if (hex !== checksum) throw new Error('The file does not match the evidence index.')
      }
      return JSON.parse(text) as T
    }, { signal, cache: 'no-cache' }),
  })
}

/** What the hosted keeper noted on its last visit. Only the copy on Vercel can answer. */
export function useKeeperVisit() {
  return useQuery({
    queryKey: ['keeper'],
    refetchInterval: KEEPER_REFRESH_MS,
    retry: 1,
    queryFn: ({ signal }) => fetchInTime('/api/keeper', PATIENCE_MS, async (response): Promise<KeeperVisit | null> => {
      if (!response.ok) throw new Error(`The site answered with ${response.status}.`)
      const { visit } = (await response.json()) as { visit: KeeperVisit | null }
      if (visit && !Number.isFinite(visit.at)) throw new Error('The answer is not a visit.')
      return visit
    }, { signal }),
  })
}
