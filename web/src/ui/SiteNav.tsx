import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { CHALLENGE, DEMO, HOW, LAB, LIVE, PRIVACY, PROOF } from '../lib/places'
import { cn } from '../lib/utils'
import { CalmButton } from './CalmButton'
import { PillLink } from './PillLink'
import { Mark } from './Mark'

const LINKS = [HOW, CHALLENGE, DEMO, LAB, PRIVACY, PROOF]
const COMPACT_AFTER = 80
const BAR_MIDDLE = 44
const READ_MS = 100

/**
 * A floating bar on every page. It draws in to a short pill once you scroll, and turns dark over dark sections.
 * `action` replaces the link to the live fund, for example with the wallet.
 */
export function SiteNav({ action }: { action?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const { compact, dark } = useBar()
  const close = useCallback(() => setOpen(false), [])
  useLockedPage(open, close)
  const current = window.location.hash
  const onDark = dark || open

  return (
    <header className={cn('pointer-events-none fixed inset-x-0 top-0 z-30 px-3 pt-3 sm:px-5 sm:pt-4', onDark && 'on-dark')}>
      <button
        type="button"
        onClick={skipToPage}
        inert={open}
        className="pointer-events-auto absolute top-20 left-5 min-h-11 -translate-y-40 rounded-full bg-ink px-5 font-semibold text-paper focus-visible:translate-y-0"
      >
        Skip to the page
      </button>
      <div id="site-menu" data-lenis-prevent inert={!open} data-open={open} className="site-menu on-dark fixed inset-0 overflow-y-auto overscroll-contain bg-night px-6 pt-20 pb-10 text-paper md:hidden">
        <ul>
          {[...LINKS, LIVE].map(({ href, label, about }) => (
            <li key={href} className="border-b border-paper/15">
              <a href={href} aria-current={current === href ? 'page' : undefined} onClick={() => setOpen(false)} className="flex min-h-18 items-center py-3">
                <span>
                  <span className="display block text-3xl">{label}</span>
                  <span className="block text-paper/80">{about}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        <CalmButton className="mt-5" />
      </div>
      <nav
        aria-label="Main"
        className={cn(
          'site-bar pointer-events-auto relative mx-auto flex h-14 items-center justify-between gap-2 rounded-full border pr-1.5 pl-4 sm:pl-5',
          compact ? 'max-w-[54rem]' : 'max-w-[90rem]',
          onDark ? 'border-paper/25 bg-night/75 text-paper pointer-coarse:bg-night' : 'border-ink/20 bg-page/80 text-ink pointer-coarse:bg-page',
        )}
      >
        <a href="#" onClick={close} className="flex min-h-11 items-center gap-2 text-lg font-semibold tracking-tight">
          <span className="max-[390px]:sr-only">Parivault</span>
          <Mark tone={onDark ? 'light' : 'dark'} className="order-first w-8" />
        </a>
        <ul className="hidden items-center gap-4 text-[0.98rem] font-medium whitespace-nowrap md:flex lg:gap-7">
          {LINKS.map(({ href, label, about }) => (
            <li key={href} className="relative">
              <a href={href} aria-describedby={`about-${label}`} aria-current={current === href ? 'page' : undefined} className="nav-link flex min-h-11 items-center">
                {label}
              </a>
              <span id={`about-${label}`} aria-hidden="true" className="nav-about absolute top-full left-1/2 mt-3 rounded-full bg-ink px-4 py-1.5 text-[0.95rem] text-paper">
                {about}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1">
          {action ?? (
            <PillLink href="#fund" look={onDark ? 'light' : 'dark'} className="text-[0.95rem] max-lg:pr-5 max-lg:[&_.pill-arrow]:hidden">
              Open the fund
            </PillLink>
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen(!open)}
            className="menu-button grid size-11 shrink-0 cursor-pointer place-items-center md:hidden"
          >
            <span className="col-start-1 row-start-1 h-0.5 w-5 rounded-full bg-current" />
            <span className="col-start-1 row-start-1 h-0.5 w-5 rounded-full bg-current" />
          </button>
        </div>
      </nav>
    </header>
  )
}

/** To the first heading. On some pages it stands above `main`, together with things to use. */
function skipToPage() {
  const start = document.querySelector('h1') ?? document.querySelector('main')
  if (!start) return
  start.tabIndex = -1
  start.focus()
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
    // Measuring on every step of a scroll would hold the scroll up. Ten times a second is as quick as the bar can turn.
    let wait = 0
    const soon = () => {
      wait ||= window.setTimeout(() => {
        wait = 0
        read()
      }, READ_MS)
    }
    read()
    window.addEventListener('scroll', soon, { passive: true })
    window.addEventListener('resize', read)
    return () => {
      window.clearTimeout(wait)
      window.removeEventListener('scroll', soon)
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
    const menu = document.getElementById('site-menu')!
    const toggle = document.querySelector<HTMLButtonElement>('button[aria-controls="site-menu"]')!
    const first = menu.querySelector('a')!
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close()
        toggle.focus()
      }
      if (event.key !== 'Tab') return
      if (!event.shiftKey && document.activeElement === toggle) {
        event.preventDefault()
        first.focus()
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        toggle.focus()
      }
    }
    // Tab stays in the menu by itself. A screen reader that is swiped along does not.
    const header = toggle.closest('header')!
    const behind = [...header.parentElement!.children].filter((part) => part !== header && !part.hasAttribute('inert'))
    behind.forEach((part) => part.setAttribute('inert', ''))
    first.focus({ preventScroll: true })
    const previous = document.documentElement.style.overflow
    window.addEventListener('hashchange', close)
    document.documentElement.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    wide.addEventListener('change', close)
    return () => {
      behind.forEach((part) => part.removeAttribute('inert'))
      document.documentElement.style.overflow = previous
      window.removeEventListener('hashchange', close)
      window.removeEventListener('keydown', onKey)
      wide.removeEventListener('change', close)
    }
  }, [open, close])
}
