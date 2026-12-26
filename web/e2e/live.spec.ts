import { expect, installWallet, test } from './setup'

// The only tests that need the internet. They read BNB testnet and send nothing.
test.use({ cutOff: false })
test.skip(({ browserName, isMobile }) => process.env.FULL_LIVE_MATRIX !== '1' && (browserName !== 'chromium' || isMobile), 'once is enough for the servers of others')

test('the proof page reads the chain and Sourcify', async ({ page }) => {
  await page.goto('/#proof')
  await expect(page.getByText(/BNB testnet, chain 97, block [\d,]+/)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Sourcify built the public source and got this code.')).toBeVisible({ timeout: 30_000 })
})

test('the live access list refuses everyone but the fund', async ({ page }) => {
  await page.goto('/#privacy')
  const list = page.getByRole('list').filter({ hasText: 'The fund itself, to calculate with it' })
  await expect(list.getByText('Yes')).toHaveCount(1, { timeout: 30_000 })
  await expect(list.getByText('No', { exact: true })).toHaveCount(3)
})

test('the fund and the proof page give a published round the same totals', async ({ page }) => {
  const rounds = (title: RegExp) => page.getByRole('listitem').filter({ hasText: title }).filter({ hasText: 'Totals published' })
  const names = async () => (await rounds(/^Round \d+/).allInnerTexts()).map((text) => /^Round \d+/.exec(text)![0])
  const amounts = (text: string) => text.match(/(?<=exactly )[\d,.]+/g)
  await page.goto('/#proof')
  await expect(page.getByRole('heading', { name: /^Round \d+$/ }).first()).toBeVisible({ timeout: 30_000 })
  const published = await names()
  await expect(rounds(/^Round \d+/).filter({ hasText: 'Waiting for Zama' })).toHaveCount(0, { timeout: 30_000 })
  const proven = await Promise.all(published.map(async (name) => amounts(await rounds(new RegExp(`^${name}(?!\\d)`)).innerText())))
  await page.goto('/#fund')
  await expect(page.getByText(/^Round \d+$/).first()).toBeVisible({ timeout: 30_000 })
  expect(await names()).toEqual(published)
  for (const [i, name] of published.entries()) {
    const round = rounds(new RegExp(`^${name}(?!\\d)`))
    await round.getByRole('button', { name: 'Read totals' }).click()
    await expect(round.getByRole('button')).toHaveCount(0, { timeout: 30_000 })
    expect(amounts(await round.innerText()), name).toEqual(proven[i])
  }
})

test('when Zama never answers, the page says so after a while and can ask again', async ({ page }) => {
  let asked = 0
  await page.route(/zama\.org/, () => void asked++) // no answer, and no error either
  await page.clock.install()
  await page.goto('/#proof')
  const now = page.getByRole('region', { name: 'Right now' })
  await expect(now).toContainText('asking Zama to open the answer', { timeout: 40_000 })
  await expect.poll(() => asked, { timeout: 30_000 }).toBeGreaterThan(0)
  await page.clock.fastForward(41_000)
  await expect(now).toContainText('Zama does not answer')
  await now.getByRole('button', { name: 'Ask again: Holds what it owes' }).click()
  await expect(now).toContainText('asking Zama to open the answer')
})

test('a connected wallet is told its next step, and signs nothing', async ({ page }) => {
  await installWallet(page, { chain: 97 })
  await page.goto('/#fund')
  await page.getByRole('button', { name: 'Connect wallet' }).click()
  await expect(page.getByText('Next: finish setting up your wallet.')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('heading', { name: 'What you have' })).toBeVisible()
})

for (const hash of ['#proof', '#fund']) {
  test(`${hash} fits small and middle screens with real answers`, async ({ page }) => {
    await page.goto(`/${hash}`)
    await expect(page.getByText(/^Round \d+$/).first()).toBeVisible({ timeout: 30_000 })
    for (const width of [320, 360, 768, 1024]) {
      await page.setViewportSize({ width, height: 800 })
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), { message: `${width}` }).toBeLessThanOrEqual(0)
    }
  })
}
