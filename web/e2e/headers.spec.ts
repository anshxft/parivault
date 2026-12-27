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

test('a new page comes up softly, and the first one is there at once', async ({ page }) => {
  await page.goto('/#lab')
  await expect(page.getByRole('main')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.page-in')).toHaveCount(0)
  await page.evaluate(() => { window.location.hash = '#privacy' })
  await expect(page.locator('.page-in main')).toBeVisible({ timeout: 20_000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await page.locator('.page-in').evaluate((element) => getComputedStyle(element).animationName)).toBe('none')
})
