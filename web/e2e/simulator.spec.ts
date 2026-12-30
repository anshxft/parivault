import { expect, test } from './setup'

test('the challenge can be played to the end with every choice', async ({ page }) => {
  await page.goto('/#challenge')
  for (const choice of ['Take out everything', 'Take out 40,000', 'Stay', 'Send a blank move']) {
    await page.getByRole('button', { name: new RegExp(`^${choice}`) }).click()
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
    await expect(page.getByRole('heading', { name: 'Your 100,000, after the first day' })).toBeVisible()
    await page.getByRole('button', { name: 'See what happens next' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The locked money is back')
    await page.getByRole('button', { name: 'Play again' }).click()
  }
})

test('the lab tells a story step by step, also with 10,000 people', async ({ page }) => {
  await page.goto('/#lab')
  const step = page.getByRole('slider', { name: 'Step of the story' })
  await expect(page.getByText('The fund holds 30% of its money in cash.')).toBeVisible()
  await step.fill('2')
  await expect(page.getByText(/53 people out, 1 paid a part, 66 paid nothing/)).toBeVisible()
  await page.getByRole('radio', { name: 'What anyone can see' }).check({ force: true })
  await expect(page.getByText(/wallets have moved in this round/)).toBeVisible()
  await page.getByText('Change the numbers').click()
  const people = page.getByRole('spinbutton', { name: 'People in the fund' })
  await people.fill('10000')
  await people.press('Enter')
  await expect(page.getByText(/One dot is \d+ people/).first()).toBeVisible()
})

test('the story plays by itself only when asked', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#lab')
  const step = page.getByRole('slider', { name: 'Step of the story' })
  await page.waitForTimeout(2_000)
  await expect(step).toHaveValue('0')
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(step).toHaveValue('1', { timeout: 4_000 })
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
})

test('each role sees what the rules allow, and a refusal says why', async ({ page }) => {
  await page.goto('/#privacy')
  const refuse = page.getByRole('button', { name: 'Try to read it: The amount you asked for' })
  await refuse.click()
  await expect(page.getByText('Refused', { exact: true })).toBeVisible()
  await expect(page.getByText('The access list for this number has two entries: you and the fund itself.')).toBeVisible()
  await page.locator('label').filter({ hasText: /^You$/ }).click() // the label, as a visitor does: the input itself is hidden
  await expect(page.getByText('400.00')).toBeVisible()
  await expect(refuse).toHaveCount(0)
})
