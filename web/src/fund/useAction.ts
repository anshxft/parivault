import { useCallback, useState } from 'react'
import { explain } from './errors'

export type Step = 'encrypt' | 'confirm' | 'chain'
/** Says what is happening now. The step moves the progress line; without one it stays where it is. */
export type Stage = (text: string, step?: Step) => void
export type ActionState = {
  stage: string | undefined
  step: Step | undefined
  /** The steps this action goes through. Only some of them encrypt anything. */
  path: Step[]
  error: string | undefined
  done: string | undefined
}

const PLAIN: Step[] = ['confirm', 'chain']
const PRIVATE: Step[] = ['encrypt', ...PLAIN]
const IDLE: ActionState = { stage: undefined, step: undefined, path: PLAIN, error: undefined, done: undefined }

/** Runs one user action at a time and keeps the line of text that says where it is. */
export function useAction() {
  const [state, setState] = useState<ActionState>(IDLE)
  const run = useCallback(async (done: string, work: (stage: Stage) => Promise<void>) => {
    setState({ ...IDLE, stage: 'Starting' })
    try {
      await work((stage, step) =>
        setState((now) => ({ ...IDLE, stage, step: step ?? now.step, path: step === 'encrypt' ? PRIVATE : now.path })),
      )
      setState({ ...IDLE, done })
    } catch (error) {
      setState({ ...IDLE, error: explain(error) })
    }
  }, [])
  return { ...state, busy: state.stage !== undefined, run }
}
