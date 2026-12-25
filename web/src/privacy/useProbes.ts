import { useQuery } from '@tanstack/react-query'
import { createPublicClient, http, parseAbi, type Address, type Hex } from 'viem'
import { bscTestnet } from 'viem/chains'
import { FUND, IS_DEPLOYED } from '../addresses'

/** Zama's access list on BNB testnet. It decides who may decrypt a number, whatever our page or our contract says. */
export const ACCESS_LIST: Address = '0x9Adac873Ae2f737AF011f0778305Cff0B220ac36'
const RPC = import.meta.env.VITE_RPC_URL || 'https://bsc-testnet-rpc.publicnode.com'
const fundAbi = parseAbi(['function liquid() view returns (bytes32)', 'function manager() view returns (address)'])
const listAbi = parseAbi([
  'function persistAllowed(bytes32 handle, address account) view returns (bool)',
  'function isAllowedForDecryption(bytes32 handle) view returns (bool)',
])
export const STRANGER: Address = '0x000000000000000000000000000000000000dEaD'

export type Probe = { who: string; allowed: boolean; expected: boolean }
export type Probes = { handle: Hex; council: Address; block: bigint; probes: Probe[] }

/** Asks the live chain, at one block, who may read the fund's cash. No wallet and no encryption code needed. */
export function useProbes() {
  return useQuery({
    queryKey: ['probes', FUND],
    enabled: IS_DEPLOYED,
    retry: 2,
    queryFn: async (): Promise<Probes> => {
      const client = createPublicClient({ chain: bscTestnet, transport: http(RPC, { batch: true }) })
      // A little behind the tip, because the servers behind the endpoint are not all at the same block.
      const [chainId, latest] = await Promise.all([client.getChainId(), client.getBlockNumber()])
      if (chainId !== bscTestnet.id) throw new Error('Unexpected network')
      const blockNumber = latest - 5n
      const [handle, council] = await Promise.all([
        client.readContract({ address: FUND, abi: fundAbi, functionName: 'liquid', blockNumber }),
        client.readContract({ address: FUND, abi: fundAbi, functionName: 'manager', blockNumber }),
      ])
      const list = { address: ACCESS_LIST, abi: listAbi, blockNumber } as const
      const mayRead = (account: Address) => client.readContract({ ...list, functionName: 'persistAllowed', args: [handle, account] })
      const [fund, manager, stranger, everyone] = await Promise.all([
        mayRead(FUND), mayRead(council), mayRead(STRANGER), client.readContract({ ...list, functionName: 'isAllowedForDecryption', args: [handle] }),
      ])
      return {
        handle, council, block: blockNumber,
        probes: [
          { who: 'The fund itself, to calculate with it', allowed: fund, expected: true },
          { who: 'The council', allowed: manager, expected: false },
          { who: 'A wallet that has nothing to do with it', allowed: stranger, expected: false },
          { who: 'Everyone', allowed: everyone, expected: false },
        ],
      }
    },
  })
}
