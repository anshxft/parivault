import type { Page } from '@playwright/test'
import { expect, openLanding, test, wholePage } from './setup'

/** The scene behind the story of the home page: src/crowd. */
const story = (page: Page) => page.getByRole('region', { name: 'How encrypted requests change a run' })
const arrive = async (page: Page) => {
  await openLanding(page)
  await wholePage(page)
  await story(page).evaluate((element) => window.scrollTo(0, window.scrollY + element.getBoundingClientRect().top + window.innerHeight))
}

test('there is a picture behind the story, live or still, and never both', async ({ page }) => {
  await arrive(page)
  // A browser without a graphics card starts the live scene, finds that it is too slow, and goes over to the still picture.
  await expect(story(page).locator('canvas, img').first()).toBeVisible({ timeout: 20_000 })
  expect(await story(page).evaluate((element) => element.querySelectorAll('canvas, img').length)).toBe(1)
})

test('the words over the dark part are light, the small ones too', async ({ page }) => {
  await arrive(page)
  // Painted on a canvas, so that it does not matter in which notation the browser gives the colour.
  const lightness = await story(page).evaluate((element) => {
    element.dataset.crowd = 'live'
    return [...element.querySelectorAll('[data-beat="hide"], [data-beat="hide"] [data-foot]')].map((words) => {
      const pen = document.createElement('canvas').getContext('2d')!
      pen.fillStyle = getComputedStyle(words).color
      pen.fillRect(0, 0, 1, 1)
      return Math.min(...pen.getImageData(0, 0, 1, 1).data.slice(0, 3))
    })
  })
  expect(lightness).toHaveLength(2)
  for (const value of lightness) expect(value).toBeGreaterThan(200)
})

test('without WebGL the words of the story still have a picture behind them', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith('webgl') ? null : Reflect.apply(real, this, [kind, ...rest])
    } as typeof real
  })
  await arrive(page)
  await expect(story(page).locator('img')).toHaveAttribute('src', /\/vault\/crowd-(wide|tall)\.webp\?v=/, { timeout: 20_000 })
  await expect(story(page)).not.toHaveAttribute('data-crowd', 'live')
})

test('somebody who asked for less motion gets the picture, and no 3D is loaded for it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await arrive(page)
  await expect(story(page).locator('img')).toBeVisible()
  await expect(story(page).locator('canvas')).toHaveCount(0)
})
