// Runs the tests, asks the chain and Sourcify, and writes what came back. Usage: node evidence/generate.mjs
// mutations.json, proofs.json and testnet-run.json come from longer runs of their own: see evidence/README.md.
// The site keeps its old copy until evidence/publish.mjs replaces it.
import { execFile } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openChain } from '../keeper/src/fund.ts'
import { BACKUP_RPC, LIVE_BLOCK, LIVE_FUND, PUBLIC_RPC } from '../keeper/src/options.ts'
import { EVIDENCE, GUARD, LIMITS, readJson, readText, ROOT, sha256, sourceHash } from './lib.mjs'

const CHAIN_ID = 97
/** The first job of the keeper with a wallet of its own: it published the totals of round 1. */
const KEEPER_JOB = { do: 'openTotals', round: 1, hash: '0x940b3cbb0bc7ff776da5da2f94ce696532c07864bfd02395a609ccdff8bc5bc0' }
const KEEPER_RUN = 'https://github.com/anshxft/parivault/actions/runs/52076283334'
const write = (name, value) => writeFileSync(join(EVIDENCE, name), `${JSON.stringify(value, null, 2)}\n`)

const [contracts, web, keeper, deployment, keeperRun] = await Promise.all([contractTests(), nodeTests('web'), nodeTests('keeper'), readDeployment(), readKeeperRun()])
const cost = await measureCost()
write('tests.json', { contracts: contracts.counts, web, keeper })
write('benchmarks.json', { limits: LIMITS, guard: GUARD, before: readJson(join(EVIDENCE, 'inputs/cost-v2.json')), after: { cost } })
write('scenarios.json', scenarios(contracts.passed))
write('deployment.json', deployment)
write('keeper-run.json', keeperRun)
copyBrowserResults()
writeIndex()
const failed = [contracts.counts, web, keeper].reduce((sum, { failed }) => sum + failed, 0)
console.log(failed ? `${failed} tests failed.` : 'Every test passed. The evidence is written.')
process.exitCode = failed ? 1 : 0

async function contractTests() {
  const output = await run('forge', ['test', '--no-match-path', 'test/fork/*', '--json'], 'contracts')
  const suites = JSON.parse(output.slice(output.indexOf('{"')))
  const tests = Object.entries(suites).flatMap(([suite, { test_results }]) =>
    Object.entries(test_results).map(([name, result]) => ({ suite: suite.split(':')[1], name: name.split('(')[0], ok: result.status === 'Success' })))
  const bySuite = Object.groupBy(tests, ({ suite }) => suite)
  return {
    passed: new Set(tests.filter(({ ok }) => ok).map(({ name }) => name)),
    counts: {
      passed: tests.filter(({ ok }) => ok).length,
      failed: tests.filter(({ ok }) => !ok).length,
      suites: Object.fromEntries(Object.entries(bySuite).map(([suite, list]) => [suite, list.map(({ name, ok }) => ({ name, ok }))])),
    },
  }
}

/** The encrypted work of each call, as the network counts it, printed by the test that also limits it. */
async function measureCost() {
  const output = await run('forge', ['test', '--match-test', 'test_hcuStaysInsideProtocolLimits', '-vv'], 'contracts')
  const cost = {}
  for (const [, call, what, amount] of output.matchAll(/^ *(.+) (total|depth): (\d+)/gm)) cost[call] = { ...cost[call], [what]: Number(amount) }
  if (!cost.seal) throw new Error('The cost of a seal was not measured.')
  return cost
}

async function nodeTests(folder) {
  const output = await run('npm', ['test'], folder)
  const count = (what) => Number(new RegExp(`^(?:#|ℹ) ${what} (\\d+)`, 'm').exec(output)?.[1] ?? NaN)
  const counts = { passed: count('pass'), failed: count('fail') }
  if (Number.isNaN(counts.passed) || Number.isNaN(counts.failed)) throw new Error(`The ${folder} tests did not run:\n${output.slice(-600)}`)
  return counts
}

/** The ten stories, and whether the encrypted contract gave the same numbers in the run above. */
function scenarios(passed) {
  const { stories } = readJson(join(ROOT, 'contracts/test/vectors/scenarios.json'))
  return {
    unit: 'One millionth of a USDC. Ratios are in 1/4096ths.',
    scenarios: stories.map(({ id, name, deposits, steps }) => ({
      id, name, people: deposits.length,
      contractAgrees: [...passed].some((test) => test.startsWith(`test_${id}_`)),
      rounds: steps.map(({ expected }) => ({ requested: expected.requested, paid: expected.paid, fill: expected.fill, pay: expected.pay, cashAfter: expected.liquid, locked: expected.locked })),
    })),
  }
}

async function readDeployment() {
  const call = (data) => rpc('eth_call', [{ to: LIVE_FUND, data }, 'latest'])
  const [chainId, block, code, manager, epoch] = await Promise.all([
    rpc('eth_chainId', []), rpc('eth_blockNumber', []), rpc('eth_getCode', [LIVE_FUND, 'latest']),
    call('0x481c6a75'), call('0x76671808'),
  ])
  if (Number(chainId) !== CHAIN_ID) throw new Error('The endpoint is not BNB testnet.')
  const council = `0x${manager.slice(-40)}`
  const [fundSource, councilSource] = await Promise.all([sourcify(LIVE_FUND), sourcify(council)])
  const local = readText(join(ROOT, 'contracts/src/Parivault.sol'))
  return {
    chainId: CHAIN_ID, fund: LIVE_FUND, council, deployedInBlock: LIVE_BLOCK, readAtBlock: Number(block),
    codeSha256: sha256(code), codeBytes: (code.length - 2) / 2, roundsClosed: Number(epoch),
    sourcify: { fund: fundSource.match, council: councilSource.match },
    // False between a change to the contract and its redeployment.
    repositoryMatchesLive: fundSource.source === local,
  }
}

/** Everything but the hash comes from the receipt. */
async function readKeeperRun() {
  const { receiptOf } = await openChain([PUBLIC_RPC, BACKUP_RPC])
  const receipt = await receiptOf(KEEPER_JOB.hash)
  if (!receipt) throw new Error('The chain does not know the transaction of the keeper.')
  return {
    what: 'A keeper with a wallet of its own published the totals of round 1. It was started by hand, from GitHub. The wallet is not on the council.',
    chainId: CHAIN_ID, fund: LIVE_FUND, keeper: receipt.from,
    job: { ...KEEPER_JOB, block: Number(receipt.blockNumber), gasUsed: Number(receipt.gasUsed), succeeded: receipt.status === 'success' },
    log: KEEPER_RUN,
  }
}

async function sourcify(address) {
  const response = await fetch(`https://sourcify.dev/server/v2/contract/${CHAIN_ID}/${address}?fields=sources`, { signal: AbortSignal.timeout(30_000) })
  if (response.status === 404) return { match: 'none' }
  // A service that is down has not said that the source does not match.
  if (!response.ok) throw new Error(`Sourcify answered with ${response.status}. Try again later.`)
  const body = await response.json()
  return { match: body.match ?? 'none', source: body.sources?.['src/Parivault.sol']?.content.replaceAll('\r\n', '\n') }
}

async function rpc(method, params) {
  for (const url of [PUBLIC_RPC, BACKUP_RPC]) {
    try {
      const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(15_000) })
      const { result } = await response.json()
      if (result !== undefined) return result
    } catch (error) {
      console.error(`${url} did not answer ${method}: ${error.message}`)
    }
  }
  throw new Error(`No endpoint answered ${method}.`)
}

/** Playwright takes a while, so its last results are picked up here instead of run again. */
function copyBrowserResults() {
  const path = join(ROOT, 'web/test-results/results.json')
  if (!existsSync(path)) return
  const report = readJson(path)
  if (report.errors?.length) throw new Error(`The browser tests did not run properly: ${report.errors[0].message}`)
  const specs = (suite) => [...(suite.specs ?? []), ...(suite.suites ?? []).flatMap(specs)]
  const runs = report.suites.flatMap(specs).flatMap(({ title, tests }) => tests.map(({ projectName, status }) => ({ title, projectName, status })))
  const count = (list, wanted) => list.filter(({ status }) => status === wanted).length
  write('browsers.json', {
    ranAt: report.stats.startTime,
    note: 'Run by Playwright on a computer. WebKit is not Safari on an iPhone, and the phones are screen sizes, not devices.',
    browsers: report.config.projects.map(({ name }) => {
      const list = runs.filter(({ projectName }) => projectName === name)
      return { browser: name, passed: count(list, 'expected'), failed: count(list, 'unexpected'), skipped: count(list, 'skipped') }
    }),
    checks: [...new Set(runs.map(({ title }) => title))],
  })
}

function writeIndex() {
  const files = [
    { file: 'deployment.json', title: 'The live contracts', kind: 'on-chain', what: 'Addresses, code and whether Sourcify matches the source.' },
    { file: 'testnet-run.json', title: 'Three rounds on BNB testnet', kind: 'on-chain', what: 'A normal round, a shortage and a recovery: every transaction, what each round paid, and whether the books add up.' },
    { file: 'keeper-run.json', title: 'A job done by the keeper', kind: 'on-chain', what: 'A wallet with no special rights published the totals of round 1.' },
    { file: 'benchmarks.json', title: 'What the encryption costs', kind: 'local test', what: 'Encrypted work for each call, before and after the last change, next to the limits of the network.' },
    { file: 'scenarios.json', title: 'Ten stories', kind: 'local test', what: 'What each round paid, from a normal day to locks that never return.' },
    { file: 'tests.json', title: 'Test results', kind: 'local test', what: 'Every contract test by name, and the counts for the website and the keeper.' },
    { file: 'mutations.json', title: 'Safeguards taken out on purpose', kind: 'local test', what: 'One safeguard removed at a time, and which test noticed.' },
    { file: 'proofs.json', title: 'Proofs of the arithmetic', kind: 'local test', what: 'What holds for every amount in a round, and wrong rules that the proof has to catch.' },
    { file: 'browsers.json', title: 'Browser checks', kind: 'local test', what: 'The site in Chromium, Firefox, WebKit and phone sizes.' },
  ]
  const index = {
    generatedAt: new Date().toISOString(),
    contractSource: sourceHash(),
    files: files.map((entry) => {
      const path = join(EVIDENCE, entry.file)
      return existsSync(path) ? { ...entry, status: 'ready', sha256: sha256(readText(path)) } : { ...entry, status: 'pending' }
    }),
  }
  write('index.json', index)
}

/** Test runners exit with an error when a test fails. The output says which, so that is not an error here. */
function run(command, args, folder) {
  return new Promise((resolve, reject) =>
    execFile(command, args, { cwd: join(ROOT, folder), maxBuffer: 1 << 28, shell: process.platform === 'win32' && command === 'npm' }, (error, stdout, stderr) =>
      error && !stdout ? reject(new Error(stderr || error.message)) : resolve(stdout)))
}
