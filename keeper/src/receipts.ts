import { TransactionReceiptNotFoundError, type Hash, type TransactionReceipt } from 'viem'

type Endpoint = { getTransactionReceipt: (asked: { hash: Hash }) => Promise<TransactionReceipt> }

/**
 * Asks one endpoint after another. The public one forgets receipts after about 10,000 blocks, a little over an hour, and then
 * says they do not exist. So "not found" only counts once every endpoint has said it, and an endpoint that is down says nothing.
 */
export async function findReceipt(endpoints: Endpoint[], hash: Hash): Promise<TransactionReceipt | undefined> {
  let silent: unknown
  for (const endpoint of endpoints) {
    try {
      return await endpoint.getTransactionReceipt({ hash })
    } catch (error) {
      if (!(error instanceof TransactionReceiptNotFoundError)) silent = error
    }
  }
  if (silent !== undefined) throw silent
  return undefined
}
