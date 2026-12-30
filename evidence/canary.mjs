// Looks at the live site after a release, the way a visitor and a monitor would. It only reads. Fails when something is off.
//   node evidence/canary.mjs [address] [--commit <sha>]
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, SERVED, sha256 } from './lib.mjs'

const args = process.argv.slice(2)
const commitAt = args.indexOf('--commit')
const commit = commitAt >= 0 ? args[commitAt + 1] : undefined
const [address, ...rest] = args.filter((_, i) => commitAt < 0 || (i !== commitAt && i !== commitAt + 1))
// Never quietly another site than the one that was meant.
if (rest.length || (address && !/^https?:\/\//.test(address))) throw new Error('Usage: node evidence/canary.mjs [https://address] [--commit <sha>]')
const site = address ?? 'https://parivault.vercel.app'
const PATIENCE_MS = 20_000
if (commitAt >= 0 && !/^[0-9a-f]{40}$/.test(commit ?? '')) throw new Error('--commit needs a full commit, 40 letters and digits.')

const problems = []
const expect = (ok, problem) => ok || problems.push(problem)
async function get(path) {
  const response = await fetch(new URL(path, site), { signal: AbortSignal.timeout(PATIENCE_MS) })
  expect(response.ok, `${path} answers ${response.status}.`)
  return response
}

const checks = {
  'the page and its rules': async () => {
    const home = await get('/')
    const { headers } = JSON.parse(readFileSync(join(ROOT, 'web/vercel.json'), 'utf8')).headers.find(({ source }) => source === '/(.*)')
    for (const { key, value } of headers) expect(home.headers.get(key) === value, `The header ${key} is not the one in web/vercel.json.`)
    const html = await home.text()
    const files = [...html.matchAll(/(?:src|href|content)="((?:https:\/\/[^"]*share\.jpg|\/)[^"]+)"/g)].map(([, path]) => path)
    expect(files.length >= 6, 'The page names fewer files than it should.')
    await Promise.all(files.map(async (file) => {
      const type = (await get(file)).headers.get('content-type') ?? ''
      expect(!type.includes('text/html'), `${file} is answered with a page instead of the file.`)
    }))
  },
  'the evidence': () =>
    Promise.all(readdirSync(SERVED).map(async (name) => {
      const plain = (text) => text.replaceAll('\r\n', '\n')
      const [served, ours] = [await (await get(`/evidence/${name}`)).text(), readFileSync(join(SERVED, name), 'utf8')]
      expect(sha256(plain(served)) === sha256(plain(ours)), `/evidence/${name} is not the file in this checkout.`)
    })),
  'the keeper': async () => {
    const response = await get('/api/health')
    const { ok, problem } = await response.json()
    expect(ok === true, `The keeper says: ${problem ?? 'not well'}`)
  },
  ...(commit && {
    'the version': async () => {
      const names = (code) => [...code.matchAll(/[\w.-]+-[\w-]{8}\.js/g)].map(([name]) => name)
      const seen = new Set()
      let next = names(await (await get('/')).text())
      while (next.length) {
        next.forEach((name) => seen.add(name))
        const code = await Promise.all(next.map(async (name) => (await get(`/assets/${name}`)).text()))
        if (code.some((text) => text.includes(commit))) return
        next = [...new Set(code.flatMap(names))].filter((name) => !seen.has(name))
      }
      problems.push(`The site was not built from ${commit.slice(0, 7)}.`)
    },
  }),
}

console.log(`Looking at ${site}`)
for (const [name, check] of Object.entries(checks)) {
  const before = problems.length
  await check().catch((error) => problems.push(`${name}: ${error.message}`))
  console.log(`${problems.length === before ? 'Fine' : 'WRONG'}: ${name}`)
}
problems.forEach((problem) => console.error(`- ${problem}`))
process.exitCode = problems.length ? 1 : 0
