import { useCallback, useState } from 'react'
import { explain } from './errors'

export type ActionState = { stage: string | undefined; error: string | undefined; done: string | undefined }

const IDLE: ActionState = { stage: undefined, error: undefined, done: undefined }

/** Runs one user action at a time and keeps the line of text that says where it is. */
export function useAction() {
  const [state, setState] = useState<ActionState>(IDLE)
  const run = useCallback(async (done: string, work: (stage: (text: string) => void) => Promise<void>) => {
    setState({ ...IDLE, stage: 'Starting' })
    try {
      await work((stage) => setState({ ...IDLE, stage }))
      setState({ ...IDLE, done })
    } catch (error) {
      setState({ ...IDLE, error: explain(error) })
    }
  }, [])
  return { ...state, busy: state.stage !== undefined, run }
}
