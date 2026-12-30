import { expect, openLanding, test, wholePage } from './setup'

test('the first screen shows the glass bird, and the vault waits below', async ({ page, hasTouch }) => {
  await openLanding(page)
  // Phones get a light floating picture of the bird in place of the film.
  if (hasTouch) await expect(page.locator('main img[src*="/vault/hero-still.webp?v="]')).toBeInViewport()
  else await expect(page.locator('main video').first()).toHaveAttribute('poster', /\/vault\/hero\.webp\?v=/)
})

test('the words and the glass bird fit on the first screen', async ({ page }) => {
  await openLanding(page)
  const height = page.viewportSize()!.height
  const { width, bird, buttons, mosaic } = await page.evaluate(() => {
    const picture = document.querySelector('main .bird')!.getBoundingClientRect()
    return {
      width: picture.width,
      bird: { top: picture.top + picture.height * 0.095, bottom: picture.top + picture.height * 0.91 }, // without the empty edge of the picture
      buttons: document.querySelector('main a[href="#demo"]')!.getBoundingClientRect().bottom,
      mosaic: document.querySelector('main .mosaic')!.getBoundingClientRect().top,
    }
  })
  expect(width).toBeGreaterThan(180)
  expect(buttons).toBeLessThan(height)
  expect(bird.top).toBeGreaterThan(60)
  expect(bird.bottom).toBeLessThanOrEqual(height)
  expect(mosaic).toBeGreaterThanOrEqual(height)
})

test('every rendered file has an address that changes with its content', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (request) => asked.push(new URL(request.url()).pathname + new URL(request.url()).search))
  await openLanding(page)
  await wholePage(page)
  await page.locator('canvas').first().scrollIntoViewIfNeeded()
  await expect.poll(() => asked.filter((path) => /^\/vault\/(wide|tall)\//.test(path)).length).toBeGreaterThan(1)
  const rendered = asked.filter((path) => path.startsWith('/vault/'))
  expect(rendered.filter((path) => !/\?v=[0-9a-f]{10}$/.test(path))).toEqual([])
})

test('a link to a section lower down arrives there', async ({ page }) => {
  await page.goto('/#questions')
  await expect(page.getByRole('heading', { name: 'Questions before you join' })).toBeInViewport({ timeout: 20_000 })
})

for (const hash of ['#demo', '#challenge', '#proof']) {
  test(`${hash} asks for its rendered files by their changing address`, async ({ page }) => {
    const asked: string[] = []
    page.on('request', (request) => asked.push(request.url()))
    await page.goto(`/${hash}`)
    // Firefox on the build server has no 3D, and rightly keeps the picture. Everywhere else the live door follows.
    const has3D = await page.evaluate(() => document.createElement('canvas').getContext('webgl2') !== null)
    // Below the words of the challenge on a phone, the door is only downloaded once somebody scrolls to it.
    const door = page.locator('.header-shade').first()
    const below = await door.evaluate((element) => element.getBoundingClientRect().top >= window.innerHeight)
    if (below) {
      await page.waitForTimeout(2_500)
      expect(asked.filter((url) => url.includes('/vault/door.glb'))).toEqual([])
      await door.scrollIntoViewIfNeeded()
    }
    await expect.poll(() => asked.some((url) => url.includes(has3D ? '/vault/door.glb' : '/vault/dial-header.webp')), { timeout: 20_000 }).toBe(true)
    expect(asked.filter((url) => url.includes('/vault/') && !/\?v=[0-9a-f]{10}$/.test(url))).toEqual([])
  })
}

test('a phone keeps its own scroll', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'only for touch screens')
  await openLanding(page)
  await expect(page.locator('html.lenis')).toHaveCount(0)
})

test('on a phone the story of the vault comes step by step', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'only for touch screens')
  await openLanding(page)
  await wholePage(page)
  const story = page.getByRole('region', { name: 'How encrypted requests change a run' })
  const go = (part: number) =>
    story.evaluate((element, share) => {
      const box = element.getBoundingClientRect()
      window.scrollTo(0, window.scrollY + box.top + (box.height - window.innerHeight) * share)
    }, part)
  const words = { watch: 'On an open chain,', hide: 'Encrypt the amounts,', share: 'If cash runs short,' }
  for (const [part, seen] of [[0.2, 'watch'], [0.55, 'hide'], [0.95, 'share']] as const) {
    await go(part)
    for (const [name, text] of Object.entries(words)) {
      // Unseen words are see-through and not hidden, so that a screen reader still finds all three.
      await expect(story.locator('[data-beat]').filter({ hasText: text })).toHaveCSS('opacity', name === seen ? '1' : '0')
    }
  }
})

test('a page left open during an update loads the new version', async ({ page }) => {
  await openLanding(page)
  let refused = 0
  await page.route(/\/assets\/PrivacyPage-.*\.js/, (route) => (refused++ === 0 ? route.fulfill({ status: 404 }) : route.continue()))
  await page.evaluate(() => (window.location.hash = '#privacy'))
  await expect(page.getByRole('heading', { name: 'Look at one round as somebody else' })).toBeVisible({ timeout: 20_000 })
  expect(refused).toBeGreaterThan(1)
})
