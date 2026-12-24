import { useCallback, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'

/** From full detail down to a scene that only redraws while the page scrolls. Below `minFps` it steps down. */
const LEVELS = [
  { maxDpr: 1.75, moving: true, minFps: 38 },
  { maxDpr: 1, moving: true, minFps: 38 },
  { maxDpr: 0.6, moving: true, minFps: 15 },
  { maxDpr: 0.6, moving: false, minFps: 0 },
] as const
const PHONE_LEVEL = { maxDpr: 1.5, moving: true, minFps: 38 } as const

const WINDOW_SECONDS = 1
const SLOW_WINDOWS = 2 // one bad second while the page loads is not a slow computer
const PAUSE_SECONDS = 1 // a longer gap means the tab was in the background

export function useQuality(small: boolean) {
  const [level, setLevel] = useState(() => (drawsInSoftware() ? LEVELS.length - 1 : 0))
  const stepDown = useCallback(() => setLevel((now) => Math.min(now + 1, LEVELS.length - 1)), [])
  return { ...(small && level === 0 ? PHONE_LEVEL : LEVELS[level]!), stepDown }
}

let software: boolean | undefined

/** Without a graphics card the browser draws 3D on the processor, and moving detail would freeze the page. */
function drawsInSoftware(): boolean {
  if (software !== undefined) return software
  const gl = document.createElement('canvas').getContext('webgl2')
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  const name = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  software = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name)
  return software
}

/** Calls `onSlow` when the scene keeps missing its frame rate. Remount it to start measuring again. */
export function SpeedWatch({ minFps, onSlow }: { minFps: number; onSlow: () => void }) {
  const tally = useRef({ seconds: 0, frames: 0, slow: 0 })
  useFrame((_, delta) => {
    if (delta > PAUSE_SECONDS) return
    const seconds = tally.current.seconds + delta
    const frames = tally.current.frames + 1
    if (seconds < WINDOW_SECONDS) {
      tally.current = { ...tally.current, seconds, frames }
      return
    }
    const slow = frames / seconds < minFps ? tally.current.slow + 1 : 0
    tally.current = { seconds: 0, frames: 0, slow }
    if (slow === SLOW_WINDOWS) onSlow()
  })
  return null
}
