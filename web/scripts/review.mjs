// Run against a local production preview. No wallet or remote services required.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'

const origin = process.env.REVIEW_ORIGIN ?? "http://localhost:5177"
const out = "qa-local/review"
await mkdir(out, { recursive: true })
const browser = await chromium.launch()
const measurements = []
try {
  for (const [width, height] of [[1440, 900], [390, 844], [360, 800], [768, 1024]]) {
    for (const route of ['landing', 'challenge', 'lab', 'demo', 'privacy', 'proof', 'fund']) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.route(url => url.protocol.startsWith('http') && url.origin !== origin, route => route.abort())
      await page.goto(origin + '/' + (route === 'landing' ? '' : '#' + route))
      await page.getByRole('contentinfo').waitFor({ state: 'attached' })
      if (route === 'challenge') await page.getByRole('button', { name: /^Take out everything/ }).click()
      if (route === 'lab') await page.getByRole('button', { name: /^Round 1\b/ }).click()
      if (route === 'proof') await page.getByRole('link', { name: /^Download/ }).first().waitFor()
      await page.evaluate(() => document.fonts.ready)
      await page.evaluate(() => window.scrollTo(0, 0))
      if (['challenge', 'demo', 'proof', 'fund'].includes(route)) {
        await page.locator('img[src="/vault/dial.webp"].opacity-0').first().waitFor({ state: 'attached', timeout: 10000 }).catch(() => {})
      }
      await page.waitForTimeout(1100)
      const metrics = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        firstContentfulPaintMs: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0),
        scriptsBytes: performance.getEntriesByType('resource').filter(r => r.name.endsWith('.js')).reduce((n, r) => n + r.decodedBodySize, 0),
        heapBytes: performance.memory?.usedJSHeapSize,
      }))
      measurements.push({ route, width, ...metrics, errors })
      await page.screenshot({ path: out + '/' + route + '-' + width + '.png', fullPage: route !== 'landing' })
      await page.close()
    }
  }
  await writeFile(out + '/metrics.json', JSON.stringify(measurements, null, 2))
  if (measurements.some(m => m.overflow > 0 || m.errors.length)) process.exitCode = 1
} finally {
  await browser.close()
}
