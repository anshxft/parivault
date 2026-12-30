import { expect, openLanding, test, wholePage } from './setup'

test('one button stops everything that moves by itself, and the choice stays', async ({ page, hasTouch }) => {
  await openLanding(page)
  await wholePage(page)
  const moving = () =>
    page.evaluate(() => {
      const films = [...document.querySelectorAll('video')].filter((film) => !film.paused).length
      const bird = document.querySelector('.floating img')
      return films + (bird && getComputedStyle(bird).animationPlayState === 'running' ? 1 : 0)
    })
  if (hasTouch) await expect.poll(moving).toBeGreaterThan(0)
  const foot = page.getByRole('contentinfo')
  await foot.getByRole('button', { name: 'Pause motion' }).click()
  await expect(foot.getByRole('button', { name: 'Play motion' })).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect.poll(moving).toBe(0)
  await page.reload()
  await wholePage(page)
  await expect.poll(moving).toBe(0)
  await foot.getByRole('button', { name: 'Play motion' }).click()
  await expect(foot.getByRole('button', { name: 'Pause motion' })).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 0))
  if (hasTouch) await expect.poll(moving).toBeGreaterThan(0)
})
