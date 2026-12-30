import { setTimeout as sleep } from 'node:timers/promises'
import {
  BaseError, ContractFunctionRevertedError, formatEther, parseGwei, toFunctionSelector,
  type Abi, type Account, type Address, type Chain, type Hash, type PublicClient, type Transport, type WalletClient,
} from 'viem'
import { LOCAL_CHAIN } from './endpoints.ts'

/** The endpoint sometimes suggests almost zero, and the network then ignores the transaction. */
const LOWEST_GAS_PRICE = parseGwei('0.1')

export type Client = PublicClient<Transport, Chain>
export type Wallet = WalletClient<Transport, Chain, Account>
export type Call = { address: Address; abi: Abi | readonly unknown[]; functionName: string; args: readonly unknown[] }
export type Result = { status: 'sent'; hash: string; gasUsed: bigint } | { status: 'skipped' | 'failed'; reason: string }

export class NotEnoughGas extends Error {}
/** Sent, but nobody has seen it in a block yet. It can still get through, so its hash is worth keeping. */
export class Unconfirmed extends Error {
  readonly hash: Hash
  readonly gasPrice: bigint
  constructor(hash: Hash, gasPrice: bigint, options?: ErrorOptions) {
    super(`Transaction ${hash} was sent and is not in a block yet.`, options)
    this.hash = hash
    this.gasPrice = gasPrice
  }
}
/** About a fifth of the blocks on BNB testnet take this, never more than half a minute apart when measured on 24 December 2026. */
export const LOW_GAS_PRICE = parseGwei('0.05')
/** The price for the transaction that takes the place of this one: the network wants clearly more. */
export const priceToReplace = (lost: bigint, normal: bigint) => (lost * REPLACE_TIMES > normal ? lost * REPLACE_TIMES : normal)
/** Nothing is wrong with the call. The same one can work a little later. */
export class TryLater extends Error {}

/** `HCUBlockLimitExceeded()` of Zama's cost meter: this block has no room left for encrypted work. */
const BLOCK_IS_FULL = toFunctionSelector('HCUBlockLimitExceeded()')
/** The transaction's own block and one on top. A local test chain makes no block of its own accord. */
const confirmationsOn = (chain: Chain) => (chain.id === LOCAL_CHAIN ? 1 : 2)
const CHECKS_FOR_PENDING = 20
/** The network takes a replacement only if it pays clearly more. */
const REPLACE_TIMES = 2n
/** How often the price is doubled when the network says that a replacement does not pay enough. */
const RAISES = 3
/** What nodes say when the transaction already waiting under the same number pays as much, or is this very one. */
const PAYS_TOO_LITTLE = /underpriced|already known|already imported/i

export async function gasPriceNow(client: Client): Promise<bigint> {
  const suggested = await client.getGasPrice()
  return suggested > LOWEST_GAS_PRICE ? suggested : LOWEST_GAS_PRICE
}

/**
 * Tries the call without sending it first, so work that somebody else already did costs nothing.
 * `topUp` may bring the wallet the missing fee; without it a short wallet stops here. `first` is the gas price to pay, and
 * `replacement` the one for taking the place of a transaction that is stuck.
 */
export async function send(
  client: Client, wallet: Wallet, call: Call, label: string,
  { topUp, first, replacement }: { topUp?: (missing: bigint) => Promise<void>; first?: bigint; replacement?: bigint } = {},
): Promise<Result> {
  const request = { ...call, account: wallet.account }
  const stuck = await stuckNonce(client, wallet)
  let gas: bigint
  try {
    // By address only: an estimate that carries a fee can be refused for a wallet that has no BNB yet.
    gas = await client.estimateContractGas({ ...call, account: wallet.account.address } as never)
  } catch (error) {
    const revert = error instanceof BaseError && error.walk((e) => e instanceof ContractFunctionRevertedError)
    if (revert instanceof ContractFunctionRevertedError && revert.signature === BLOCK_IS_FULL) throw new TryLater('The block is full.')
    if (revert instanceof ContractFunctionRevertedError) return { status: 'skipped', reason: revert.data?.errorName ?? revert.shortMessage }
    throw error
  }
  gas = (gas * 12n) / 10n
  const [normal, balance] = await Promise.all([gasPriceNow(client), client.getBalance({ address: wallet.account.address })])
  let gasPrice = stuck === undefined ? first ?? normal : replacement ?? normal * REPLACE_TIMES
  let brought = 0n
  const afford = async () => {
    const fee = gas * gasPrice
    const missing = fee - balance - brought
    if (missing <= 0n) return
    if (!topUp) throw new NotEnoughGas(`${label} may need ${formatEther(fee)} test BNB. The wallet has ${formatEther(balance)}.`)
    await topUp(missing)
    brought += missing
  }
  const write = async () => {
    await afford()
    return wallet.writeContract({ ...request, gas, gasPrice, nonce: stuck } as never)
  }
  let hash: Hash | undefined
  for (let raises = 0; hash === undefined; raises++) {
    try {
      hash = await write()
    } catch (error) {
      // An earlier replacement can be stuck too. Nobody remembers its price, so the network's answer decides.
      const outbid = stuck !== undefined && raises < RAISES && error instanceof Error && PAYS_TOO_LITTLE.test(error.message)
      if (!outbid) throw error
      gasPrice *= REPLACE_TIMES
    }
  }
  const sent = hash
  let taken = false
  const receipt = await client.waitForTransactionReceipt({
    hash: sent, timeout: 120_000, confirmations: confirmationsOn(client.chain),
    onReplaced: ({ reason }) => { taken = reason !== 'repriced' },
  }).catch((cause) => { throw new Unconfirmed(sent, gasPrice, { cause }) })
  // Another program with the same wallet can use the number for something else. The receipt is then about that.
  if (taken) return { status: 'failed', reason: `Transaction ${sent} did not happen. ${receipt.transactionHash} took its place.` }
  if (receipt.status !== 'success') return { status: 'failed', reason: `Transaction ${receipt.transactionHash} was reverted.` }
  return { status: 'sent', hash: receipt.transactionHash, gasUsed: receipt.gasUsed }
}

/**
 * Waits for an earlier transaction of this wallet, perhaps from a keeper that was stopped halfway. Until it is through,
 * the same job still looks undone and would be sent a second time. If it never gets through, its number is returned: a new
 * transaction with the same number takes its place, so only one of the two can happen.
 */
async function stuckNonce(client: Client, { account: { address } }: Wallet): Promise<number | undefined> {
  let done = 0
  for (let check = 0; check < CHECKS_FOR_PENDING; check++) {
    const [mined, all] = await Promise.all([
      client.getTransactionCount({ address }), client.getTransactionCount({ address, blockTag: 'pending' }),
    ])
    if (all <= mined) return undefined
    done = mined
    await sleep(client.pollingInterval)
  }
  return done
}
