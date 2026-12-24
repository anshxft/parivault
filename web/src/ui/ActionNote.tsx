import type { ActionState } from '../fund/useAction'
import { cn } from '../lib/utils'

export function ActionNote({ stage, error, done, className }: ActionState & { className?: string }) {
  return (
    <p role="status" className={cn('min-h-6 text-[0.95rem]', error && 'font-medium text-alert', className)}>
      {error ?? done ?? (stage && `${stage}…`)}
    </p>
  )
}
