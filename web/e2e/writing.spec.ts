import { expect, openLanding, test, wholePage } from './setup'

const STEPS = 'The four steps of a round'

test('words are written when they come into view, and end as plain text', async ({ page }) => {
  await openLanding(page)
  await wholePage(page)
  const section = page.locator('#how')
  const words = section.getByText('On testnet a round takes minutes.')
  await expect(words).toHaveAttribute('data-ink', 'waiting')
  await words.scrollIntoViewIfNeeded()
  await page.evaluate(() => document.querySelector('#how-title')!.scrollIntoView({ block: 'center' }))
  await expect(words).toHaveAttribute('data-ink', /writing|drying|rising/)
  await expect(words).not.toHaveAttribute('data-ink', /./, { timeout: 15_000 })
  await expect(words).toHaveText('On testnet a round takes minutes. A fund with real assets would run one over days.')
  await expect(words).toHaveCSS('opacity', '1')
})

test('with less motion every word is there at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLanding(page)
  await wholePage(page)
  await expect(page.locator('[data-ink]')).toHaveCount(0)
})

test('on a phone the lower cards stand side by side, and a dot leads to each', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a wider screen shows all the cards')
  await openLanding(page)
  await wholePage(page)
  const row = page.getByRole('list', { name: STEPS })
  await row.scrollIntoViewIfNeeded()
  const cards = row.locator(':scope > li')
  await expect(cards).toHaveCount(4)
  const dots = page.getByRole('group', { name: `Choose a card: ${STEPS}` }).getByRole('button')
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true')
  await dots.nth(3).click()
  await expect(dots.nth(3)).toHaveAttribute('aria-current', 'true')
  await expect(cards.nth(3)).toHaveAttribute('data-front', 'true')
  await expect(cards.nth(3).getByRole('heading')).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('on a wide screen the cards have no dots', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones have them')
  await openLanding(page)
  await wholePage(page)
  await expect(page.getByRole('group', { name: /^Choose a card/ })).toHaveCount(0)
})
