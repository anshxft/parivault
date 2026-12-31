import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import glsl from 'vite-plugin-glsl'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** Every header of the production host, so that the browser tests run under the same rules as the visitors. */
const hosted: Record<string, string> = Object.fromEntries(
  JSON.parse(readFileSync(join(import.meta.dirname, 'vercel.json'), 'utf8')).headers
    .find(({ source }: { source: string }) => source === '/(.*)').headers.map(({ key, value }: { key: string; value: string }) => [key, value]),
)
// Browsers only allow multi-threaded encryption on cross-origin isolated pages. While developing, Vite needs scripts of its own,
// which the full set above would stop.
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

/**
 * Sites that show a link preview want the picture's full address. It comes from VITE_SITE_URL, or from Vercel's own
 * variable. Without either there is no picture tag, rather than a broken one.
 */
function sharePicture(site: string | undefined): Plugin {
  return {
    name: 'share-picture',
    transformIndexHtml() {
      // At the end: a browser looks for the charset in the first 1024 bytes only.
      const facts = { tag: 'script', injectTo: 'head' as const, attrs: { type: 'application/ld+json' }, children: JSON.stringify(aboutTheSite(site && new URL('/', site).href)) }
      if (!site) return [facts]
      const picture = new URL(marked('share.jpg'), site).href
      return [
        { tag: 'link', attrs: { rel: 'canonical', href: new URL('/', site).href } },
        { tag: 'meta', attrs: { property: 'og:url', content: new URL('/', site).href } },
        { tag: 'meta', attrs: { property: 'og:image', content: picture } },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
        { tag: 'meta', attrs: { property: 'og:image:alt', content: 'A kingfisher in dark blue and pink glass, and the words: Private balances. Fair settlement.' } },
        { tag: 'meta', attrs: { name: 'twitter:image', content: picture } },
        facts,
      ]
    },
  }
}

/** The same facts for search engines. Data, not code: the rules in vercel.json still stop every script in the page. */
const aboutTheSite = (url: string | undefined) => ({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', name: 'Parivault', url, description: 'A fund with encrypted withdrawals on BNB testnet, with play money.' },
    { '@type': 'SoftwareSourceCode', name: 'Parivault', url, codeRepository: 'https://github.com/anshxft/parivault', programmingLanguage: ['Solidity', 'TypeScript'], runtimePlatform: 'Zama FHEVM on BNB testnet' },
  ],
})

/** Messengers and browsers keep a picture for weeks. The mark is made from the file, so a new picture has a new address. */
function marked(name: string): string {
  const mark = createHash('sha256').update(readFileSync(join(import.meta.dirname, 'public', name))).digest('hex').slice(0, 10)
  return `/${name}?v=${mark}`
}

/** The icons in the browser tab and on a phone's home screen. */
const freshIcons = (): Plugin => ({
  name: 'fresh-icons',
  transformIndexHtml: { order: 'post', handler: (html) => ['favicon.svg', 'apple-touch-icon.png'].reduce((text, icon) => text.replace(`"/${icon}"`, `"${marked(icon)}"`), html) },
})

/** The commit this build was made from. Vercel builds without a git folder and gives it in a variable. */
function commit(): string {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA
  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return 'main'
  }
}

/** A mark made from everything in public/vault. It ends up in the address of each file: see src/vault/file.ts. */
function vaultMark(): string {
  const root = join(import.meta.dirname, 'public/vault')
  const mark = createHash('sha256')
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true }).filter((one) => one.isFile()).map((one) => join(one.parentPath, one.name)).sort()) {
    mark.update(readFileSync(entry))
  }
  return mark.digest('hex').slice(0, 10)
}

/** What the home page says about tests and the public run, taken from the published evidence so that nobody types a number. */
function evidence() {
  const read = (name: string) => JSON.parse(readFileSync(join(import.meta.dirname, 'public/evidence', name), 'utf8'))
  const { contracts } = read('tests.json')
  const { fund, complete, rounds, readBySomeoneElse, transactions } = read('testnet-run.json')
  const shortage = rounds?.find(({ name }: { name: string }) => name === 'shortage')
  const { job } = read('keeper-run.json')
  const hashes = (wanted: string): string[] => transactions.filter(({ step }: { step: string }) => step === wanted).map(({ hash }: { hash: string }) => hash)
  const receipts = { locked: hashes('startLock')[0], closed: hashes('closeRun')[0], paid: hashes('collect') }
  return {
    contractTests: contracts.passed,
    run: complete && shortage ? { fund, shortage, refused: readBySomeoneElse?.denied === true, transactions: transactions.length, receipts } : null,
    keeper: job.succeeded ? { round: job.round, hash: job.hash } : null,
  }
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const onVercel = env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
  return {
    plugins: [react(), tailwindcss(), glsl(), freshIcons(), sharePicture(env.VITE_SITE_URL || onVercel)],
    define: { __COMMIT__: JSON.stringify(commit()), __VAULT__: JSON.stringify(vaultMark()), __EVIDENCE__: JSON.stringify(evidence()) },
    server: { headers },
    preview: { headers: hosted },
  }
})
