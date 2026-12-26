import { useEffect, useState, type ReactNode } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { TOUCH } from '../lib/watch'
import { SpeedWatch, useQuality } from './useQuality'

export type SceneProps = { still: boolean; visible: boolean; onReady: () => void }
/** `calm`: draw only while a part moves, and let the picture rest in between. Phones get this. */
export type Detail = { still: boolean; calm: boolean }

type Props = SceneProps & { children: (detail: Detail) => ReactNode }

/** The canvas for live 3D. It lowers its own detail when the computer cannot keep up. */
export function VaultCanvas({ still, visible, onReady, children }: Props) {
  const small = window.matchMedia('(max-width: 767px)').matches
  const quality = useQuality(small)
  const [prepared, setPrepared] = useState(false)
  const paused = still || !quality.moving
  const calm = !paused && TOUCH
  return (
    <Canvas
      aria-hidden="true"
      dpr={Math.min(window.devicePixelRatio, quality.maxDpr)}
      frameloop={!visible || !prepared ? 'never' : paused || calm ? 'demand' : 'always'}
      camera={{ fov: 32, near: 0.5, far: 60, position: [0, 0, 12] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.debug.checkShaderErrors = import.meta.env.DEV // asking for errors makes the page wait for the graphics card
      }}
    >
      {children({ still: paused, calm })}
      <Prepare
        onDone={() => {
          setPrepared(true)
          onReady()
        }}
      />
      {prepared && !paused && !calm && <SpeedWatch key={quality.maxDpr} minFps={quality.minFps} onSlow={quality.stepDown} />}
    </Canvas>
  )
}

/** Has the graphics card build the materials in the background. Drawing at once would freeze the page while it does. */
function Prepare({ onDone }: { onDone: () => void }) {
  const { gl, scene, camera, invalidate } = useThree()
  useEffect(() => {
    let gone = false
    const done = () => {
      if (gone) return
      onDone()
      invalidate()
    }
    gl.compileAsync(scene, camera).then(done, done) // if it cannot, the first frame builds them instead
    return () => {
      gone = true
    }
    // Once per canvas: a new onDone is the same request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera])
  return null
}
