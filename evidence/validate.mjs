// Checks the evidence without running anything again. With --live it also asks BNB testnet for every receipt.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { openChain } from '../keeper/src/fund.ts'
import { BACKUP_RPC, LIVE_FUND, PUBLIC_RPC } from '../keeper/src/options.ts'
import { problemsWithKeeper } from '../keeper/src/verify-keeper.ts'
import { problemsInside, problemsOnChain } from '../keeper/src/verify-story.ts'
import { EVIDENCE, GUARD, KINDS, readJson, readText, ROOT, SERVED, sha256, sourceHash } from './lib.mjs'

const live = process.argv.includes('--live')
const problems = []
const notes = []
const expect = (ok, problem) => ok || problems.push(problem)
const index = readJson(join(EVIDENCE, 'index.json'))
const load = (name) => (index.files.find(({ file }) => file === name)?.status === 'ready' ? readJson(join(EVIDENCE, name)) : undefined)

expect(index.contractSource === sourceHash(), 'The contracts changed after the evidence was made. Run evidence/generate.mjs again.')
for (const { file, kind, status, sha256: hash } of index.files) {
  const path = join(EVIDENCE, file)
  expect(KINDS.includes(kind), `${file}: "${kind}" is not a kind of evidence.`)
  expect((status === 'ready') === existsSync(path), `${file}: the index says ${status}, the folder says otherwise.`)
  if (status !== 'ready' || !existsSync(path)) continue
  expect(sha256(readText(path)) === hash, `${file}: changed by hand after it was written.`)
  const served = existsSync(join(SERVED, file)) && readText(join(SERVED, file)) === readText(path)
  if (!served) (live ? problems : notes).push(`${file}: the copy on the site is different. Run evidence/publish.mjs.`)
}

const { contracts, web, keeper } = load('tests.json')
for (const [name, { passed, failed }] of Object.entries({ contracts, web, keeper })) expect(passed > 0 && failed === 0, `${name}: ${failed} tests failed.`)
for (const [call, { total, depth }] of Object.entries(load('benchmarks.json').after.cost)) expect(total <= GUARD.total && depth <= GUARD.depth, `${call} costs more than we allow.`)
for (const { id, contractAgrees } of load('scenarios.json').scenarios) expect(contractAgrees, `Story ${id} was not confirmed on the contract.`)
for (const { name, caughtBy } of load('mutations.json')?.mutations ?? []) expect(caughtBy.length > 0, `No test noticed: ${name}`)
for (const name of readdirSync(join(ROOT, '.tours'))) {
  for (const { file, pattern, title } of JSON.parse(readFileSync(join(ROOT, '.tours', name), 'utf8')).steps) {
    if (file) expect(pattern && existsSync(join(ROOT, file)) && new RegExp(pattern).test(readFileSync(join(ROOT, file), 'utf8')), `.tours/${name}: "${title}" points at code that is gone.`)
  }
}
const proofs = load('proofs.json')
if (proofs) {
  expect(proofs.contractSource === sourceHash(), 'The contracts changed after the proof. Run contracts/proofs/prove.py again.')
  for (const { claim, proved } of proofs.claims) expect(proved, `Not proved: ${claim}`)
  for (const { rule, caught } of proofs.wrongRules) expect(caught, `The proof accepts a wrong rule: ${rule}`)
}
for (const { browser, passed, failed } of load('browsers.json')?.browsers ?? []) expect(passed > 0 && failed === 0, `${browser}: ${passed} checks passed and ${failed} failed.`)

// Right after a change to the contract this is expected. Before the site goes live it must be true.
if (live) expect(load('deployment.json').repositoryMatchesLive, 'The live fund does not run the contract in this repository. Deploy it first.')

const story = load('testnet-run.json')
if (story) {
  expect(story.chainId === 97, 'testnet-run.json is not from BNB testnet.')
  expect(story.transactions.every(({ hash, succeeded }) => /^0x[0-9a-f]{64}$/.test(hash) && succeeded), 'testnet-run.json has a transaction that failed or has no hash.')
  expect(story.fund.toLowerCase() === LIVE_FUND.toLowerCase(), 'testnet-run.json is about another fund.')
  problems.push(...problemsInside(story))
  if (live) {
    const { client, receiptOf } = await openChain([PUBLIC_RPC, BACKUP_RPC])
    problems.push(...await problemsOnChain(client, receiptOf, story))
    const keeperRun = load('keeper-run.json')
    if (keeperRun) problems.push(...problemsWithKeeper(keeperRun, LIVE_FUND, Object.values(story.wallets), await receiptOf(keeperRun.job.hash)))
  }
}

// The documents name tests and link to each other. Both go stale silently.
const tests = ['', 'fork'].flatMap((folder) => filesIn(`contracts/test/${folder}`, '.t.sol')).map(readText).join('\n')
for (const path of [join(ROOT, 'README.md'), join(ROOT, 'SECURITY.md'), ...filesIn('docs', '.md')]) {
  const text = readText(path)
  for (const [, name] of text.matchAll(/`(test(?:Fuzz)?_\w+)`/g)) expect(tests.includes(`function ${name}(`), `${path} names ${name}, which does not exist.`)
  for (const [, target] of text.matchAll(/\]\((?!https?:|#)([^)#]+)[^)]*\)/g)) expect(existsSync(join(dirname(path), target)), `${path} links to ${target}, which does not exist.`)
}

for (const note of notes) console.log(note)
for (const problem of problems) console.error(problem)
console.log(problems.length ? `${problems.length} problems.` : `The evidence is consistent. Still pending: ${index.files.filter(({ status }) => status !== 'ready').map(({ file }) => file).join(', ') || 'nothing'}.`)
process.exitCode = problems.length ? 1 : 0

function filesIn(folder, ending) {
  return readdirSync(join(ROOT, folder)).filter((name) => name.endsWith(ending)).map((name) => join(ROOT, folder, name))
}
