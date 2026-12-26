import { expect, test } from './setup'

/** Each service that the proof page asks, taken away in turn, while the others answer from here. */
test.use({ cutOff: false })

const RPC = /publicnode\.com|bnbchain\.org/
const SOURCIFY = /sourcify\.dev/
const ZAMA = /zama\.org/

test.beforeEach(async ({ page, baseURL }) => {
  await page.route((url) => url.protocol.startsWith('http') && !url.href.startsWith(baseURL!), (route) => route.abort())
  await page.route(SOURCIFY, (route) => route.fulfill({ json: { runtimeMatch: 'exact_match', creationMatch: 'exact_match' } }))
  await page.route('**/api/keeper', (route) => route.fulfill({ json: { visit: { at: Math.floor(Date.now() / 1000) - 300, succeeded: true, round: 5, due: ['Publish the totals of round 1'] } } }))
})

test('without the chain the source and the keeper still answer', async ({ page }) => {
  await page.goto('/#proof')
  const now = page.getByRole('region', { name: 'Right now' })
  await expect(now).toContainText('Sourcify built the public source and got this code.', { timeout: 20_000 })
  await expect(now).toContainText('It is not a security audit')
  await expect(now).toContainText('It has no wallet')
  await expect(now).toContainText('It takes a connected wallet and a little test BNB')
  await expect(now).toContainText('The endpoint does not answer.', { timeout: 40_000 })
  await expect(now.getByRole('link', { name: 'Open the fund page' })).toHaveAttribute('href', '#fund')
})

test('a check that failed can be asked again', async ({ page }) => {
  let broken = true
  await page.route(SOURCIFY, (route) => (broken ? route.abort() : route.fulfill({ json: { runtimeMatch: 'match', creationMatch: 'match' } })))
  await page.goto('/#proof')
  const now = page.getByRole('region', { name: 'Right now' })
  await expect(now).toContainText('Sourcify does not answer.', { timeout: 20_000 })
  await expect(now).toContainText('It last looked at the fund 5 minutes ago.')
  broken = false
  await now.getByRole('button', { name: 'Ask again' }).click()
  await expect(now).toContainText('Sourcify built the public source and got this code.')
})

test('offline, the simulation in use goes on, and a page that cannot arrive says so', async ({ page, context }) => {
  await page.goto('/#challenge')
  await expect(page.getByRole('contentinfo')).toBeAttached()
  await context.setOffline(true)
  await page.getByRole('button', { name: /^Take out 40,000/ }).click()
  await expect(page.getByText('of the 40,000 you asked for')).toBeVisible()
  await page.evaluate(() => { window.location.hash = '#lab' })
  await expect(page.getByRole('heading', { name: 'This page did not open' })).toBeVisible()
  await context.setOffline(false)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page).toHaveTitle('Parivault, the bank run lab')
  await expect(page.getByRole('contentinfo')).toBeAttached()
})

test('going quickly from page to page leaves only the last one', async ({ page }) => {
  await page.route(ZAMA, () => undefined) // never answers
  await page.route(RPC, () => undefined)
  await page.goto('/')
  await page.evaluate(async () => {
    for (const hash of ['#proof', '#fund', '#lab', '#challenge', '#proof', '#demo']) {
      window.location.hash = hash
      await new Promise((go) => setTimeout(go, 60))
    }
  })
  await expect(page).toHaveTitle('Parivault, try a run without a wallet')
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  await expect(page.getByRole('contentinfo')).toHaveCount(1)
})

test('without the keeper the page says so, and the other checks still answer', async ({ page }) => {
  await page.route('**/api/keeper', (route) => route.abort())
  await page.goto('/#proof')
  const now = page.getByRole('region', { name: 'Right now' })
  await expect(now).toContainText('The hosted keeper does not answer.', { timeout: 30_000 })
  await expect(now).toContainText('Sourcify built the public source and got this code.')
})

test('a picture that never arrives does not hold up the checks', async ({ page }) => {
  await page.route(/dial-header\.webp/, () => undefined)
  await page.goto('/#proof', { waitUntil: 'commit' })
  await expect(page.getByRole('region', { name: 'Right now' })).toContainText('Sourcify built the public source and got this code.', { timeout: 15_000 })
})
