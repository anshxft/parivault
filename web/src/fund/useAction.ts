import { useCallback, useRef, useState } from 'react'
import type { Hex } from 'viem'
import { explain } from './errors'

export type Step = 'encrypt' | 'confirm' | 'chain'
/** Says what is happening now. The step moves the progress line; without one it stays where it is. */
export type Stage = (text: string, step?: Step, tx?: Hex) => void
export type ActionState = {
  stage: string | undefined
  step: Step | undefined
  /** The steps this action goes through. Only some of them encrypt anything. */
  path: Step[]
  error: string | undefined
  done: string | undefined
  /** The latest transaction this action sent. */
  tx: Hex | undefined
}

const PLAIN: Step[] = ['confirm', 'chain']
const PRIVATE: Step[] = ['encrypt', ...PLAIN]
const IDLE: ActionState = { stage: undefined, step: undefined, path: PLAIN, error: undefined, done: undefined, tx: undefined }

/** Runs one user action at a time and keeps the line of text that says where it is. */
export function useAction() {
  const [state, setState] = useState<ActionState>(IDLE)
  const running = useRef(false)
  const run = useCallback(async (done: string, work: (stage: Stage) => Promise<void>) => {
    if (running.current) return
    running.current = true
    setState({ ...IDLE, stage: 'Starting' })
    try {
      await work((stage, step, tx) =>
        setState((now) => ({ ...IDLE, stage, tx: tx ?? now.tx, step: step ?? now.step, path: step === 'encrypt' ? PRIVATE : now.path })),
      )
      setState(({ tx }) => ({ ...IDLE, done, tx }))
    } catch (error) {
      const message = explain(error)
      setState(({ tx }) => ({ ...IDLE, error: message, tx }))
    } finally {
      running.current = false
    }
  }, [])
  return { ...state, busy: state.stage !== undefined, run }
}
