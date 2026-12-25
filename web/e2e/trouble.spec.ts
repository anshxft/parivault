import { expect, installWallet, test } from './setup'

test.describe('when nothing outside answers', () => {
  test('the proof page says so and marks nothing as checked', async ({ page }) => {
    await page.goto('/#proof')
    await expect(page.getByText('No answer').first()).toBeVisible({ timeout: 40_000 })
    await expect(page.getByText('Checked', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Download' }).first()).toBeVisible()
  })
  test('the fund page says that it could not read the fund', async ({ page }) => {
    await page.goto('/#fund')
    await expect(page.getByText(/The fund could not be read/)).toBeVisible({ timeout: 40_000 })
    await expect(page.getByRole('button', { name: 'Retry fund data' })).toBeVisible()
  })
})

test('without a wallet the way in explains what is missing', async ({ page }) => {
  await page.goto('/#fund')
  await page.getByRole('button', { name: 'Connect wallet' }).click()
  await expect(page.getByText('No wallet found in this browser.')).toBeVisible()
})

test('a declined connection sends nothing and says so', async ({ page }) => {
  await installWallet(page, { chain: 97, refuses: true })
  await page.goto('/#fund')
  await page.getByRole('button', { name: 'Connect wallet' }).click()
  await expect(page.getByText('You declined the request in your wallet. Nothing was sent.')).toBeVisible()
})

test('a wallet that leaves the network is asked to come back', async ({ page }) => {
  await installWallet(page, { chain: 97 })
  await page.goto('/#fund')
  await page.getByRole('button', { name: 'Connect wallet' }).click()
  await expect(page.getByRole('button', { name: /^Disconnect wallet/ })).toBeVisible()
  await page.evaluate(() => (window as unknown as { moveWalletTo: (id: number) => void }).moveWalletTo(1))
  const change = page.getByRole('button', { name: 'Switch to BNB testnet' })
  await expect(change).toBeVisible()
  await change.click()
  await expect(change).toHaveCount(0)
})

test('header Connect moves keyboard focus to the wallet choice without requesting access', async ({ page }) => {
  await page.goto('/#fund')
  await page.getByRole('button', { name: 'Connect', exact: true }).press('Enter')
  await expect(page.getByRole('button', { name: 'Connect wallet' })).toBeFocused()
})
