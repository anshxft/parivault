import { useQuery } from '@tanstack/react-query'
import type { KeeperRun } from './status'

const GITHUB = 'https://api.github.com/repos/anshxft/parivault/actions/workflows/keeper.yml/runs?per_page=1&branch=main'
const KEEPER_REFRESH_MS = 5 * 60_000

export type Kind = 'on-chain' | 'fork test' | 'local test' | 'simulation'
export type EvidenceFile = { file: string; title: string; kind: Kind; what: string; status: 'ready' | 'pending' }
export type EvidenceIndex = { generatedAt: string; files: EvidenceFile[] }
export type Cost = { total: number; depth: number }
export type Benchmarks = { limits: Cost; before: { cost: Record<string, Cost> }; after: { cost: Record<string, Cost> } }
export type Story = { what: string; round: number; transactions: { what: string; hash: string; block: number; gasUsed: number }[] }

/** A file from the evidence folder of the repository, served as it is. */
export function useEvidence<T>(file: string, wanted = true) {
  return useQuery({
    queryKey: ['evidence', file],
    enabled: wanted,
    staleTime: Infinity,
    retry: 1,
    queryFn: async (): Promise<T> => {
      const response = await fetch(`/evidence/${file}`)
      if (!response.ok) throw new Error(`The site answered with ${response.status}.`)
      return (await response.json()) as T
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
