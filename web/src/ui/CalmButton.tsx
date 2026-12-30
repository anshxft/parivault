import { PauseIcon } from '@phosphor-icons/react/dist/csr/Pause'
import { PlayIcon } from '@phosphor-icons/react/dist/csr/Play'
import { setCalm, useCalm } from '../lib/calm'
import { useReducedMotion } from '../lib/watch'
import { cn } from '../lib/utils'

/** Stops everything that moves by itself: the films, the glass bird, the changing word at the top and the slow drift of the 3D door. The rest moves only with the scroll or a press. */
export function CalmButton({ className }: { className?: string }) {
  const calm = useCalm()
  // This device already asked for no motion, so there is nothing to pause.
  if (useReducedMotion()) return null
  const Icon = calm ? PlayIcon : PauseIcon
  return (
    <button type="button" onClick={() => setCalm(!calm)} className={cn('inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold underline-offset-4 hover:underline', className)}>
      <Icon aria-hidden="true" weight="fill" /> {calm ? 'Play motion' : 'Pause motion'}
    </button>
  )
}
