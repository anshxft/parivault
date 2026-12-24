// Writes public/licences.txt: the licence of every package the website ships, as those licences ask. Runs before each build.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

const here = (path) => new URL(`../${path}`, import.meta.url)
const { packages } = JSON.parse(readFileSync(here('package-lock.json'), 'utf8'))

const shipped = Object.entries(packages)
  .filter(([path, entry]) => path && !entry.dev && existsSync(here(path)))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, entry]) => {
    const name = path.split('node_modules/').pop()
    const file = readdirSync(here(path)).find((entry) => /^licen[cs]e/i.test(entry))
    const text = file ? readFileSync(here(`${path}/${file}`), 'utf8').trim() : 'No licence text in the package.'
    return `${name} ${entry.version} (${entry.license ?? 'see below'})\n\n${text}`
  })

const rule = `\n\n${'-'.repeat(80)}\n\n`
writeFileSync(here('public/licences.txt'), ['Parivault is MIT licensed. It is built with these packages:', ...shipped].join(rule) + '\n')
console.log(`Wrote the licences of ${shipped.length} packages.`)
