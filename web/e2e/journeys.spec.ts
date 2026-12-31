import type { Page } from '@playwright/test'
import { expect, openLanding, test, wholePage } from './setup'

/** What visitors do on the site, from the menu to the last figure. */
const fitsTheScreen = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const ROUTES = ['', '#challenge', '#demo', '#lab', '#privacy', '#proof', '#fund']
const SIZES = [[320, 568], [360, 800], [375, 812], [390, 844], [402, 874], [430, 932], [440, 956], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080]] as const

for (const hash of ROUTES) {
  test(`${hash || 'the landing page'} fits eleven screens, and cuts nothing off`, async ({ page, browserName, hasTouch }) => {
    test.skip(browserName !== 'chromium' || hasTouch, 'the sizes are the same in every browser')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`/${hash}`)
    await wholePage(page)
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height })
      await expect.poll(() => fitsTheScreen(page), { message: `${width}x${height}` }).toBeLessThanOrEqual(0)
      const cut = await page.evaluate(() => [...document.querySelectorAll('[data-card-face]')].filter((card) => card.scrollHeight > card.clientHeight + 1).map((card) => card.querySelector('h3')?.textContent))
      expect(cut, `cards that hide their end at ${width}x${height}`).toEqual([])
    }
  })
}

test('the menu, a reload, back and forward all lead to the right page', async ({ page, hasTouch }) => {
  await openLanding(page)
  const follow = async (name: string) => {
    if (hasTouch) await page.getByRole('button', { name: 'Open menu' }).click()
    await page.locator(hasTouch ? '#site-menu' : 'nav[aria-label="Main"]').getByRole('link', { name: new RegExp(`^${name}`) }).click()
  }
  await follow('Demo')
  await expect(page).toHaveTitle('Parivault, try a run without a wallet')
  await expect(page.locator('a[aria-current="page"][href="#demo"]').first()).toBeAttached()
  await page.reload()
  await expect(page).toHaveTitle('Parivault, try a run without a wallet')
  await follow('Privacy')
  await expect(page).toHaveTitle('Parivault, who can see what')
  await page.goBack()
  await expect(page).toHaveTitle('Parivault, try a run without a wallet')
  await page.goForward()
  await expect(page).toHaveTitle('Parivault, who can see what')
})

test('the phone menu holds the page still, keeps the focus and closes with Escape', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'only for phones')
  await openLanding(page)
  const toggle = page.getByRole('button', { name: 'Open menu' })
  await toggle.click()
  const menu = page.locator('#site-menu')
  await expect(menu.getByRole('link').first()).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('hidden')
  for (const link of await menu.getByRole('link').all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await page.keyboard.press('Escape')
  await expect(toggle).toBeFocused()
  await expect(menu).toHaveAttribute('inert', '')
})

test('the comparison on the landing page adds up, and goes back to the start', async ({ page }) => {
  await openLanding(page)
  const line = page.locator('section[aria-labelledby="line"]')
  const cash = line.getByRole('slider', { name: /^Cash the fund has/ })
  const figure = (name: string) => line.locator('dl > div', { has: page.getByText(name, { exact: true }) }).locator('dd')
  const amount = async (name: string) => Number((await figure(name).innerText()).replaceAll(',', ''))
  await cash.fill('30')
  expect(await amount('Your share of the cash')).toBeCloseTo((await amount('Paid to you')) + (await amount('Exit cost')), 1)
  await cash.fill('100')
  await expect(figure('Exit cost')).toHaveText('0.00')
  await line.getByRole('button', { name: 'Reset' }).click()
  await expect(cash).toHaveValue('50')
})

test('a hidden total and a real zero are told apart', async ({ page }) => {
  await openLanding(page)
  await wholePage(page)
  const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'A crowd too small to hide in stays hidden' }) })
  const leavers = card.getByRole('slider')
  await expect(card.getByRole('status')).toContainText('This zero hides a total')
  await leavers.fill('0')
  await expect(card.getByRole('status')).toContainText('this zero is real')
  await leavers.fill('3')
  await expect(card.getByRole('status')).toContainText('can be published')
})

test('the demo settles a shortage, and a blank pays nothing', async ({ page }) => {
  await page.goto('/#demo')
  await page.getByRole('slider', { name: /^Cash the fund has today/ }).fill('1500')
  await page.getByRole('slider', { name: /^Others who withdraw before you/ }).fill('3')
  await page.getByRole('radio', { name: 'Withdraw all' }).check({ force: true })
  await page.getByRole('button', { name: 'Close the round' }).click()
  await expect(page.getByText('Parivault pays you')).toBeVisible()
  await page.getByText('See the exact figures').first().click()
  await expect(page.getByRole('columnheader', { name: 'Exit cost' }).first()).toBeVisible()
  await page.getByRole('radio', { name: 'Blank move' }).check({ force: true })
  await page.getByRole('button', { name: 'Close the round' }).click()
  await expect(page.getByRole('button', { name: 'Round closed' })).toBeDisabled()
  await expect(page.getByText('Parivault pays you')).toHaveCount(0)
})

test('ten thousand people are worked out without holding up the page', async ({ page }) => {
  await page.goto('/#lab')
  await page.getByText('Change the numbers').click()
  const people = page.getByRole('spinbutton', { name: 'People in the fund' })
  await people.fill('10000')
  await people.press('Enter')
  await expect(page.getByText(/One dot is \d+ people/).first()).toBeVisible()
  const step = page.getByRole('slider', { name: 'Step of the story' })
  await step.fill('3')
  await expect(step).toHaveValue('3')
  await page.getByRole('region', { name: 'Follow one investor' }).getByRole('slider').fill('9999')
  await expect(page.getByRole('region', { name: 'Follow one investor' })).toContainText('Investor 9,999 of 10,000')
})

test('every role is refused what the rules keep from it, and told who may read it', async ({ page }) => {
  await page.goto('/#privacy')
  for (const [role, refusals] of [['You', 5], ['Another investor', 9], ['The council', 8], ['Anyone', 9]] as const) {
    await page.getByRole('radio', { name: role, exact: true }).check({ force: true })
    await expect(page.getByRole('button', { name: /^Try to read it/ })).toHaveCount(refusals)
  }
  await page.getByRole('button', { name: 'Try to read it: What you were paid' }).click()
  await expect(page.getByText('Only you can read it. That does not change')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'What opens, and when' })).toBeAttached()
})

test('one service that fails does not hide the others', async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ status: 500, body: '' }))
  await page.goto('/#proof')
  await expect(page.getByText('The hosted keeper does not answer.')).toBeVisible({ timeout: 40_000 })
  await expect(page.getByRole('region', { name: 'A run on BNB testnet, from start to end' })).toContainText('Each was paid the same share of what it held.')
  await page.getByRole('button', { name: 'What it does not prove' }).click()
  await expect(page.getByRole('heading', { name: 'What this does not prove' })).toBeFocused()
  expect(new URL(page.url()).hash).toBe('#proof')
})

test('with less motion nothing waits for an animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLanding(page)
  await wholePage(page)
  await expect(page.locator('html.lenis')).toHaveCount(0)
  const moving = await page.evaluate(() => document.getAnimations().filter((one) => one.playState === 'running' && Number(one.effect?.getComputedTiming().duration) > 1).length)
  expect(moving).toBe(0)
})

test('every slider has a name', async ({ page }) => {
  for (const hash of ['', '#demo', '#lab']) {
    await page.goto(`/${hash}`)
    await wholePage(page)
    await page.evaluate(() => document.querySelectorAll('details').forEach((one) => { one.open = true }))
    // A label names the first control inside it, so a readout in <output> takes the name away from the slider.
    const unnamed = await page.evaluate(() => [...document.querySelectorAll<HTMLInputElement>('input[type="range"]')].filter((one) => !one.getAttribute('aria-label') && !one.labels?.length).map((one) => one.parentElement?.textContent))
    expect(unnamed, hash).toEqual([])
  }
})

test('the foot of each page leads through the tour, without a wallet', async ({ page }) => {
  await page.goto('/#challenge')
  for (const [link, title] of [
    ['Run a whole crowd', 'Parivault, the bank run lab'],
    ['See what the blockchain reveals', 'Parivault, who can see what'],
    ['Verify a real settlement', 'Parivault, check the fund yourself'],
    ['Explore the live fund', 'Parivault, the live fund'],
  ]) {
    await page.getByRole('contentinfo').getByRole('link', { name: link }).click()
    await expect(page).toHaveTitle(title!)
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
  }
  await expect(page.getByRole('contentinfo').locator('a[aria-current="page"][href="#fund"]')).toHaveCount(1)
})

test('the home page shows the whole way through, in the same order as the foot of the page', async ({ page }) => {
  await page.goto('/')
  const way = page.getByRole('navigation', { name: 'The way through' }).getByRole('link')
  await expect(way).toHaveCount(5)
  expect(await way.evaluateAll((links) => links.map((link) => link.getAttribute('href')))).toEqual(['#challenge', '#lab', '#privacy', '#proof', '#fund'])
  await way.nth(1).click()
  await expect(page).toHaveTitle('Parivault, the bank run lab')
})

test('three people see the same round at a glance, and the limit is said beside it', async ({ page }) => {
  await page.goto('/#privacy')
  const glance = page.getByRole('region', { name: 'You, the council, everyone' })
  await expect(glance.getByRole('row', { name: /^What you asked for/ })).toHaveText(/Only you\s*Hidden\s*Hidden/)
  await expect(glance.getByRole('row', { name: /^The cash there is right now/ })).toHaveText(/Hidden\s*Hidden\s*Hidden/)
  await expect(glance.getByText(/the council can work out more/)).toBeVisible()
})

test('one request is followed from the browser to the payout, and only its owner sees amounts', async ({ page }) => {
  await openLanding(page)
  const section = page.getByRole('region', { name: 'One request, and three views of it' })
  const steps = section.getByRole('group', { name: 'Steps of a request' }).getByRole('button')
  await expect(steps).toHaveCount(4)
  const view = (name: string) => section.locator('h3', { hasText: name }).locator('..')
  for (let i = 0; i < 4; i++) {
    await steps.nth(i).click()
    await expect(steps.nth(i)).toHaveAttribute('aria-pressed', 'true')
    for (const name of ['What the contract works with', 'What everyone else sees']) expect(await view(name).innerText()).not.toMatch(/\d\.\d\d/)
  }
  await expect(view('What you know')).toContainText('Paid 492.19 USDC, 49.22% of your request')
  await expect(section).toContainText('None of it creates cash.')
})

test('a phone does not zoom in on a field', async ({ page }) => {
  for (const hash of ['', '#demo', '#lab', '#fund']) {
    await page.goto(`/${hash}`)
    await wholePage(page)
    const small = await page.evaluate(() => [...document.querySelectorAll('input:not([type="range"], [type="radio"]), select, textarea')].filter((one) => parseFloat(getComputedStyle(one).fontSize) < 16).length)
    expect(small, hash).toBe(0)
  }
})

test('a new page has the focus at its top, and the way past the bar leads to its heading', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'about the keyboard')
  await page.goto('/#lab')
  await wholePage(page)
  await page.locator('nav[aria-label="Main"]').getByRole('link', { name: /^Challenge/ }).press('Enter')
  await expect(page).toHaveTitle('Parivault, the bank run challenge')
  await wholePage(page)
  await expect(page.getByRole('group', { name: 'Parivault, the bank run challenge' })).toBeFocused()
  const skip = page.getByRole('button', { name: 'Skip to the page' })
  await skip.focus()
  await skip.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
})

test('the page behind the open menu is out of reach, and back when it closes', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'the menu is for phones')
  await page.goto('/#lab')
  await wholePage(page)
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect.poll(() => page.locator('main').evaluate((main) => main.closest('[inert]') !== null)).toBe(true)
  await page.getByRole('button', { name: 'Close menu' }).click()
  await expect.poll(() => page.locator('main').evaluate((main) => main.closest('[inert]') !== null)).toBe(false)
})

test('a number beyond the limit goes back to the one that counts', async ({ page }) => {
  await page.goto('/#lab')
  await wholePage(page)
  await page.getByText('Change the numbers').click()
  const people = page.getByLabel('People in the fund')
  const most = (await people.getAttribute('max'))!
  for (const wanted of [Number(most) + 5, Number(most) + 900]) {
    await people.fill(String(wanted))
    await people.press('Tab')
    await expect(people).toHaveValue(most)
  }
})
