import assert from 'node:assert/strict'
import { test } from 'node:test'
import { send, Unconfirmed, type Call, type Client, type Wallet } from '../src/send.ts'

const PRICE = 200_000_000n
const CALL: Call = { address: '0x0000000000000000000000000000000000000001', abi: [], functionName: 'seal', args: [] }

/** A chain that has mined five transactions of the wallet and knows of `known`. */
async function sentWith(known: number, receipt = async () => ({ status: 'success', gasUsed: 100n })) {
  const sent: { nonce?: number; gasPrice: bigint }[] = []
  const client = {
    pollingInterval: 0, chain: { id: 31337 },
    getTransactionCount: async ({ blockTag }: { blockTag?: string }) => (blockTag === 'pending' ? known : 5),
    estimateContractGas: async () => 100n,
    getGasPrice: async () => PRICE,
    getBalance: async () => 10n ** 18n,
    waitForTransactionReceipt: receipt,
  }
  const wallet = {
    account: { address: CALL.address },
    writeContract: async (request: { nonce?: number; gasPrice: bigint }) => { sent.push(request); return '0x1' },
  }
  await send(client as unknown as Client, wallet as unknown as Wallet, CALL, 'Close')
  return sent
}

test('a transaction that never gets through is replaced under its own number, at a higher fee', async () => {
  const [only, ...more] = await sentWith(6)
  assert.equal(more.length, 0)
  assert.equal(only?.nonce, 5)
  assert.equal(only?.gasPrice, PRICE * 2n)
})
test('normally the wallet picks the number and pays the usual fee', async () => {
  const [only] = await sentWith(5)
  assert.equal(only?.nonce, undefined)
  assert.equal(only?.gasPrice, PRICE)
})
test('a transaction that nobody has seen in a block keeps its hash', async () => {
  await assert.rejects(sentWith(5, async () => { throw new Error('timed out') }), (error) => error instanceof Unconfirmed && error.hash === '0x1')
})
