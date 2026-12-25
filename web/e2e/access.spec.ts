import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { AxeResults } from 'axe-core'
import { expect, test } from './setup'

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']

for (const hash of ['', '#demo', '#challenge', '#lab', '#privacy', '#proof', '#fund']) {
  test(`axe finds no accessibility problem on ${hash || 'the landing page'}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`/${hash}`)
    await expect(page.getByRole('main')).toBeVisible({ timeout: 20_000 })
    await page.evaluate(axe)
    const problems = await page.evaluate(async (values) => {
      const { axe } = window as unknown as { axe: { run: (on: Document, options: object) => Promise<AxeResults> } }
      const { violations } = await axe.run(document, { runOnly: { type: 'tag', values } })
      return violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.target}`)
    }, RULES)
    expect(problems).toEqual([])
  })
}
