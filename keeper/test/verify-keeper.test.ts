import assert from 'node:assert/strict'
import { test } from 'node:test'
import { encodeAbiParameters, encodeEventTopics, type Address, type Hash, type Log } from 'viem'
import { fundAbi } from '../../web/src/fund/abi.ts'
import { problemsWithKeeper, type KeeperFile } from '../src/verify-keeper.ts'
import type { Receipt } from '../src/verify-story.ts'

const FUND: Address = '0x00000000000000000000000000000000000000f1'
const KEEPER: Address = '0x00000000000000000000000000000000000000a1'
const MEMBER: Address = '0x00000000000000000000000000000000000000c1'
const OTHER: Address = '0x00000000000000000000000000000000000000d1'
const HASH = `0x${'1'.repeat(64)}` as Hash
const file: KeeperFile = { chainId: 97, fund: FUND, keeper: KEEPER, job: { do: 'openTotals', round: 1, hash: HASH, block: 10, gasUsed: 100 } }

function published(epoch: bigint, address = FUND): Log {
  const event = fundAbi.find((item) => item.type === 'event' && item.name === 'EpochDisclosed')
  assert.ok(event && event.type === 'event')
  const plain = event.inputs.filter(({ indexed }) => !indexed)
  return {
    address, topics: encodeEventTopics({ abi: fundAbi, eventName: 'EpochDisclosed', args: { epoch } }), data: encodeAbiParameters(plain, [HASH, HASH] as never),
    blockHash: HASH, blockNumber: 10n, logIndex: 0, transactionHash: HASH, transactionIndex: 0, removed: false,
  } as Log
}
const receipt: Receipt = { status: 'success', blockNumber: 10n, gasUsed: 100n, from: KEEPER, to: FUND, logs: [published(0n)] }

test('a keeper run that the chain confirms has no problems', () => {
  assert.deepEqual(problemsWithKeeper(file, FUND, [MEMBER], receipt), [])
})
test('a run of another wallet, round, contract or of the council is refused', () => {
  const wrong = (change: Partial<Receipt>, council = [MEMBER]) => problemsWithKeeper(file, FUND, council, { ...receipt, ...change }).join(' ')
  assert.match(wrong({ from: OTHER }), /another wallet/)
  assert.match(wrong({ to: OTHER }), /another contract/)
  assert.match(wrong({ logs: [published(1n)] }), /did not publish round 1/)
  assert.match(wrong({ logs: [published(0n, OTHER)] }), /did not publish round 1/)
  assert.match(wrong({ status: 'reverted' }), /failed/)
  assert.match(wrong({ blockNumber: 11n }), /another block/)
  assert.match(wrong({ gasUsed: 1n }), /other gas/)
  assert.match(wrong({}, [KEEPER]), /council/)
  assert.match(problemsWithKeeper({ ...file, fund: OTHER, chainId: 56 }, FUND, [MEMBER], receipt).join(' '), /BNB testnet.*another fund/)
})
