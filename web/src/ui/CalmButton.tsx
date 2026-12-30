import { PauseIcon } from '@phosphor-icons/react/dist/csr/Pause'
import { PlayIcon } from '@phosphor-icons/react/dist/csr/Play'
import { setCalm, useCalm } from '../lib/calm'
import { cn } from '../lib/utils'

/** Stops everything that moves by itself: the films, the glass bird and the slow turn of the 3D door. */
export function CalmButton({ className }: { className?: string }) {
  const calm = useCalm()
  const Icon = calm ? PlayIcon : PauseIcon
  return (
    <button type="button" onClick={() => setCalm(!calm)} className={cn('inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold underline-offset-4 hover:underline', className)}>
      <Icon aria-hidden="true" weight="fill" /> {calm ? 'Play moving pictures' : 'Pause moving pictures'}
    </button>
  )
}
