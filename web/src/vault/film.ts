import { vaultFile } from './file'

/** The rendered frames of the vault door: 1 is wide open, SHUT is closed, LAST is locked. See /blender/chapter.py. */
export const SHUT = 80
export const LAST = 144

export type Cut = 'wide' | 'tall'

const PASSES = [16, 8, 4, 2, 1] // a rough film first, then the frames in between
const DOWNLOADS = 6
const DECODES = 3
const AHEAD = 6 // frames kept ready to draw on both sides of the one on screen
const KEEP = AHEAD + 3 // further away than this they are let go. All of them at once would fill a phone.

export type Film = { show: (frame: number) => void; setNear: (near: boolean) => void; close: () => void }

/**
 * Plays the film by hand. The frames wait as compressed files. The few around the playhead are unpacked away from the main
 * thread, so drawing one is only a copy and the scroll never waits for a picture.
 */
export function openFilm(canvas: HTMLCanvasElement, cut: Cut, onFirst: () => void): Film {
  const files: (Blob | undefined)[] = Array.from({ length: LAST })
  const ready = new Map<number, ImageBitmap>()
  const decoding = new Set<number>()
  const queue = PASSES.flatMap((gap, pass) =>
    [...files.keys()].filter((i) => i % gap === 0 && (pass === 0 || i % PASSES[pass - 1]! !== 0)),
  )
  const stop = new AbortController()
  const pen = canvas.getContext('2d', { alpha: false })
  let downloads = 0
  let wanted = 0
  let drawn = -1
  let near = false
  let tick = 0

  const closest = (has: (i: number) => boolean, reach: number) => {
    for (let away = 0; away <= reach; away++) {
      if (has(wanted - away)) return wanted - away
      if (has(wanted + away)) return wanted + away
    }
    return -1
  }

  const draw = () => {
    tick = 0
    const i = closest((n) => ready.has(n), LAST)
    if (i < 0 || i === drawn || stop.signal.aborted) return
    const picture = ready.get(i)!
    // One source pixel per canvas pixel. CSS makes it cover the window.
    if (canvas.width !== picture.width || canvas.height !== picture.height) {
      canvas.width = picture.width
      canvas.height = picture.height
    }
    pen?.drawImage(picture, 0, 0)
    if (drawn < 0) onFirst()
    drawn = i
  }
  const schedule = () => {
    if (!tick && near) tick = requestAnimationFrame(draw)
  }

  const tidy = () => {
    for (const [i, picture] of ready) {
      if (Math.abs(i - wanted) <= KEEP) continue
      if (ready.size === 1) return // something has to stay on screen
      picture.close()
      ready.delete(i)
    }
  }

  const unpack = () => {
    while (near && decoding.size < DECODES) {
      const waiting = (n: number) => Boolean(files[n]) && !ready.has(n) && !decoding.has(n)
      // Until the frames around the playhead have arrived, the closest one that has stands in for them.
      const best = closest((n) => ready.has(n) || decoding.has(n), LAST)
      const i = closest(waiting, best < 0 ? LAST : Math.max(AHEAD, Math.abs(best - wanted) - 1))
      if (i < 0) return
      decoding.add(i)
      createImageBitmap(files[i]!)
        .then((picture) => {
          if (stop.signal.aborted) return picture.close()
          ready.set(i, picture)
          tidy()
          schedule()
        })
        .catch(() => (files[i] = undefined)) // a damaged frame is skipped
        .finally(() => {
          decoding.delete(i)
          unpack()
        })
    }
  }

  const download = () => {
    while (near && downloads < DOWNLOADS && queue.length > 0) {
      const i = queue.shift()!
      downloads++
      fetch(vaultFile(`${cut}/${String(i + 1).padStart(4, '0')}.webp`), { signal: stop.signal })
        .then(async (answer) => {
          if (answer.ok) files[i] = await answer.blob()
          unpack()
        })
        .catch(() => undefined) // the frames around it stand in
        .finally(() => {
          downloads--
          download()
        })
    }
  }

  return {
    show(frame) {
      const index = Math.min(LAST - 1, Math.max(0, Math.round(frame) - 1))
      if (wanted === index) return
      wanted = index
      unpack()
      schedule()
    },
    setNear(value) {
      if (near === value) return
      near = value
      download()
      unpack()
      schedule()
    },
    close() {
      stop.abort()
      near = false
      cancelAnimationFrame(tick)
      for (const picture of ready.values()) picture.close()
      ready.clear()
    },
  }
}
