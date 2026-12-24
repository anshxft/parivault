import { expect, test } from './setup'

const PAGES = [
  { hash: '', title: 'Parivault', heading: /^Nobody can see your withdrawal/ },
  { hash: '#demo', title: 'Parivault, try a run without a wallet', heading: undefined },
  { hash: '#challenge', title: 'Parivault, the bank run challenge', heading: 'Your fund is in trouble. What do you do?' },
  { hash: '#lab', title: 'Parivault, the bank run lab', heading: 'Run on the fund as often as you like' },
  { hash: '#privacy', title: 'Parivault, who can see what', heading: 'Look at one round as somebody else' },
  { hash: '#proof', title: 'Parivault, check the fund yourself', heading: 'Check the fund yourself' },
  { hash: '#fund', title: 'Parivault, the live fund', heading: undefined },
]

for (const { hash, title, heading } of PAGES) {
  test(`${hash || 'landing'} opens and fits the screen`, async ({ page }) => {
    await page.goto(`/${hash}`)
    await expect(page).toHaveTitle(title)
    if (heading) await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
    await expect(page.getByRole('contentinfo')).toBeAttached()
    const tooWide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(tooWide).toBeLessThanOrEqual(0)
    const unnamed = await page.evaluate(() =>
      [...document.querySelectorAll('button, a[href]')].filter((e) => !(e.textContent?.trim() || e.getAttribute('aria-label') || e.querySelector('[aria-label], img[alt]'))).map((e) => e.outerHTML.slice(0, 120)))
    expect(unnamed, 'buttons and links without a name').toEqual([])
  })
}

test('a lock needs a second member, and the first cannot be both', async ({ page }) => {
  await page.goto('/')
  const council = page.getByRole('region', { name: "One member can't lock your money" })
  await council.getByRole('button', { name: 'Member 2' }).click()
  await expect(council.getByRole('status')).toContainText('Now a second one has to agree')
  await council.getByRole('button', { name: 'Member 2' }).click()
  await expect(council.getByRole('status')).toContainText('Refused')
  await council.getByRole('button', { name: 'Member 3' }).click()
  await expect(council.getByRole('status')).toContainText('Members 2 and 3 agree')
  await council.getByRole('button', { name: 'Start over' }).click()
  await expect(council.getByRole('status')).toContainText('Nothing is planned')
})

test('the first screen leads to everything a judge wants to see', async ({ page }) => {
  await page.goto('/')
  // Recording a trace can hold WebKit up for seconds while the page is drawn. This test is about what is there, not how soon.
  await expect(page.getByRole('main')).toBeVisible({ timeout: 20_000 })
  for (const name of ['Take the bank run challenge', 'Try the demo', 'Check it on the chain', 'Read the documents']) {
    await expect(page.getByRole('main').getByRole('link', { name }).first()).toBeInViewport()
  }
})

test('the questions say what the interest would cost with real money', async ({ page }) => {
  await page.goto('/')
  const questions = page.getByRole('region', { name: 'Questions before you join' })
  await questions.getByText('Would this interest work with real money?').click()
  await expect(questions.getByText('it would be far too expensive')).toBeVisible()
  await expect(questions.getByRole('link', { name: 'What real money would need' })).toHaveAttribute('href', /MAINNET_READINESS\.md#the-interest-reserve$/)
})
