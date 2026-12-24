// Breaks the contracts on purpose, one safeguard at a time, and checks that a test fails each time.
// Works on copies in the temporary folder. Usage: node mutations/run.mjs [file for the result]
import { execFile } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MUTATIONS } from './list.mjs'

const CONTRACTS = join(import.meta.dirname, '..')
const AT_ONCE = 2
const HEAVY = 'ModelTest|InvariantsTest|RunIncentives|Leaks'
/** The quick tests first. The heavy ones only see what those let through. */
const PASSES = [['--no-match-contract', `DemoVectors|${HEAVY}`], ['--match-contract', HEAVY]]

const home = mkdtempSync(join(tmpdir(), 'pv-'))
const results = []
let next = 0
try {
  await Promise.all(Array.from({ length: AT_ONCE }, (_, i) => worker(join(home, String(i)))))
} finally {
  // The links go first, so that nothing behind them can be touched.
  for (let i = 0; i < AT_ONCE; i++) for (const folder of ['node_modules', 'dependencies']) rmSync(join(home, String(i), folder), { force: true })
  rmSync(home, { recursive: true, force: true })
}

const missed = results.filter(({ caughtBy }) => caughtBy.length === 0)
console.log(`${results.length - missed.length} of ${results.length} caught.`)
if (process.argv[2]) writeFileSync(process.argv[2], `${JSON.stringify({ caught: results.length - missed.length, total: results.length, mutations: results }, null, 2)}\n`)
process.exitCode = missed.length === 0 ? 0 : 1

async function worker(folder) {
  for (const name of ['src', 'test', 'foundry.toml', 'remappings.txt', 'soldeer.lock']) cpSync(join(CONTRACTS, name), join(folder, name), { recursive: true })
  for (const name of ['node_modules', 'dependencies']) symlinkSync(join(CONTRACTS, name), join(folder, name), 'junction')
  while (next < MUTATIONS.length) {
    const at = next++
    const { name, file, find, put = '' } = MUTATIONS[at]
    const source = readFileSync(join(CONTRACTS, file), 'utf8').replaceAll('\r\n', '\n')
    if (source.split(find).length !== 2) throw new Error(`"${name}" no longer fits the source.`)
    writeFileSync(join(folder, file), source.replace(find, () => put))
    const caughtBy = await testsThatFail(folder)
    writeFileSync(join(folder, file), source)
    results[at] = { name, file, caughtBy }
    console.log(`${caughtBy.length ? 'caught  ' : 'MISSED  '} ${name}`)
  }
}

async function testsThatFail(folder) {
  for (const pick of PASSES) {
    const output = await forge(folder, ['test', '--fail-fast', '--no-match-path', 'test/fork/*', ...pick])
    const failed = [...output.matchAll(/\[FAIL.*?\] (\w+)\(/g)].map(([, name]) => name)
    if (failed.length) return [...new Set(failed)].sort()
    if (!output.includes('tests passed')) throw new Error(`The tests did not run:\n${output.slice(-600)}`)
  }
  return []
}

function forge(cwd, args) {
  return new Promise((resolve) => execFile('forge', args, { cwd, maxBuffer: 1 << 28 }, (_, stdout, stderr) => resolve(stdout + stderr)))
}
