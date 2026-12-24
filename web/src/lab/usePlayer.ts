import { useEffect, useState } from 'react'
import type { Result } from '../sim/simulate'
import { storyOf } from './steps'

const STEP_MS = 1_500

/** Where the story is, and what moves it on. It never starts by itself. */
export function usePlayer(result: Result) {
  const story = storyOf(result)
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const last = story.length - 1
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => {
      setAt(Math.min(at + 1, last))
      if (at + 1 >= last) setPlaying(false)
    }, STEP_MS)
    return () => clearTimeout(timer)
  }, [playing, at, last])
  return {
    story, at, last, playing, step: story[at]!,
    toggle: () => { if (at === last) setAt(0); setPlaying(!playing) },
    goTo: (step: number) => { setPlaying(false); setAt(step) },
  }
}
