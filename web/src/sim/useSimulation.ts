import { useEffect, useState } from 'react'
import type { Setup } from './crowd'
import type { Result } from './simulate'

type Shown = { setup: Setup; result: Result }

/** The result for the latest setup. While a new one is worked out the old one stays, with `busy` set. */
export function useSimulation(setup: Setup) {
  const [shown, setShown] = useState<Shown>()
  const [failed, setFailed] = useState<Setup>()
  useEffect(() => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Result>) => setShown({ setup, result: data })
    worker.onerror = () => setFailed(setup)
    worker.postMessage(setup)
    return () => worker.terminate()
  }, [setup])
  return { ...shown, busy: shown?.setup !== setup && failed !== setup, failed: failed === setup }
}
