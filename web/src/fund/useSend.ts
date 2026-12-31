import { useCallback } from 'react'
import { useAccount, useConfig, usePublicClient, useWriteContract } from 'wagmi'
import { getAccount } from 'wagmi/actions'
import { BaseError, formatEther, isAddressEqual, UnauthorizedProviderError, type Abi, type Address, type EIP1193Provider } from 'viem'
import { CHAIN_ID } from '../config'
import { remember } from './recent'
import type { Stage } from './useAction'

export type Call = { address: Address; abi: Abi; functionName: string; args?: readonly unknown[] }

/** Shown to the person as written. */
export class PlainError extends Error {}

/**
 * Sends one transaction and waits for it. The gas and the fee come from our own endpoint: some wallets
 * cannot estimate them on BNB testnet and leave the person on a popup that never finishes loading.
 */
export function useSend() {
  const { address, connector } = useAccount()
  const client = usePublicClient({ chainId: CHAIN_ID })
  const { writeContractAsync } = useWriteContract()
  const config = useConfig()

  return useCallback(
    async (call: Call, prompt: string, stage: Stage) => {
      if (!address) throw new PlainError('Connect a wallet first.')
      stage('Checking the fee', 'confirm')
      const [estimate, gasPrice, balance] = await Promise.all([
        client.estimateContractGas({ ...call, account: address }),
        client.getGasPrice(),
        client.getBalance({ address }),
      ])
      const gas = (estimate * 6n) / 5n
      const cost = gas * gasPrice
      if (balance < cost) {
        throw new PlainError(
          `This needs up to ${shortBnb(cost)} test BNB for the fee and your wallet has ${shortBnb(balance)}. Get more from a free faucet.`,
        )
      }
      stage(prompt, 'confirm')
      const write = async () => {
        // Encrypting takes a while. The wallet may have changed accounts since, and would ask the new one to sign for the old one.
        const now = getAccount(config).address
        if (!now || !isAddressEqual(now, address)) throw new PlainError(`Your wallet changed accounts, so nothing was sent. Select ${short(address)} in it and try again.`)
        return writeContractAsync({ ...call, chainId: CHAIN_ID, gas, gasPrice })
      }
      const hash = await write().catch(async (error: unknown) => {
        if (!isUnauthorized(error) || !connector) throw error
        // The wallet forgot that this site was connected, so nothing was sent. Ask once more, then retry.
        stage('Allow this site in your wallet', 'confirm')
        await reauthorize((await connector.getProvider()) as EIP1193Provider, address)
        stage(prompt, 'confirm')
        return write()
      })
      remember(address, hash)
      stage('Transaction sent. Waiting for BNB testnet to confirm it', 'chain', hash)
      let replaced = false
      const receipt = await client.waitForTransactionReceipt({ hash, onReplaced: ({ reason }) => { replaced = reason !== 'repriced' } })
      if (receipt.transactionHash !== hash) {
        remember(address, receipt.transactionHash, hash)
        stage('Replacement received', 'chain', receipt.transactionHash)
      }
      if (replaced) throw new PlainError('You cancelled or replaced this in your wallet, so it did not happen.')
      if (receipt.status !== 'success') throw new PlainError('The transaction failed on chain. Nothing moved.')
    },
    [address, client, config, connector, writeContractAsync],
  )
}

const short = (address: Address) => `${address.slice(0, 6)}…${address.slice(-4)}`

const shortBnb = (wei: bigint) => Number(formatEther(wei)).toFixed(6)

const isUnauthorized = (error: unknown) =>
  error instanceof BaseError && error.walk((e) => e instanceof UnauthorizedProviderError) !== null

async function reauthorize(provider: EIP1193Provider, address: Address) {
  await provider.request({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] })
  const allowed = await provider.request({ method: 'eth_accounts' })
  if (!allowed.some((account) => isAddressEqual(account, address))) {
    throw new PlainError(`Your wallet allowed a different account. Select ${short(address)} in it and try again.`)
  }
}
