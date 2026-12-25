// Reproduce against a local production preview, with external reads blocked.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'

const base = 'http://localhost:5177'
await mkdir('qa-local', { recursive: true })
const browser = await chromium.launch()
const runs = []
try {
  for (const slow of [false, true]) {
    const viewport = slow ? { width: 390, height: 844 } : { width: 1440, height: 900 }
    const page = await browser.newPage({ viewport })
    await page.route(url => url.protocol.startsWith('http') && url.origin !== base, route => route.abort())
    if (slow) {
      const session = await page.context().newCDPSession(page)
      await session.send('Network.enable')
      await session.send('Network.emulateNetworkConditions', {
        offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 90000,
      })
    }
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { level: 1 }).waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(500)
    const initial = await page.evaluate(() => ({
      firstContentfulPaintMs: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      jsBytes: performance.getEntriesByType('resource').filter(e => e.name.endsWith('.js')).reduce((n, e) => n + e.decodedBodySize, 0),
      heapBytes: performance.memory?.usedJSHeapSize,
    }))
    const story = page.getByRole('region', { name: 'How encrypted requests change a run' })
    const stats = await story.evaluate(async section => {
      const top = section.getBoundingClientRect().top + scrollY
      const times = []
      for (let frame = 0; frame <= 90; frame++) {
        const t = await new Promise(resolve => requestAnimationFrame(resolve))
        times.push(t)
        window.scrollTo(0, top + (section.offsetHeight - innerHeight) * frame / 90)
      }
      const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b)
      return { medianFrameMs: gaps[45], p95FrameMs: gaps[85], heapBytes: performance.memory?.usedJSHeapSize }
    })
    await page.waitForTimeout(800)
    await page.screenshot({ path: 'qa-local/motion-' + viewport.width + '.png' })
    runs.push({ viewport, slow, initial, scroll: stats })
    await page.close()
  }
  console.log(runs)
  await writeFile('qa-local/profile.json', JSON.stringify(runs, null, 2))
} finally {
  await browser.close()
}
