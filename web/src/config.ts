import { createConfig as createZamaConfig } from '@zama-fhe/react-sdk/wagmi'
import { indexedDBStorage } from '@zama-fhe/sdk'
import { bscTestnet as bscTestnetFhe, type FheChain } from '@zama-fhe/sdk/chains'
import { web } from '@zama-fhe/sdk/web'
import { createConfig, fallback, http, injected, mock } from 'wagmi'
import { bscTestnet } from 'wagmi/chains'
import type { Address } from 'viem'

export * from './addresses'

const configured = import.meta.env.VITE_RPC_URL
const rpcUrl = configured || 'https://bsc-testnet-rpc.publicnode.com'
/** BNB Chain's own endpoint, asked when the first one does not answer. */
const BACKUP_RPC = 'https://data-seed-prebsc-1-s1.bnbchain.org:8545'
/** Local fork only: signs with the fork's unlocked accounts. Never part of a production build. */
const testAccounts = import.meta.env.DEV ? (import.meta.env.VITE_TEST_ACCOUNTS ?? '') : ''
const connectors = testAccounts
  ? [mock({ accounts: testAccounts.split(',') as [Address, ...Address[]] })]
  : [injected()]

const chain = {
  ...bscTestnet,
  rpcUrls: { default: { http: [rpcUrl] } },
} as const

export const wagmiConfig = createConfig({
  chains: [chain],
  connectors,
  transports: { [chain.id]: configured ? http(rpcUrl) : fallback([http(rpcUrl), http(BACKUP_RPC)]) },
})

const fheChain = { ...bscTestnetFhe, network: rpcUrl } as const satisfies FheChain

export const zamaConfig = createZamaConfig({
  wagmiConfig,
  chains: [fheChain],
  relayers: { [fheChain.id]: web() },
  storage: indexedDBStorage,
  permitStorage: indexedDBStorage,
})

export const CHAIN_ID = chain.id

declare module 'wagmi' {
  interface Register {
    config: typeof wagmiConfig
  }
}
