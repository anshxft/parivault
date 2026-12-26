import type { ReactNode } from 'react'
import { ArrowUpRightIcon } from '@phosphor-icons/react/dist/csr/ArrowUpRight'
import { cn } from '../lib/utils'

type Props = { href: string; children: ReactNode; look?: 'dark' | 'light'; className?: string }

/** The main link: a pill with its arrow in a ring at the end. The arrow flies through when you point at it. */
export function PillLink({ href, children, look = 'dark', className }: Props) {
  const color = look === 'dark' ? 'bg-cobalt text-paper' : 'bg-paper text-ink'
  return (
    <a href={href} className={cn('pill-link inline-flex min-h-11 items-center gap-3 rounded-full py-1.5 pr-2 pl-5 whitespace-nowrap font-semibold', color, className)}>
      {children}
      <span aria-hidden="true" className="pill-arrow relative grid size-7 place-items-center overflow-hidden rounded-full border border-current/45">
        <ArrowUpRightIcon weight="bold" className="col-start-1 row-start-1 size-3.5" />
        <ArrowUpRightIcon weight="bold" className="col-start-1 row-start-1 size-3.5" />
      </span>
    </a>
  )
}
