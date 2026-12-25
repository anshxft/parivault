/**
 * The shortage command from start to end on a copy of live BNB testnet, with a fund of its own. Amounts are encrypted by
 * Zama's real service and checked by the real contracts. Only the copy receives transactions.
 */
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { createTestClient, encodeDeployData, erc20Abi, getContractAddress, http, parseAbi, parseEther, parseGwei, publicActions, type Address, type Hex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { bscTestnet } from 'viem/chains'
import { councilAbi, fundAbi } from '../../web/src/fund/abi.ts'
import { openChain } from '../src/fund.ts'
import { openKeystore } from '../src/keystore.ts'
import { PUBLIC_RPC } from '../src/options.ts'
import { send, type Call } from '../src/send.ts'
import { findReceipt } from '../src/receipts.ts'
import { problemsOnChain, type StoryFile } from '../src/verify-story.ts'
import { threeAccounts } from '../src/wallets.ts'

// BNB testnet charges 0.1 gwei. Without this the copy would ask ten times as much.
const REAL_PRICE = ['--gas-price', '100000000', '--block-base-fee-per-gas', '0', '--disable-min-priority-fee', '--block-time', '1']
const PORT = 8562
const RPC = `http://127.0.0.1:${PORT}`
const PRIVATE_USDC = '0xbD875FBC6048461f703691793049Da082CeF9e78'
const PUBLIC_USDC = '0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC'
const tokenAbi = parseAbi(['function mint(address,uint256)'])
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const home = mkdtempSync(join(tmpdir(), 'shortage-'))
const copy = createTestClient({ mode: 'anvil', chain: bscTestnet, transport: http(RPC, { retryCount: 0 }) }).extend(publicActions)
if (await copy.getChainId().then(() => true, () => false)) throw new Error(`Port ${PORT} is in use. Stop what runs there first.`)
const node = spawn('anvil', ['--port', String(PORT), '--fork-url', PUBLIC_RPC, ...REAL_PRICE], { stdio: 'ignore' })

before(async () => {
  mkdirSync(join(home, '.foundry', 'keystores'), { recursive: true })
  cpSync(here('fixtures/test-wallet.json'), join(home, '.foundry', 'keystores', 'test-wallet'))
  for (let tries = 0; ; tries++) {
    try { await copy.getChainId(); break } catch (error) { if (tries > 80) throw error }
    await sleep(500)
  }
})
after(() => { node.kill() })

test('three wallets run on a fund that has locked half its money', { timeout: 900_000 }, async () => {
  const key = openKeystore(readFileSync(here('fixtures/test-wallet.json'), 'utf8'), 'testpassword')
  const account = privateKeyToAccount(key)
  // This published test key has a life of its own on the real network, so give it a clean account here.
  await copy.setCode({ address: account.address, bytecode: '0x' })
  await copy.setBalance({ address: account.address, value: parseEther('1') })
  const { client, walletFor } = await openChain([RPC])
  const wallet = walletFor(account)
  const codeOf = (name: string) =>
    (JSON.parse(readFileSync(here(`../../contracts/out/${name}.sol/${name}.json`), 'utf8')) as { bytecode: { object: Hex } }).bytecode.object
  const deploy = async (data: Hex) => {
    const receipt = await client.waitForTransactionReceipt({ hash: await wallet.sendTransaction({ data, gasPrice: parseGwei('0.1') }) })
    return receipt.contractAddress as Address
  }
  const nonce = await client.getTransactionCount({ address: account.address })
  const council = getContractAddress({ from: account.address, nonce: BigInt(nonce + 1) })
  const fund = await deploy(encodeDeployData({ abi: fundAbi, bytecode: codeOf('Parivault'), args: [PRIVATE_USDC, council, 300n, 1800n, 3600n, 3, 50_000, 64] }))
  const members = threeAccounts(key).map((a) => a.address) as [Address, Address, Address]
  await deploy(encodeDeployData({ abi: councilAbi, bytecode: codeOf('Council'), args: [fund, members] }))
  const go = async (call: Call) => assert.equal((await send(client, wallet, call, call.functionName)).status, 'sent')
  // Money for interest, so that every step below pays what it would cost on the live fund.
  const reserve = 1_000_000_000_000n
  await go({ address: PUBLIC_USDC, abi: tokenAbi, functionName: 'mint', args: [account.address, reserve] })
  await go({ address: PUBLIC_USDC, abi: erc20Abi, functionName: 'approve', args: [fund, reserve] })
  await go({ address: fund, abi: fundAbi, functionName: 'fundYield', args: [reserve] })

  // Only now a small balance, close to what a faucet gives, so that running out would show.
  await copy.setBalance({ address: account.address, value: parseEther('0.0031') })
  const evidence = join(home, 'evidence.json')
  const shortage = (...more: string[]) =>
    run(['--rpc', RPC, '--fund', fund, '--account', 'test-wallet', '--no-wait', '--recovery', '--low-fees', '--evidence', evidence, ...more])
  const preview = await shortage()
  assert.match(preview.out, /Nothing was sent/, preview.err)
  assert.equal(await round(fund), 0n)

  // With enough for the preparations only, it stops before the first deposit and leaves the round untouched.
  await copy.setBalance({ address: account.address, value: parseEther('0.0021') })
  const poor = await shortage('--send')
  assert.equal(await copy.readContract({ address: fund, abi: fundAbi, functionName: 'currentCrowd' }), 0)
  await copy.setBalance({ address: account.address, value: parseEther('0.0031') })

  const outputs: string[] = []
  for (let i = 0; i < 11; i++) {
    const { out, err } = await shortage('--send')
    outputs.push(out, err)
    const wait = /Next: Wallet \d (closes|opens|returns)/.exec(out)?.[1]
    if (!wait) break
    await pass({ closes: 300, opens: 1800, returns: 3600 }[wait]!)
  }
  const story = outputs.join('\n')
  if (process.env.SHOW) console.log(story)
  // Zama's service cannot decrypt what exists only in this copy, so the story ends here. Real testnet goes on to the amounts.
  assert.match(story, /The story is over/)
  assert.match(story, /Run the same command again to read them/)
  assert.match(poor.err, /to go on safely/)
  const times = (pattern: RegExp) => [...story.matchAll(pattern)].length
  assert.equal(times(/asks for everything back: done/g), 3)
  assert.equal(times(/collects its share: done/g), 3)
  assert.equal(times(/starts the lock: done/g), 1)
  assert.equal(times(/sends a blank move: done/g), 1)
  assert.equal(times(/collects the rest: done/g), 1)
  assert.equal(times(/asks for 100 USDC on a normal day: done/g), 1)
  assert.equal(times(/collects its 100 USDC in full: done/g), 1)
  const e = await copy.readContract({ address: fund, abi: fundAbi, functionName: 'epochOf', args: [2n] })
  assert.equal(e.crowd, 3)
  assert.equal(e.disclosed, true)
  assert.equal((await copy.readContract({ address: fund, abi: fundAbi, functionName: 'trancheOf', args: [0n] })).returned, true)
  assert.ok((await copy.readContract({ address: fund, abi: fundAbi, functionName: 'yieldCommitted' })) > 0n)
  const written = JSON.parse(readFileSync(evidence, 'utf8')) as { complete: boolean; transactions: { succeeded: boolean }[] } & StoryFile
  assert.equal(written.complete, false, 'nothing could be read here, and the file must say so')
  assert.deepEqual(written.rounds.map(({ name, round }) => [name, round]), [['normal', 2], ['shortage', 3], ['recovery', 4]])
  assert.equal(written.books, undefined)
  assert.ok(written.transactions.every((t) => t.succeeded))
  // The same check that `evidence/validate.mjs --live` makes on the public chain.
  // Asking again without sending gives the same file, from the diary and the chain.
  const first = readFileSync(evidence, 'utf8')
  assert.match((await shortage()).out, /The story is over/)
  assert.equal(readFileSync(evidence, 'utf8'), first)
  assert.deepEqual(await problemsOnChain(client, (hash) => findReceipt([client], hash), written), [])
  if (process.env.SHOW) console.table(written.transactions)
})

const round = (fund: Address) => copy.readContract({ address: fund, abi: fundAbi, functionName: 'currentEpoch' })
async function pass(seconds: number) {
  await copy.increaseTime({ seconds })
  await copy.mine({ blocks: 1 })
}
function run(args: string[]): Promise<{ out: string; err: string }> {
  return new Promise((resolve) => {
    const env = { ...process.env, HOME: home, USERPROFILE: home }
    const child = execFile(process.execPath, [here('../src/shortage.ts'), ...args], { env, maxBuffer: 1 << 24 }, (_error, out, err) => resolve({ out, err }))
    child.stdin!.end('testpassword\n')
  })
}
