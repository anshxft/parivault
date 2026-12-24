import { writeFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { bscTestnet as zama } from '@zama-fhe/sdk/node'
import { formatUnits, parseAbi, type Address, type Hash, type Hex } from 'viem'
import { fundAbi } from '../../web/src/fund/abi.ts'
import { openPrivacy } from './private.ts'
import type { Client, Wallet } from './send.ts'
import { EVERYONE, tell, type Actor, type StepName } from './shortage-plan.ts'
import { reason, say } from './terminal.ts'

const READ_TIME_LIMIT = 90_000
const aclAbi = parseAbi(['function persistAllowed(bytes32 handle, address account) view returns (bool)'])
export type Sent = { step: StepName; by: Actor; hash: string }
type Privacy = ReturnType<typeof openPrivacy>
type Story = { client: Client; wallets: Record<Actor, Wallet>; rpc: string; fund: Address; council: Address; runRound: number; transactions: Sent[] }

/** The links first, then the answers: the public totals, each wallet's own payout, and what a stranger gets to see. */
export async function report(story: Story, file?: string) {
  const { client, wallets, fund, transactions } = story
  const contract = { address: fund, abi: fundAbi } as const
  say('The run is over.')
  for (const { step, by, hash } of transactions) console.log(`  ${tell({ name: step, by })}\n    https://testnet.bscscan.com/tx/${hash}`)

  const run = await client.readContract({ ...contract, functionName: 'epochOf', args: [BigInt(story.runRound)] })
  const totals = await tryToRead(story, wallets.manager, (privacy) => privacy.readPublic([run.requested, run.paid, run.solvent]))
  if (totals) {
    console.log(`  Asked for:            ${usdc(totals[run.requested])} USDC`)
    console.log(`  Paid:                 ${usdc(totals[run.paid])} USDC`)
    console.log(`  Fund held enough:     ${totals[run.solvent] ? 'yes' : 'NO'}`)
  }
  const fills = {} as Record<Actor, Hex>
  const own: Partial<Record<Actor, unknown>> = {}
  for (const who of EVERYONE) {
    fills[who] = (await client.readContract({ ...contract, functionName: 'holderOf', args: [wallets[who].account.address] })).lastFill
    const paid = await tryToRead(story, wallets[who], (privacy) => privacy.readOwn(fund, fills[who]))
    if (paid === undefined) continue
    own[who] = paid
    console.log(`  ${who.padEnd(8)} was paid:   ${usdc(paid)} USDC (its latest payout)`)
  }
  // Only worth asking once the same service has shown the amount to its owner. Otherwise "no" could just mean "down".
  const stranger = own.second === undefined ? undefined : await askAsStranger(story, fills.second)
  if (stranger) console.log(`  Wallet 3 asks to read wallet 2's payout: ${stranger.denied ? 'refused' : 'ALLOWED'}. ${stranger.answer}`)

  const complete = totals !== undefined && EVERYONE.every((who) => own[who] !== undefined)
  if (!complete) say('Not every amount could be read. Run the same command again to read them.')
  if (!file) return
  const receipts = await Promise.all(transactions.map(async ({ step, by, hash }) => {
    const receipt = await client.getTransactionReceipt({ hash: hash as Hash })
    return { step, by, what: tell({ name: step, by }), hash, block: Number(receipt.blockNumber), gasUsed: Number(receipt.gasUsed), succeeded: receipt.status === 'success' }
  }))
  const text = (value: unknown) => (typeof value === 'bigint' ? String(value) : value)
  writeFileSync(file, `${JSON.stringify({
    what: 'A shortage played by three test wallets of one person',
    chainId: client.chain.id,
    fund, council: story.council, round: story.runRound + 1,
    wallets: Object.fromEntries(EVERYONE.map((who) => [who, wallets[who].account.address])),
    complete,
    totals: totals && { requested: text(totals[run.requested]), paid: text(totals[run.paid]), fundHeldEnough: totals[run.solvent] },
    latestPayouts: Object.fromEntries(Object.entries(own).map(([who, value]) => [who, text(value)])),
    readBySomeoneElse: stranger,
    transactions: receipts,
  }, null, 2)}\n`)
  say(`Wrote ${file}`)
}

/** Zama's access list on the chain decides. What the service says to a wallet that is not on it is written down as it comes. */
async function askAsStranger(story: Story, payout: Hex) {
  const mayRead = await story.client.readContract({
    address: zama.aclContractAddress as Address, abi: aclAbi, functionName: 'persistAllowed', args: [payout, story.wallets.third.account.address],
  })
  const privacy = openPrivacy(story.client, story.wallets.third, story.rpc)
  try {
    await inTime(privacy.readOwn(story.fund, payout))
    return { denied: false, onAccessList: mayRead, answer: 'The amount was shown.' }
  } catch (error) {
    return { denied: !mayRead, onAccessList: mayRead, answer: reason(error).split('\n')[0]! }
  } finally {
    privacy.close()
  }
}

/** An unreadable amount is reported, never fatal: the transactions are done by now. */
async function tryToRead<T>({ client, rpc }: Story, wallet: Wallet, read: (privacy: Privacy) => Promise<T>): Promise<T | undefined> {
  const privacy = openPrivacy(client, wallet, rpc)
  try {
    return await inTime(read(privacy))
  } catch (error) {
    say(`Could not read an amount: ${reason(error).split('\n')[0]}`)
    return undefined
  } finally {
    privacy.close()
  }
}
const inTime = <T>(work: Promise<T>): Promise<T> =>
  Promise.race([work, sleep(READ_TIME_LIMIT, undefined, { ref: false }).then(() => { throw new Error('Zama took too long to answer.') })])
const usdc = (value: unknown) => (typeof value === 'bigint' ? formatUnits(value, 6) : 'unreadable')
