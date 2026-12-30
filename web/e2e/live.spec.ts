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

test('a fund page that gets old blocks says that it may be out of date', async ({ page }) => {
  await page.goto('/#fund')
  await expect(page.getByText(/^Round \d+$/).first()).toBeVisible({ timeout: 30_000 })
  const warning = page.getByText('The round and its timer may be out of date.')
  await expect(warning).toHaveCount(0)
  await page.clock.install({ time: Date.now() + 5 * 60_000 }) // the same as blocks that are five minutes old
  await page.reload()
  await expect(warning).toBeVisible({ timeout: 30_000 })
})

test('a history that cannot be read says so instead of being absent', async ({ page }) => {
  const TRANCHE_COUNT = '59eb8224'
  let broken = true
  await page.route(/publicnode\.com|bnbchain\.org/, (route) => (broken && route.request().postData()?.includes(TRANCHE_COUNT) ? route.abort() : route.continue()))
  await page.goto('/#fund')
  await expect(page.getByText('The closed rounds and locks could not be read.')).toBeVisible({ timeout: 60_000 })
  broken = false
  await page.getByRole('button', { name: 'Read them again' }).click()
  await expect(page.getByRole('heading', { name: 'Closed rounds' })).toBeVisible({ timeout: 30_000 })
})

/** A wallet with test BNB and no USDC: the keeper's. Its address is public, and nothing here can sign for it. */
const WITH_BNB = '0xfd59e62df9c075f2411183816142651d4399b1da'
const SOMEONE_ELSE = '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
for (const switches of [false, true]) {
  test(switches ? 'a wallet that changes accounts halfway is not asked to sign for the other one' : 'a wallet that stays is asked to sign once', async ({ page }) => {
    let letGo = () => {}
    const switched = new Promise<void>((resolve) => { letGo = resolve })
    let waiting = false
    await page.route(/publicnode\.com|bnbchain\.org/, async (route) => {
      if (route.request().postData()?.includes('eth_gasPrice')) { waiting = true; await switched }
      await route.continue()
    })
    await installWallet(page, { chain: 97, account: WITH_BNB })
    await page.goto('/#fund')
    await page.getByRole('button', { name: 'Connect wallet' }).click()
    await page.getByRole('button', { name: 'Get 1,000 test USDC' }).click({ timeout: 30_000 })
    await expect.poll(() => waiting, { timeout: 30_000 }).toBe(true)
    if (switches) {
      await page.evaluate((next) => (window as unknown as { useWalletAccount: (account: string) => void }).useWalletAccount(next), SOMEONE_ELSE)
      await expect(page.getByRole('button', { name: /^Disconnect wallet 0x7099/ })).toBeVisible()
    }
    letGo()
    const asked = () => page.evaluate(() => (window as unknown as { askedToSign: string[] }).askedToSign)
    if (!switches) return expect.poll(asked, { timeout: 30_000 }).toEqual([WITH_BNB])
    await page.waitForTimeout(6_000) // longer than the same steps take without a change
    expect(await asked()).toEqual([])
  })
}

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

test('a transaction that was sent before is followed after the page is opened again', async ({ page }) => {
  const hash = `0x${'ab'.repeat(32)}`
  const other = `0x${'cd'.repeat(32)}`
  let mined = false
  const block = { blockHash: `0x${'11'.repeat(32)}`, blockNumber: '0x8f66a14', transactionIndex: '0x0', from: WITH_BNB, to: SOMEONE_ELSE }
  await page.route(/publicnode\.com|bnbchain\.org/, async (route) => {
    const asked = route.request().postDataJSON() as { id: number; method: string; params: string[] }
    if (asked.params?.[0] !== hash) return route.continue()
    const pending = { hash, from: WITH_BNB, to: SOMEONE_ELSE, nonce: '0x1', gas: '0x5208', gasPrice: '0x5f5e100', value: '0x0', input: '0x', type: '0x0', v: '0x1b', r: '0x1', s: '0x1', blockHash: null, blockNumber: null, transactionIndex: null }
    const receipt = { ...block, transactionHash: hash, status: '0x1', type: '0x0', logs: [], logsBloom: `0x${'00'.repeat(256)}`, gasUsed: '0x5208', cumulativeGasUsed: '0x5208', effectiveGasPrice: '0x5f5e100', contractAddress: null }
    const result = asked.method === 'eth_getTransactionReceipt' ? (mined ? receipt : null) : pending
    await route.fulfill({ json: { jsonrpc: '2.0', id: asked.id, result }, headers: { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' } })
  })
  await installWallet(page, { chain: 97, account: WITH_BNB })
  await page.addInitScript(([account, ...hashes]) => {
    const FUND = '0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83'
    sessionStorage.setItem(`parivault:97:${FUND}:${account}`, JSON.stringify(hashes))
  }, [WITH_BNB, hash, other])
  await page.goto('/#fund')
  await page.getByRole('button', { name: 'Connect wallet' }).click()
  // One waits for a block. Of the other our endpoint has heard nothing yet, as when a wallet sent it through its own.
  const warning = page.getByText('2 transactions you sent are still on the way.')
  await expect(warning).toBeVisible({ timeout: 30_000 })
  await page.getByText('Transactions in this tab (2)').click()
  await expect(page.getByRole('listitem').filter({ hasText: '0xcdcdcdcd' })).toContainText('Not seen yet', { timeout: 30_000 })
  await page.waitForTimeout(3_000) // the page redraws every second, and must not leave copies of the list behind
  await expect(page.getByText('Transactions in this tab (2)')).toHaveCount(1)
  mined = true
  await expect(page.getByRole('listitem').filter({ hasText: '0xabababab' })).toContainText('Confirmed', { timeout: 30_000 })
  await expect(page.getByText('A transaction you sent is still on the way.')).toBeVisible()
})
