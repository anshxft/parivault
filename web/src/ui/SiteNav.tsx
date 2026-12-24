import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '../lib/utils'
import { PillLink } from './PillLink'
import { Mark } from './Mark'

const LINKS = [
  { href: '#how', label: 'How it works' },
  { href: '#security', label: 'Security' },
  { href: '#questions', label: 'Questions' },
  { href: '#demo', label: 'Demo' },
  { href: '#proof', label: 'Proof' },
]
const COMPACT_AFTER = 80
const BAR_MIDDLE = 44

/**
 * A floating bar on every page. It draws in to a short pill once you scroll, and turns dark over dark sections.
 * `action` replaces the link to the live fund, for example with the wallet.
 */
export function SiteNav({ action }: { action?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const { compact, dark } = useBar()
  useLockedPage(open, () => setOpen(false))
  const onDark = dark || open

  return (
    <header className={cn('pointer-events-none fixed inset-x-0 top-0 z-30 px-3 pt-3 sm:px-5 sm:pt-4', onDark && 'on-dark')}>
      <button
        type="button"
        onClick={() => document.querySelector('main')?.focus()}
        className="pointer-events-auto absolute top-20 left-5 min-h-11 -translate-y-40 rounded-full bg-ink px-5 font-semibold text-paper focus-visible:translate-y-0"
      >
        Skip to the page
      </button>
      <div id="site-menu" inert={!open} data-open={open} className="site-menu on-dark fixed inset-0 bg-night px-6 pt-32 text-paper md:hidden">
        <ul>
          {LINKS.map(({ href, label }) => (
            <li key={href} className="border-b border-paper/15">
              <a href={href} onClick={() => setOpen(false)} className="display flex min-h-18 items-center text-4xl">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <nav
        aria-label="Main"
        className={cn(
          'site-bar pointer-events-auto relative mx-auto flex h-14 items-center justify-between gap-3 rounded-full border pr-1.5 pl-4 sm:pl-5',
          compact ? 'max-w-3xl' : 'max-w-[90rem]',
          onDark ? 'border-paper/25 bg-night/75 text-paper' : 'border-ink/20 bg-page/80 text-ink',
        )}
      >
        <a href="#" className="flex min-h-11 items-center gap-2 text-lg font-semibold tracking-tight">
          <Mark className="w-6" /> Parivault
        </a>
        <ul className="hidden items-center gap-4 text-[0.95rem] font-medium whitespace-nowrap md:flex lg:gap-6">
          {LINKS.map(({ href, label }) => (
            <li key={href}>
              <a href={href} className="nav-link flex min-h-11 items-center">
                {label}
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1">
          {action ?? (
            <PillLink href="#fund" look={onDark ? 'light' : 'dark'} className="text-[0.95rem] max-sm:[&_.pill-arrow]:hidden">
              Open the fund
            </PillLink>
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen(!open)}
            className="menu-button grid size-11 cursor-pointer place-items-center md:hidden"
          >
            <span className="col-start-1 row-start-1 h-0.5 w-5 rounded-full bg-current" />
            <span className="col-start-1 row-start-1 h-0.5 w-5 rounded-full bg-current" />
          </button>
        </div>
      </nav>
    </header>
  )
}

function useBar() {
  const [bar, setBar] = useState({ compact: false, dark: false })
  useEffect(() => {
    const read = () => {
      const compact = window.scrollY > COMPACT_AFTER
      const dark = [...document.querySelectorAll('[data-dark]')].some((section) => {
        const { top, bottom } = section.getBoundingClientRect()
        return top <= BAR_MIDDLE && bottom >= BAR_MIDDLE
      })
      setBar((old) => (old.compact === compact && old.dark === dark ? old : { compact, dark }))
    }
    read()
    window.addEventListener('scroll', read, { passive: true })
    window.addEventListener('resize', read)
    return () => {
      window.removeEventListener('scroll', read)
      window.removeEventListener('resize', read)
    }
  }, [])
  return bar
}

/** While the menu covers the page, the page behind it stays put and Escape closes the menu. */
function useLockedPage(open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return
    const wide = window.matchMedia('(min-width: 768px)')
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close()
    document.documentElement.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    wide.addEventListener('change', close)
    return () => {
      document.documentElement.style.overflow = ''
      window.removeEventListener('keydown', onKey)
      wide.removeEventListener('change', close)
    }
  })
}
