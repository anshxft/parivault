import { useQuery } from '@tanstack/react-query'
import type { KeeperRun } from './status'

const GITHUB = 'https://api.github.com/repos/anshxft/parivault/actions/workflows/keeper.yml/runs?per_page=1&branch=main'
const KEEPER_REFRESH_MS = 5 * 60_000

export type Kind = 'on-chain' | 'fork test' | 'local test' | 'simulation'
export type EvidenceFile = { file: string; title: string; kind: Kind; what: string; status: 'ready' | 'pending'; sha256?: string }
export type EvidenceIndex = { generatedAt: string; files: EvidenceFile[] }
export type Cost = { total: number; depth: number }
export type Benchmarks = { limits: Cost; before: { cost: Record<string, Cost> }; after: { cost: Record<string, Cost> } }
export type Story = {
  chainId: number
  fund: string
  round: number
  complete: boolean
  transactions: { step: string; what: string; hash: string; block: number; gasUsed: number; succeeded: boolean }[]
}

/** A file from the evidence folder of the repository, served as it is. */
export function useEvidence<T>(file: string, wanted = true, checksum?: string) {
  return useQuery({
    queryKey: ['evidence', file, checksum],
    enabled: wanted,
    staleTime: 60_000,
    retry: 1,
    queryFn: async ({ signal }): Promise<T> => {
      const response = await fetch(`/evidence/${file}`, { signal, cache: 'no-cache' })
      if (!response.ok) throw new Error(`The site answered with ${response.status}.`)
      const text = (await response.text()).replaceAll('\r\n', '\n')
      if (checksum) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
        const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
        if (hex !== checksum) throw new Error('The file does not match the evidence index.')
      }
      return JSON.parse(text) as T
    },
  })
}

/** GitHub's own public record of the hosted keeper. */
export function useKeeperRun() {
  return useQuery({
    queryKey: ['keeper'],
    refetchInterval: KEEPER_REFRESH_MS,
    retry: 1,
    queryFn: async (): Promise<KeeperRun | 'not hosted' | 'never ran'> => {
      const response = await fetch(GITHUB)
      if (response.status === 404) return 'not hosted'
      if (!response.ok) throw new Error(`GitHub answered with ${response.status}.`)
      const { workflow_runs: runs } = (await response.json()) as { workflow_runs: { run_started_at: string; status: string; conclusion: string | null; html_url: string }[] }
      const run = runs[0]
      if (!run) return 'never ran'
      return { at: Date.parse(run.run_started_at) / 1000, finished: run.status === 'completed', succeeded: run.conclusion === 'success', url: run.html_url }
    },
  })
}
