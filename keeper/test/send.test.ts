import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NotEnoughGas, priceToReplace, send, Unconfirmed, type Call, type Client, type Wallet } from '../src/send.ts'

const PRICE = 200_000_000n
const CALL: Call = { address: '0x0000000000000000000000000000000000000001', abi: [], functionName: 'seal', args: [] }

/** A chain that has mined five transactions of the wallet and knows of `known`. */
const MINED = { status: 'success', gasUsed: 100n, transactionHash: '0x1' }
type Watching = { onReplaced?: (what: { reason: string }) => void }
type Setup = { refuseUpTo?: bigint; refusal?: string; balance?: bigint }
async function attempt(known: number, receipt: (how: Watching) => Promise<object> = async () => MINED, prices = {}, { refuseUpTo = 0n, refusal = 'replacement transaction underpriced', balance = 10n ** 18n }: Setup = {}) {
  const sent: { nonce?: number; gasPrice: bigint }[] = []
  const client = {
    pollingInterval: 0, chain: { id: 31337 },
    getTransactionCount: async ({ blockTag }: { blockTag?: string }) => (blockTag === 'pending' ? known : 5),
    estimateContractGas: async () => 100n,
    getGasPrice: async () => PRICE,
    getBalance: async () => balance,
    waitForTransactionReceipt: receipt,
  }
  const wallet = {
    account: { address: CALL.address },
    writeContract: async (request: { nonce?: number; gasPrice: bigint }) => { sent.push(request); if (request.gasPrice <= refuseUpTo) throw new Error(refusal); return '0x1' },
  }
  const result = await send(client as unknown as Client, wallet as unknown as Wallet, CALL, 'Close', prices).catch((error: Error) => error)
  return { sent, result }
}
async function sentWith(...how: Parameters<typeof attempt>) {
  const { sent, result } = await attempt(...how)
  if (result instanceof Error) throw result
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
  await assert.rejects(sentWith(5, async () => { throw new Error('timed out') }), (error) => error instanceof Unconfirmed && error.hash === '0x1' && error.gasPrice === PRICE)
})
test('a cheap transaction that lies around is replaced at the normal price, not at twice that', async () => {
  const prices = { first: PRICE / 2n, replacement: priceToReplace(PRICE / 2n, PRICE) }
  assert.equal((await sentWith(5, undefined, prices))[0]?.gasPrice, PRICE / 2n)
  assert.equal((await sentWith(6, undefined, prices))[0]?.gasPrice, PRICE)
  assert.equal(priceToReplace(PRICE, PRICE), PRICE * 2n)
})
test('a replacement that got stuck as well is outbid in steps, whatever it had paid', async () => {
  const { sent, result } = await attempt(6, undefined, {}, { refuseUpTo: PRICE * 2n })
  assert.deepEqual(sent.map(({ gasPrice }) => gasPrice), [PRICE * 2n, PRICE * 4n])
  assert.ok(sent.every(({ nonce }) => nonce === 5), 'only one of them can ever happen')
  assert.ok(!(result instanceof Error) && result.status === 'sent')
  assert.equal((await attempt(6, undefined, {}, { refuseUpTo: PRICE * 2n, refusal: 'already known' })).sent.length, 2)
})
test('outbidding ends at a limit and never spends more than the wallet has', async () => {
  const endless = await attempt(6, undefined, {}, { refuseUpTo: PRICE * 1000n })
  assert.deepEqual(endless.sent.map(({ gasPrice }) => gasPrice / PRICE), [2n, 4n, 8n, 16n])
  assert.match(String(endless.result), /underpriced/)
  const poor = await attempt(6, undefined, {}, { refuseUpTo: PRICE * 1000n, balance: 120n * PRICE * 4n })
  assert.deepEqual(poor.sent.map(({ gasPrice }) => gasPrice / PRICE), [2n, 4n])
  assert.ok(poor.result instanceof NotEnoughGas)
})
test('a refusal for another reason, or with nothing stuck, is not answered with a higher fee', async () => {
  assert.equal((await attempt(6, undefined, {}, { refuseUpTo: PRICE * 1000n, refusal: 'connection reset' })).sent.length, 1)
  assert.equal((await attempt(5, undefined, {}, { refuseUpTo: PRICE * 1000n })).sent.length, 1)
})
test('a transaction that another one took the place of is not reported as done', async () => {
  const taken = (reason: string) => attempt(5, async ({ onReplaced }) => { onReplaced?.({ reason }); return { ...MINED, transactionHash: '0x2' } })
  for (const reason of ['replaced', 'cancelled']) {
    const { result } = await taken(reason)
    assert.ok(!(result instanceof Error) && result.status === 'failed' && /0x2 took its place/.test(result.reason))
  }
  const { result } = await taken('repriced')
  assert.ok(!(result instanceof Error) && result.status === 'sent' && result.hash === '0x2', 'the same call at another price: the hash that was mined')
})
