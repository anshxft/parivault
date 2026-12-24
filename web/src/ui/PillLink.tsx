import type { ReactNode } from 'react'
import { ArrowUpRightIcon } from '@phosphor-icons/react/dist/csr/ArrowUpRight'
import { cn } from '../lib/utils'

type Props = { href: string; children: ReactNode; look?: 'dark' | 'light'; className?: string }

/** The main link: a round arrow and its label side by side. The arrow flies through when you point at it. */
export function PillLink({ href, children, look = 'dark', className }: Props) {
  const color = look === 'dark' ? 'bg-ink text-paper' : 'bg-paper text-ink'
  return (
    <a href={href} className={cn('pill-link inline-flex whitespace-nowrap font-semibold', className)}>
      <span aria-hidden="true" className={cn('pill-arrow relative grid aspect-square h-11 place-items-center overflow-hidden rounded-full', color)}>
        <ArrowUpRightIcon weight="bold" className="col-start-1 row-start-1 size-4" />
        <ArrowUpRightIcon weight="bold" className="col-start-1 row-start-1 size-4" />
      </span>
      <span className={cn('flex min-h-11 items-center rounded-full px-5', color)}>{children}</span>
    </a>
  )
}
