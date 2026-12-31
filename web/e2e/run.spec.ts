import { createHash } from 'node:crypto'
import type { Page } from '@playwright/test'
import { expect, test } from './setup'

/** Invented, in the shape that the keeper writes. It exists only inside these tests. */
const RUN = {
  chainId: 97,
  fund: '0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83',
  rounds: [
    { name: 'normal', round: 2, walletsThatMoved: 1, closedAt: '2027-01-01T10:05:00.000Z', fundHeldEnough: true, payouts: { second: '100000000' } },
    {
      name: 'shortage', round: 3, walletsThatMoved: 3, closedAt: '2027-01-01T10:10:00.000Z', fundHeldEnough: true, totals: { requested: '2000000000', paid: '984375000' },
      held: { manager: '250000000', second: '875000000', third: '875000000' }, sameShare: true, payouts: { manager: '123046875', second: '430664062', third: '430664062' },
    },
    { name: 'recovery', round: 4, walletsThatMoved: 2, closedAt: '2027-01-01T11:30:00.000Z', fundHeldEnough: true, payouts: { manager: '128000000' } },
  ],
  books: { putIn: '2100000000', received: '1212374999', stillInFund: '890000000', balanced: true },
  readBySomeoneElse: { denied: true },
  transactions: [{ what: 'Wallet 1 deposits', hash: `0x${'a'.repeat(64)}`, block: 150400000, gasUsed: 1400000, succeeded: true }],
}

async function openWith(page: Page, run: object, status = 'ready', served = JSON.stringify(run)) {
  const sha256 = createHash('sha256').update(JSON.stringify(run)).digest('hex')
  await page.route('**/evidence/index.json', async (route) => {
    const index = await (await route.fetch()).json()
    const files = index.files.map((file: { file: string }) => (file.file === 'testnet-run.json' ? { ...file, status, sha256 } : file))
    await route.fulfill({ json: { ...index, files } })
  })
  await page.route('**/evidence/testnet-run.json', (route) => route.fulfill({ contentType: 'application/json', body: served }))
  await page.goto('/#proof')
  return page.getByRole('region', { name: 'A run on BNB testnet, from start to end' })
}

test('the public run shows an equal share, the books and every receipt', async ({ page }) => {
  const run = await openWith(page, RUN)
  await expect(run.getByText('Each was paid the same share of what it held.')).toBeVisible({ timeout: 20_000 })
  await expect(run.getByText(/, 49\.22%/)).toHaveCount(3)
  await expect(run.getByText('Yes, any difference is within the exit cost and the interest.')).toBeVisible()
  await expect(run.getByText('It was refused.')).toBeVisible()
  await run.getByText('All 1 transactions').click()
  await expect(run.getByRole('link', { name: /Block 150,400,000/ })).toHaveAttribute('href', /\/tx\/0xa{64}$/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test('what could not be read is said, and nothing is claimed from it', async ({ page }) => {
  const rounds = RUN.rounds.map((round) => ({ ...round, fundHeldEnough: undefined, sameShare: undefined, payouts: {} }))
  const run = await openWith(page, { chainId: RUN.chainId, fund: RUN.fund, rounds, transactions: RUN.transactions })
  await expect(run.getByText('Not readable yet', { exact: true })).toHaveCount(3, { timeout: 20_000 })
  await expect(run.getByText('Not every amount could be read yet.')).toBeVisible()
  await expect(run.getByText(/same share/)).toHaveCount(0)
})

test('a changed file or one about another fund is not shown', async ({ page }) => {
  const changed = await openWith(page, RUN, 'ready', JSON.stringify(RUN).replace('984375000', '999999999'))
  await expect(changed.getByText(/does not match the list below/)).toBeVisible({ timeout: 20_000 })
  await expect(changed.getByText(/same share/)).toHaveCount(0)
  await page.goto('about:blank')
  const other = await openWith(page, { ...RUN, fund: `0x${'1'.repeat(40)}` })
  await expect(other.getByText(/about another fund/)).toBeVisible({ timeout: 20_000 })
  await expect(other.getByText(/same share/)).toHaveCount(0)
})

test('without a public run the page claims none', async ({ page }) => {
  await openWith(page, RUN, 'pending')
  await expect(page.getByText('Not done yet')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('heading', { name: 'A run on BNB testnet, from start to end' })).toHaveCount(0)
})

test('the shortage and the keeper are at the top of the proof page, with receipts, even when nothing answers', async ({ page }) => {
  await page.goto('/#proof')
  const top = page.getByRole('region', { name: 'Already on the public chain' })
  await expect(top.getByText('Each was paid 49.22% of what it held.')).toBeVisible()
  const receipts = await top.getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))
  expect(receipts).toHaveLength(6)
  for (const receipt of receipts) expect(receipt).toMatch(/^https:\/\/testnet\.bscscan\.com\/tx\/0x[0-9a-f]{64}$/)
  await top.getByRole('button', { name: 'All 35 transactions' }).click()
  await expect(page.getByRole('heading', { name: 'A run on BNB testnet, from start to end' })).toBeInViewport({ timeout: 15_000 })
})
