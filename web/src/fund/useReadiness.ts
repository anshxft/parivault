import { useReadContract, useReadContracts } from 'wagmi'
import { erc20Abi, zeroHash, type Address } from 'viem'
import { CHAIN_ID, FUND, PRIVATE_USDC, PUBLIC_USDC } from '../config'

const privateAbi = [
  {
    type: 'function',
    name: 'confidentialBalanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ type: 'bytes32' }],
  },
  {
    type: 'function',
    name: 'isOperator',
    stateMutability: 'view',
    inputs: [
      { name: 'holder', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ type: 'bool' }],
  },
] as const

export type Readiness = ReturnType<typeof useReadiness>

export function useReadiness(account: Address) {
  const publicBalance = useReadContract({
    address: PUBLIC_USDC,
    abi: erc20Abi,
    chainId: CHAIN_ID,
    functionName: 'balanceOf',
    args: [account],
  })
  const token = { address: PRIVATE_USDC, abi: privateAbi, chainId: CHAIN_ID } as const
  const privateState = useReadContracts({
    allowFailure: false,
    contracts: [
      { ...token, functionName: 'confidentialBalanceOf', args: [account] },
      { ...token, functionName: 'isOperator', args: [account, FUND] },
    ],
  })
  const handle = privateState.data?.[0]
  const hasPrivate = handle !== undefined && handle !== zeroHash
  const isOperator = privateState.data?.[1] ?? false
  return {
    loaded: privateState.data !== undefined && publicBalance.data !== undefined,
    error: privateState.error ?? publicBalance.error,
    publicUnits: publicBalance.data,
    walletHandle: hasPrivate ? handle : undefined,
    hasPrivate,
    isOperator,
    complete: hasPrivate && isOperator,
    refresh: async () => {
      await Promise.all([publicBalance.refetch(), privateState.refetch()])
    },
  }
}
