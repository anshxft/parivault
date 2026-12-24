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

export type Film = { show: (frame: number) => void; redraw: () => void; setNear: (near: boolean) => void; close: () => void }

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
    if (!shown) onFirst()
    shown = true
    drawn = picture
    const scale = Math.max(canvas.width / picture.naturalWidth, canvas.height / picture.naturalHeight)
    const [width, height] = [picture.naturalWidth * scale, picture.naturalHeight * scale]
    canvas.getContext('2d')?.drawImage(picture, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height)
  }
  const next = async (): Promise<void> => {
    if (closed || !near) return
    const i = queue.shift()
    if (i === undefined) return
    const picture = new Image()
    pending.add(picture)
    picture.src = `${folder}/${name(i * step + 1)}.webp`
    try {
      await picture.decode()
      if (closed) return
      frames[i] = picture
      draw()
    } catch {
      // One missing frame only means its neighbour is shown instead.
    } finally {
      pending.delete(picture)
    }
    void next()
  }
  return {
    show(frame) {
      const index = Math.min(count - 1, Math.max(0, Math.round((frame - 1) / step)))
      // ScrollTrigger may tick many times within the same rendered frame.
      if (wanted === index) return
      wanted = index
      for (let away = 1; away <= AHEAD; away++) {
        for (const i of [wanted - away, wanted + away]) frames[i]?.decode().catch(() => undefined)
      }
      draw()
    },
    /** After the canvas changes size, which also clears it. */
    redraw() {
      drawn = undefined
      draw()
    },
    setNear(value) {
      if (closed || near === value) return
      near = value
      // Keep completed frames for reverse scrolling. Finish only in-flight requests when far away.
      if (!near) return
      for (let i = pending.size; i < AT_ONCE; i++) void next()
    },
    close() {
      closed = true
      for (const picture of pending) picture.removeAttribute('src')
      pending.clear()
      drawn = undefined
      frames.length = 0
    },
  }
}
