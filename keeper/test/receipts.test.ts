import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TransactionReceiptNotFoundError, type Hash, type TransactionReceipt } from 'viem'
import { findReceipt } from '../src/receipts.ts'

const hash = `0x${'a'.repeat(64)}` as Hash
const receipt = { transactionHash: hash } as TransactionReceipt
const knows = { getTransactionReceipt: async () => receipt }
const forgot = { getTransactionReceipt: async () => { throw new TransactionReceiptNotFoundError({ hash }) } }
const down = { getTransactionReceipt: async () => { throw new Error('no answer') } }

test('an endpoint that forgot an old receipt does not make it disappear', async () => {
  assert.equal(await findReceipt([forgot, knows], hash), receipt)
  assert.equal(await findReceipt([down, knows], hash), receipt)
})
test('a receipt is missing only when every endpoint says so', async () => {
  assert.equal(await findReceipt([forgot, forgot], hash), undefined)
  await assert.rejects(findReceipt([down, forgot], hash), /no answer/)
  await assert.rejects(findReceipt([forgot, down], hash), /no answer/)
})
