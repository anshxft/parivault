import { createPublicClient, createWalletClient, defineChain, fallback, http, isAddressEqual, type Account, type Address, type Hash } from 'viem'
import { bscTestnet } from 'viem/chains'
// The website's copy, generated from the compiled contract by `npm run abi`.
import { councilAbi, fundAbi } from '../../web/src/fund/abi.ts'
import { bestEndpoints, tooOld } from './endpoints.ts'
import { rememberWhenOver } from './history.ts'
import { describe, NOTICE, type Job, type Snapshot } from './plan.ts'
import { findReceipt } from './receipts.ts'
import { gasPriceNow, send, type Client, type Result } from './send.ts'

/** The public endpoint refuses wider log queries: some of its servers stop at 10,000 blocks, others at 50,000. */
const LOG_RANGE = 9_500n
const LOG_QUERIES_AT_ONCE = 6
/** Blocks read again on the next look, in case the last ones were replaced. */
const REREAD = 200n
const NOTHING = `0x${'0'.repeat(64)}`
/** Closing a round, the most expensive job, rounded up. */
const CLOSING_GAS = 5_000_000n

/**
 * Test networks only, whatever the endpoint says it is. With several endpoints, the next one answers when one fails.
 * Each is asked for its chain, so that a wrong one in the list cannot be used by accident later.
 */
export async function openChain(rpcs: string[]) {
  const endpoints = await Promise.all(rpcs.map(async (url) => {
    const asked = createPublicClient({ transport: http(url, { retryCount: 1 }) })
    try {
      const [id, block] = await Promise.all([asked.getChainId(), asked.getBlock()])
      return { url, id, blockAt: Number(block.timestamp) }
    } catch {
      return { url } // It does not answer now. `bestEndpoints` says so if none does.
    }
  }))
  const { id, urls } = bestEndpoints(endpoints, Date.now() / 1000)
  const transport = fallback(urls.map((url) => http(url, { batch: true, retryCount: 3 })))
  const chain = id === bscTestnet.id ? bscTestnet : defineChain({ ...bscTestnet, id, name: 'Local' })
  const client: Client = createPublicClient({ chain, transport })
  const walletFor = (account: Account) => createWalletClient({ chain, transport, account })
  const each = urls.map((url) => createPublicClient({ chain, transport: http(url, { batch: true, retryCount: 3 }) }))
  const receiptOf = (hash: Hash) => findReceipt(each, hash)
  return { client, walletFor, receiptOf }
}

export async function connect(rpcs: string[], address: Address, account?: Account) {
  const { client, walletFor } = await openChain(rpcs)
  const wallet = account && walletFor(account)
  const fund = { address, abi: fundAbi } as const
  const read = <T>(functionName: 'currentEpoch' | 'epochStartedAt' | 'epochLength' | 'currentCrowd' | 'minCrowd' | 'disclosureDelay' | 'trancheCount') =>
    client.readContract({ ...fund, functionName }) as Promise<T>

  const seen = new Set<Address>()
  let readFrom: bigint | undefined
  // Without the memory every look would read the whole history, which only grows.
  const roundAt = rememberWhenOver(async (id): Promise<Snapshot['closedRounds'][number]> => {
    const e = await client.readContract({ ...fund, functionName: 'epochOf', args: [BigInt(id)] })
    return { id, closedAt: Number(e.sealedAt), crowd: e.crowd, disclosed: e.disclosed }
  }, (round, { minCrowd }: { minCrowd: number }) => round.closedAt > 0 && (round.disclosed || round.crowd < minCrowd))
  const lockAt = rememberWhenOver(async (id): Promise<Snapshot['locks'][number]> => {
    const t = await client.readContract({ ...fund, functionName: 'trancheOf', args: [BigInt(id)] })
    return { id, announcedIn: Number(t.announcedIn), unlocksAt: Number(t.unlocksAt), returned: t.returned }
  }, (lock, { round }: { round: number }) => lock.returned || (lock.unlocksAt === 0 && lock.announcedIn + NOTICE < round))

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
    if (tooOld(client.chain.id, Number(block.timestamp), Date.now() / 1000)) throw new Error('The endpoint is stuck on an old block.')
    const [closedRounds, locks, unpaid] = await Promise.all([
      Promise.all(upTo(epoch).map((id) => roundAt(id, { minCrowd }))),
      Promise.all(upTo(lockCount).map((id) => lockAt(id, { round: Number(epoch) }))),
      withHolders ? waitingHolders(epoch, fromBlock, block.number) : [],
    ])
    return {
      now: Number(block.timestamp),
      round: Number(epoch),
      closesAt: Number(startedAt + length),
      roundLength: Number(length),
      crowd,
      minCrowd,
      disclosureDelay: Number(delay),
      closedRounds,
      locks,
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

  /** How many more rounds the wallet could close at today's price. */
  async function roundsOfGas(): Promise<number | undefined> {
    if (!wallet) return undefined
    const [balance, price] = await Promise.all([client.getBalance({ address: wallet.account.address }), gasPriceNow(client)])
    return Number(balance / (CLOSING_GAS * price))
  }

  /** The keeper needs no rights. A council key on a server that is always on would be a risk for nothing. */
  async function isOnCouncil(): Promise<boolean> {
    if (!wallet) return false
    const me = wallet.account.address
    const manager = await client.readContract({ ...fund, functionName: 'manager' })
    if (isAddressEqual(manager, me)) return true
    if (!await client.getCode({ address: manager })) return false
    return client.readContract({ address: manager, abi: councilAbi, functionName: 'isMember', args: [me] })
  }

  return { snapshot, run, roundsOfGas, isOnCouncil }
}

export type Fund = Pick<Awaited<ReturnType<typeof connect>>, 'snapshot' | 'run' | 'roundsOfGas'>

function callFor(job: Job) {
  switch (job.do) {
    case 'returnLock': return { functionName: 'returnTranche', args: [BigInt(job.id)] } as const
    case 'startLock': return { functionName: 'startTranche', args: [BigInt(job.id)] } as const
    case 'closeRound': return { functionName: 'seal', args: [] } as const
    case 'payHolder': return { functionName: 'settle', args: [job.holder] } as const
    case 'openTotals': return { functionName: 'disclose', args: [BigInt(job.round)] } as const
  }
}

const upTo = (count: bigint) => Array.from({ length: Number(count) }, (_, i) => i)
