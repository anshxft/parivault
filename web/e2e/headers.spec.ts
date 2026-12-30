import { expect, installWallet, test, wholePage } from './setup'

const PAGES = ['', '#demo', '#challenge', '#lab', '#privacy', '#proof', '#fund']

test('only our own code may run, and the browser is told so', async ({ request }) => {
  const rules = (await request.get('/')).headers()['content-security-policy'] ?? ''
  expect(rules).toContain("script-src 'self' 'wasm-unsafe-eval' blob:;")
  expect(rules).not.toMatch(/script-src[^;]*('unsafe-inline'|'unsafe-eval'|https:|\*)/)
  for (const rule of ["object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'"]) expect(rules).toContain(rule)
})

for (const hash of PAGES) {
  test(`nothing on ${hash || 'the home page'} breaks the rules for code`, async ({ page }) => {
    await page.addInitScript(() => {
      const broken: string[] = []
      Object.assign(window, { broken })
      document.addEventListener('securitypolicyviolation', ({ effectiveDirective, blockedURI }) => broken.push(`${effectiveDirective} ${blockedURI}`))
    })
    if (hash === '#fund') await installWallet(page, { chain: 97 })
    await page.goto(`/${hash}`)
    await wholePage(page)
    await page.waitForTimeout(1_500) // the workers and the 3D parts start after the page
    expect(await page.evaluate(() => (window as unknown as { broken: string[] }).broken)).toEqual([])
  })
}

test('the icons carry a mark of their own, so that a new one is not mistaken for the old one', async ({ page, request }) => {
  await page.goto('/')
  for (const kind of ['icon', 'apple-touch-icon']) {
    const address = await page.locator(`link[rel="${kind}"]`).getAttribute('href')
    expect(address).toMatch(/^\/[\w-]+\.(svg|png)\?v=[0-9a-f]{10}$/)
    expect((await request.get(address!)).headers()['content-type']).toContain('image/')
  }
})

test('a new page comes up softly, and the first one is there at once', async ({ page }) => {
  await page.goto('/#lab')
  await expect(page.getByRole('main')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.page-in')).toHaveCount(0)
  await page.evaluate(() => { window.location.hash = '#privacy' })
  await expect(page.locator('.page-in main')).toBeVisible({ timeout: 20_000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await page.locator('.page-in').evaluate((element) => getComputedStyle(element).animationName)).toBe('none')
})

test('search engines and phones are told what this is, and every icon is there', async ({ page, request }) => {
  const html = await (await request.get('/')).text()
  expect(html.toLowerCase().indexOf('<meta charset')).toBeLessThan(1000) // browsers look no further than 1024 bytes
  await page.goto('/')
  const facts = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!)
  expect(facts['@graph'].map((one: { '@type': string }) => one['@type'])).toEqual(['WebSite', 'SoftwareSourceCode'])
  const manifest = await (await request.get((await page.locator('link[rel="manifest"]').getAttribute('href'))!)).json()
  for (const { src, sizes } of manifest.icons) {
    const picture = await (await request.get(src)).body()
    expect(`${picture.readUInt32BE(16)}x${picture.readUInt32BE(20)}`, src).toBe(sizes) // the size a PNG gives at its start
  }
})
