import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import glsl from 'vite-plugin-glsl'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// Browsers only allow multi-threaded encryption on cross-origin isolated pages.
// The production host must send the same two headers: see vercel.json.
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
      if (!site) return []
      const picture = new URL('/share.jpg', site).href
      return [
        { tag: 'link', attrs: { rel: 'canonical', href: new URL('/', site).href } },
        { tag: 'meta', attrs: { property: 'og:url', content: new URL('/', site).href } },
        { tag: 'meta', attrs: { property: 'og:image', content: picture } },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
        { tag: 'meta', attrs: { property: 'og:image:alt', content: 'Two bars of blue glass in the shape of an equals sign, and the words: Private withdrawals. Fair settlement.' } },
        { tag: 'meta', attrs: { name: 'twitter:image', content: picture } },
      ]
    },
  }
}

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
  return { contractTests: contracts.passed, run: complete && shortage ? { fund, shortage, refused: readBySomeoneElse?.denied === true, transactions: transactions.length } : null }
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const onVercel = env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
  return {
    plugins: [react(), tailwindcss(), glsl(), sharePicture(env.VITE_SITE_URL || onVercel)],
    define: { __COMMIT__: JSON.stringify(commit()), __VAULT__: JSON.stringify(vaultMark()), __EVIDENCE__: JSON.stringify(evidence()) },
    server: { headers },
    preview: { headers },
  }
})
