import { useRef, type ReactNode } from 'react'
import { cn } from '../lib/utils'
import { useSeen } from '../lib/watch'

/** A frame whose sides are drawn when it comes into view. */
export function Drawn({ children, className }: { children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  return (
    <div ref={box} data-seen={useSeen(box)} className={cn('drawn', className)}>
      {children}
    </div>
  )
}
