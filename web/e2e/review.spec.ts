import { expect, test } from './setup'

test('a keyboard decision reconciles through recovery', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#challenge')
  await page.getByRole('button', { name: /^Take out everything/ }).press('Enter')
  const statement = page.getByRole('region', { name: 'Value after settlement' })
  for (const value of ['48,437.50', '50,805.664062', '756.835937', '0.000001']) {
    await expect(statement.getByText(value, { exact: true })).toBeVisible()
  }
  await page.getByRole('button', { name: 'See what happens next' }).press('Enter')
  await expect(page.getByRole('region', { name: 'Final value' })).toContainText('Recovery payout')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('the same investor can be traced between rounds', async ({ page }) => {
  await page.goto('/#lab')
  const trace = page.getByRole('region', { name: 'Follow one investor' })
  await trace.getByRole('slider').fill('3')
  await page.getByRole('button', { name: /^Round 1\b/ }).click()
  await expect(trace).toContainText('After round 1')
  await expect(trace).toContainText('Investor 3 of')
})

test('a delayed RPC cannot turn a missing balance into zero', async ({ page }) => {
  const { installWallet } = await import('./setup')
  await installWallet(page, { chain: 97 })
  await page.route(/publicnode\.com|bnbchain\.org/, async route => {
    await new Promise(resolve => setTimeout(resolve, 1200))
    await route.abort()
  })
  await page.goto('/#fund')
  await page.getByRole('button', { name: 'Connect wallet' }).click()
  await expect(page.getByRole('button', { name: /^Disconnect wallet/ })).toBeVisible()
  await expect(page.getByText(/Reading the fund|The fund could not be read/)).toBeVisible()
  await expect(page.getByText('0.00', { exact: true })).toHaveCount(0)
})
