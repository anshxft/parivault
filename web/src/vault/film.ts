/** The rendered frames of the vault door: 1 is wide open, SHUT is closed, LAST is locked. See /blender/chapter.py. */
export const SHUT = 80
export const LAST = 144

type Cut = { folder: string; step: number }
const WIDE: Cut = { folder: '/vault/wide', step: 1 }
const TALL: Cut = { folder: '/vault/tall', step: 2 } // phones get every other frame
export const cutFor = (portrait: boolean): Cut => (portrait ? TALL : WIDE)

const PASSES = [16, 8, 4, 2, 1] // a rough film first, then the frames in between
const AT_ONCE = 6
const AHEAD = 3 // frames kept decoded on both sides, so drawing never waits

const name = (frame: number) => String(frame).padStart(4, '0')

export type Film = { show: (frame: number) => void; setNear: (near: boolean) => void; close: () => void }

/** Draws the nearest frame that has arrived. Holds the compressed pictures only: 144 decoded ones would fill a phone. */
export function openFilm(canvas: HTMLCanvasElement, { folder, step }: Cut, onFirst: () => void): Film {
  const count = Math.floor((LAST - 1) / step) + 1
  const frames: (HTMLImageElement | undefined)[] = Array.from({ length: count })
  const queue = PASSES.flatMap((gap, pass) =>
    [...frames.keys()].filter((i) => i % gap === 0 && (pass === 0 || i % PASSES[pass - 1]! !== 0)),
  )
  let wanted = 0
  let drawn: HTMLImageElement | undefined
  let shown = false
  let near = false
  const pending = new Set<HTMLImageElement>()
  let closed = false

  const nearest = () => {
    for (let away = 0; away < count; away++) {
      const hit = frames[wanted - away] ?? frames[wanted + away]
      if (hit) return hit
    }
    return undefined
  }
  const draw = () => {
    const picture = nearest()
    if (!picture || picture === drawn) return
    // Keep one source pixel per canvas pixel. CSS covers the viewport, including on resize.
    if (canvas.width !== picture.naturalWidth || canvas.height !== picture.naturalHeight) {
      canvas.width = picture.naturalWidth
      canvas.height = picture.naturalHeight
    }
    canvas.getContext('2d', { alpha: false })?.drawImage(picture, 0, 0)
    if (!shown) onFirst()
    shown = true
    drawn = picture
  }
  let tick = 0
  const schedule = () => {
    if (tick || !near || closed) return
    tick = requestAnimationFrame(() => {
      tick = 0
      if (near && !closed) draw()
    })
  }
  const next = () => {
    if (closed || !near) return
    const i = queue.shift()
    if (i === undefined) return
    const picture = new Image()
    pending.add(picture)
    // Download the whole sequence progressively, but only request decoded pixels near the playhead.
    picture.decoding = 'async'
    picture.onload = picture.onerror = () => {
      pending.delete(picture)
      if (closed) return
      if (picture.naturalWidth) {
        frames[i] = picture
        if (Math.abs(i - wanted) <= AHEAD) void picture.decode().catch(() => undefined)
        if (frames[wanted] !== drawn || !drawn) schedule()
      }
      next()
    }
    picture.src = `${folder}/${name(i * step + 1)}.webp`
  }
  return {
    show(frame) {
      const index = Math.min(count - 1, Math.max(0, Math.round((frame - 1) / step)))
      // ScrollTrigger may tick many times within the same rendered frame.
      if (wanted === index) return
      const previous = wanted
      wanted = index
      for (let i = index - AHEAD; i <= index + AHEAD; i++) {
        if (Math.abs(i - previous) > AHEAD) void frames[i]?.decode().catch(() => undefined)
      }
      schedule()
    },
    setNear(value) {
      if (closed || near === value) return
      near = value
      // Keep completed frames for reverse scrolling. Finish only in-flight requests when far away.
      if (!near) return
      schedule()
      for (let i = pending.size; i < AT_ONCE; i++) void next()
    },
    close() {
      closed = true
      cancelAnimationFrame(tick)
      for (const picture of pending) picture.removeAttribute('src')
      pending.clear()
      drawn = undefined
      frames.length = 0
    },
  }
}
