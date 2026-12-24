import {
  BaseError, ContractFunctionRevertedError, formatEther, parseGwei,
  type Abi, type Account, type Address, type Chain, type PublicClient, type Transport, type WalletClient,
} from 'viem'

/** The endpoint sometimes suggests almost zero, and the network then ignores the transaction. */
const LOWEST_GAS_PRICE = parseGwei('0.1')

export type Client = PublicClient<Transport, Chain>
export type Wallet = WalletClient<Transport, Chain, Account>
export type Call = { address: Address; abi: Abi | readonly unknown[]; functionName: string; args: readonly unknown[] }
export type Result = { status: 'sent'; hash: string; gasUsed: bigint } | { status: 'skipped' | 'failed'; reason: string }

export class NotEnoughGas extends Error {}

export async function gasPriceNow(client: Client): Promise<bigint> {
  const suggested = await client.getGasPrice()
  return suggested > LOWEST_GAS_PRICE ? suggested : LOWEST_GAS_PRICE
}

/**
 * Tries the call without sending it first, so work that somebody else already did costs nothing.
 * `topUp` may bring the wallet the missing fee; without it a short wallet stops here.
 */
export async function send(
  client: Client, wallet: Wallet, call: Call, label: string, topUp?: (missing: bigint) => Promise<void>,
): Promise<Result> {
  const request = { ...call, account: wallet.account }
  let gas: bigint
  try {
    // By address only: an estimate that carries a fee can be refused for a wallet that has no BNB yet.
    gas = await client.estimateContractGas({ ...call, account: wallet.account.address } as never)
  } catch (error) {
    const revert = error instanceof BaseError && error.walk((e) => e instanceof ContractFunctionRevertedError)
    if (revert instanceof ContractFunctionRevertedError) return { status: 'skipped', reason: revert.data?.errorName ?? revert.shortMessage }
    throw error
  }
  gas = (gas * 12n) / 10n
  const [gasPrice, balance] = await Promise.all([gasPriceNow(client), client.getBalance({ address: wallet.account.address })])
  const fee = gas * gasPrice
  if (balance < fee) {
    if (!topUp) throw new NotEnoughGas(`${label} may need ${formatEther(fee)} test BNB. The wallet has ${formatEther(balance)}.`)
    await topUp(fee - balance)
  }
  const hash = await wallet.writeContract({ ...request, gas, gasPrice } as never)
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 120_000 })
  if (receipt.status !== 'success') return { status: 'failed', reason: `Transaction ${hash} was reverted.` }
  return { status: 'sent', hash, gasUsed: receipt.gasUsed }
}
