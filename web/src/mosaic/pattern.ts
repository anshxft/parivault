import { seeded } from '../lib/seeded'
import type { Shape, TileLook } from './Tile'

export const COLUMNS = 23
export const ROWS = 3
export const CENTER = { row: 1, column: 11 }

const NONE = 'transparent'
const COLORS = ['sage', 'emerald', 'silver', 'steel', 'ink', 'pine'].map((name) => `var(--color-${name})`)
const DARK = new Set(['emerald', 'ink', 'pine'].map((name) => `var(--color-${name})`))
const SHAPES: Shape[] = ['plain', 'disc', 'quarter', 'bite', 'wedge', 'diamond', 'dome', 'rings', 'bands', 'mark']
/** Close-ups of the vault between the flat shapes, by row and column. */
const PHOTOS: Record<string, string> = {
  '0-9': 'bolts',
  '2-9': 'coins',
  '1-13': 'dial',
  '0-14': 'drawers',
  '2-12': 'clock',
  '1-7': 'glass',
  '0-5': 'slot',
  '2-16': 'scale',
  '1-18': 'bolts',
  '1-3': 'dial',
}

/** The same mosaic on every visit. Neighbours never share a colour, so each shape reads on its own. */
export function mosaic(): TileLook[][] {
  const random = seeded(20)
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)]!
  const rows: TileLook[][] = []
  for (let r = 0; r < ROWS; r++) {
    const row: TileLook[] = []
    for (let c = 0; c < COLUMNS; c++) {
      const near = [row[c - 1], rows[r - 1]?.[c]].flatMap((tile) => (tile ? [tile.back, tile.front] : []))
      const free = COLORS.filter((color) => !near.includes(color))
      const color = pick(free)
      const shape = pick(SHAPES)
      const photo = PHOTOS[`${r}-${c}`]
      if (photo) row.push({ shape: 'plain', back: 'var(--color-night)', front: NONE, photo: `/vault/${photo}-tile.webp` })
      else if (shape === 'plain') row.push({ shape, back: color, front: color })
      else if (shape === 'mark' || shape === 'bite') row.push({ shape, back: color, front: DARK.has(color) ? 'var(--color-page)' : 'var(--color-ink)' })
      else row.push({ shape, back: NONE, front: color })
    }
    rows.push(row)
  }
  return rows
}
