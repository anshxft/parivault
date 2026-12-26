import { expect, test } from './setup'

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

test('the fund and the proof page give round 3 the same published totals', async ({ page }) => {
  await page.goto('/#proof')
  const proof = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Round 3', exact: true }) })
  await expect(proof).toContainText('exactly 2,000.015257', { timeout: 30_000 })
  await expect(proof).toContainText('exactly 984.382509')
  await page.goto('/#fund')
  const fund = page.getByRole('listitem').filter({ hasText: /^Round 3, 3 wallets moved/ })
  await fund.getByRole('button', { name: 'Read totals' }).click({ timeout: 30_000 })
  await expect(fund).toContainText('exactly 2,000.015257', { timeout: 30_000 })
  await expect(fund).toContainText('exactly 984.382509')
})
