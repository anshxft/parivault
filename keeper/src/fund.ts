import { createPublicClient, createWalletClient, defineChain, http, type Account, type Address } from 'viem'
import { bscTestnet } from 'viem/chains'
// The website's copy, generated from the compiled contract by `npm run abi`.
import { fundAbi } from '../../web/src/fund/abi.ts'
import { describe, type Job, type Snapshot } from './plan.ts'
import { send, type Client, type Result } from './send.ts'

/** The public endpoint refuses wider log queries: some of its servers stop at 10,000 blocks, others at 50,000. */
const LOG_RANGE = 9_500n
const LOG_QUERIES_AT_ONCE = 6
/** Blocks read again on the next look, in case the last ones were replaced. */
const REREAD = 200n
const NOTHING = `0x${'0'.repeat(64)}`
const LOCAL_CHAIN = 31337

/** Test networks only, whatever the endpoint says it is. */
export async function openChain(rpc: string) {
  const transport = http(rpc, { batch: true, retryCount: 3 })
  const id = await createPublicClient({ transport }).getChainId()
  if (id !== bscTestnet.id && id !== LOCAL_CHAIN) throw new Error(`Chain ${id} is not BNB testnet.`)
  const chain = id === bscTestnet.id ? bscTestnet : defineChain({ ...bscTestnet, id, name: 'Local' })
  const client: Client = createPublicClient({ chain, transport })
  const walletFor = (account: Account) => createWalletClient({ chain, transport, account })
  return { client, walletFor }
}

export async function connect(rpc: string, address: Address, account?: Account) {
  const { client, walletFor } = await openChain(rpc)
  const wallet = account && walletFor(account)
  const fund = { address, abi: fundAbi } as const
  const read = <T>(functionName: 'currentEpoch' | 'epochStartedAt' | 'epochLength' | 'currentCrowd' | 'minCrowd' | 'disclosureDelay' | 'trancheCount') =>
    client.readContract({ ...fund, functionName }) as Promise<T>

  const seen = new Set<Address>()
  let readFrom: bigint | undefined

  async function snapshot(withHolders: boolean, fromBlock: bigint): Promise<Snapshot> {
    const [block, epoch, startedAt, length, crowd, minCrowd, delay, lockCount] = await Promise.all([
      client.getBlock(),
      read<bigint>('currentEpoch'),
      read<bigint>('epochStartedAt'),
      read<bigint>('epochLength'),
      read<number>('currentCrowd'),
      read<number>('minCrowd'),
      read<bigint>('disclosureDelay'),
      read<bigint>('trancheCount'),
    ])
    const [epochs, locks, unpaid] = await Promise.all([
      Promise.all(upTo(epoch).map((id) => client.readContract({ ...fund, functionName: 'epochOf', args: [id] }))),
      Promise.all(upTo(lockCount).map((id) => client.readContract({ ...fund, functionName: 'trancheOf', args: [id] }))),
      withHolders ? waitingHolders(epoch, fromBlock, block.number) : [],
    ])
    return {
      now: Number(block.timestamp),
      round: Number(epoch),
      closesAt: Number(startedAt + length),
      crowd,
      minCrowd,
      disclosureDelay: Number(delay),
      closedRounds: epochs.map((e, id) => ({ id, closedAt: Number(e.sealedAt), crowd: e.crowd, disclosed: e.disclosed })),
      locks: locks.map((t, id) => ({ id, unlocksAt: Number(t.unlocksAt), returned: t.returned })),
      unpaid,
    }
  }

  /** Wallets with a request from a closed round. A blank move also counts, so paying one reveals nothing. */
  async function waitingHolders(epoch: bigint, fromBlock: bigint, tip: bigint): Promise<Address[]> {
    const starts: bigint[] = []
    for (let start = readFrom ?? fromBlock; start <= tip; start += LOG_RANGE) starts.push(start)
    for (let i = 0; i < starts.length; i += LOG_QUERIES_AT_ONCE) {
      const pages = await Promise.all(starts.slice(i, i + LOG_QUERIES_AT_ONCE).map((start) => {
        // Servers behind the endpoint differ by a few blocks, so an exact tip can be refused.
        const end = start + LOG_RANGE - 1n
        return client.getContractEvents({ ...fund, eventName: 'Moved', fromBlock: start, toBlock: end < tip ? end : 'latest' })
      }))
      for (const log of pages.flat()) if (log.args.holder) seen.add(log.args.holder)
    }
    readFrom = tip - REREAD > fromBlock ? tip - REREAD : fromBlock
    const found = await Promise.all([...seen].map(async (holder) => {
      const h = await client.readContract({ ...fund, functionName: 'holderOf', args: [holder] })
      return h.requested !== NOTHING && h.requestEpoch < epoch ? holder : undefined
    }))
    return found.filter((holder) => holder !== undefined)
  }

  async function run(job: Job): Promise<Result> {
    if (!wallet) throw new Error('No wallet is open.')
    return send(client, wallet, { ...fund, ...callFor(job) }, describe(job))
  }

  return { snapshot, run }
}

export type Fund = Awaited<ReturnType<typeof connect>>

function callFor(job: Job) {
  switch (job.do) {
    case 'returnLock': return { functionName: 'returnTranche', args: [BigInt(job.id)] } as const
    case 'closeRound': return { functionName: 'seal', args: [] } as const
    case 'payHolder': return { functionName: 'settle', args: [job.holder] } as const
    case 'openTotals': return { functionName: 'disclose', args: [BigInt(job.round)] } as const
  }
}

const upTo = (count: bigint) => Array.from({ length: Number(count) }, (_, i) => BigInt(i))
