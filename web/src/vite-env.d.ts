/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_FUND_ADDRESS?: string
  readonly VITE_FUND_BLOCK?: string
  readonly VITE_RPC_URL?: string
  readonly VITE_TEST_ACCOUNTS?: string
}
declare const __COMMIT__: string
declare const __VAULT__: string
declare const __EVIDENCE__: {
  contractTests: number
  run: { fund: string; shortage: import('./proof/run').PlayedRound; refused: boolean; transactions: number; receipts: { locked: string; closed: string; paid: string[] } } | null
  keeper: { round: number; hash: string } | null
}
