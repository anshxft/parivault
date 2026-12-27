/**
 * A whole shortage on a local chain: deposits, a lock, a run, then the real keeper command does the rest.
 * Encryption is Zama's cleartext test stack, so the amounts can be checked. Needs Foundry. Sends nothing to a public chain.
 */
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { createTestClient, http, parseEther, publicActions, type Address } from 'viem'
import { fundAbi } from '../../web/src/fund/abi.ts'

const PORT = 8561
const CHEATCODES = '0x7109709ECfa91a80626fF3989D68f67F5b1DD12D'
const RPC = `http://127.0.0.1:${PORT}`
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const home = mkdtempSync(join(tmpdir(), 'keeper-'))
const chain = createTestClient({ mode: 'anvil', transport: http(RPC, { retryCount: 0 }) }).extend(publicActions)
// Anything already listening here would quietly take the place of a fresh chain.
if (await chain.getChainId().then(() => true, () => false)) throw new Error(`Port ${PORT} is in use. Stop what runs there first.`)
const node = spawn('anvil', ['--port', String(PORT), '--disable-code-size-limit'], { stdio: 'ignore' })
// Short paths, because Windows refuses the long ones Forge would build inside this project. The cache is kept between runs.
const records = {
  FOUNDRY_BROADCAST: join(home, 'broadcast'),
  FOUNDRY_CACHE_PATH: join(tmpdir(), 'parivault-rehearsal-cache'),
}
let fund: Address

before(async () => {
  // A home folder of its own, so the test never sees the real wallets.
  mkdirSync(join(home, '.foundry', 'keystores'), { recursive: true })
  cpSync(here('fixtures/test-wallet.json'), join(home, '.foundry', 'keystores', 'test-wallet'))
  for (let tries = 0; ; tries++) {
    try { await chain.getChainId(); break } catch (error) { if (tries > 60) throw error }
    await sleep(500)
  }
})
after(() => { node.kill() })

test('the keeper carries a shortage from the run to the published totals', { timeout: 300_000 }, async () => {
  await forge(['test', '--match-path', 'test/fork/LocalStack.t.sol'])
  // The stack calls Foundry's cheatcode address to pause gas counting. On a real node nothing is there, so the call
  // would fail. A contract that does nothing (one STOP instruction) lets it pass.
  await chain.setCode({ address: CHEATCODES, bytecode: '0x00' })
  const opened = await step('open()')
  fund = opened.match(/fund: contract Parivault (0x[0-9a-fA-F]{40})/)![1] as Address

  assert.match(await keeper(), /Nothing to do\. Round 1 is open, wallets so far: 3/)
  await pass(5 * 60)
  assert.match(await keeper(), /Due: Close round 1/)
  assert.equal(await round(), 0n, 'looking must not send anything')
  const announced = await keeper('--send')
  assert.match(announced, /Close round 1: done/)
  assert.doesNotMatch(announced, /Start lock/, 'a whole round of notice comes first')
  assert.equal(await round(), 1n)
  await pass(5 * 60)
  assert.match(await keeper('--send'), /Close round 2: done[\s\S]*Start lock 1: done/)
  assert.equal(await round(), 2n)

  await step('run(address)', fund)
  await pass(5 * 60)
  const second = await secondWallet()
  const both = (await inOneBlock([keeper('--send', '--account', second), keeper('--send')])).join('\n')
  assert.equal(count(both, /Close round 3: done/g), 1, 'one of two keepers closes the round')
  assert.equal(count(both, /Close round 3: skipped, somebody else was faster/g), 1, 'and the other does not call that a failure')
  assert.equal(await round(), 3n)
  const closed = await keeper('--send', '--pay-holders')
  assert.equal(count(closed, /Pay 0x\w+: done/g), 3)
  assert.match(await keeper('--pay-holders'), /Nothing to do/)

  await pass(60 * 60)
  const last = await keeper('--send')
  assert.match(last, /Return lock 1 to the cash side: done/)
  assert.match(last, /Publish the totals of round 1: done/)
  assert.match(last, /Publish the totals of round 3: done/)
  assert.match(await keeper(), /Nothing to do/)

  await step('check(address)', fund)
})

const round = () => chain.readContract({ address: fund, abi: fundAbi, functionName: 'currentEpoch' })
/** A keeper of somebody else, with a wallet of its own. */
async function secondWallet(): Promise<string> {
  const made = await output('cast', ['wallet', 'new', join(home, '.foundry', 'keystores'), 'second-wallet', '--unsafe-password', 'testpassword'], {})
  await chain.setBalance({ address: made.match(/0x[0-9a-fA-F]{40}/)![0] as Address, value: parseEther('1') })
  return 'second-wallet'
}
/** Holds the next block back until each of them has sent something, so that neither sees the other's work before it sends. */
async function inOneBlock<T>(runs: Promise<T>[]): Promise<T[]> {
  await chain.setAutomine(false)
  try {
    for (let tries = 0; (await chain.getTxpoolStatus()).pending < runs.length; tries++) {
      if (tries > 100) throw new Error('Not everybody sent a transaction.')
      await sleep(300)
    }
  } finally {
    await chain.mine({ blocks: 1 })
    await chain.setAutomine(true)
  }
  return Promise.all(runs)
}
const count = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].length
async function pass(seconds: number) {
  await chain.increaseTime({ seconds })
  await chain.mine({ blocks: 1 })
}

// The test library hides part of the gas from Forge's own estimate, hence the multiplier.
function step(signature: string, ...args: string[]) {
  const command = ['script', 'script/Rehearse.s.sol', '--sig', signature, ...args, '--rpc-url', RPC, '--broadcast', '--slow', '--gas-estimate-multiplier', '300']
  return forge(command)
}
function forge(command: string[]) {
  const env = { ...process.env, ANVIL_RPC_URL: RPC, LOCAL_STACK: 'true', ...records }
  return output('forge', command, { cwd: here('../../contracts'), env })
}
function keeper(...args: string[]) {
  const command = [here('../src/keeper.ts'), '--rpc', RPC, '--fund', fund, '--from-block', '0', '--account', 'test-wallet', ...args]
  return output(process.execPath, command, { env: { ...process.env, HOME: home, USERPROFILE: home } }, 'testpassword\n')
}
function output(file: string, args: string[], options: object, typed = ''): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(file, args, { maxBuffer: 1 << 26, ...options }, (error, stdout, stderr) =>
      error ? reject(new Error(`${args.slice(0, 5).join(' ')}\n${stdout.slice(-3000)}\n${stderr.slice(-3000)}`)) : resolve(stdout))
    child.stdin!.end(typed)
  })
}
