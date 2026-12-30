import { lazy, Suspense, useEffect, useRef, useSyncExternalStore } from 'react'
import { preload } from 'react-dom'
import { latest } from './lib/latest'
import { TOUCH } from './lib/watch'
import { Mark } from './ui/Mark'
import { PageGuard } from './ui/PageGuard'
import { vaultFile } from './vault/file'
import { HEADER_PICTURE } from './vault/headerPicture'

// Separate downloads: the landing page and the demo open without the wallet and encryption code.
const PAGES = {
  '': { title: 'Parivault, private withdrawals and fair settlement', Page: lazy(latest(() => import('./landing/LandingPage'))) },
  '#demo': { title: 'Parivault, try a run without a wallet', Page: lazy(latest(() => import('./demo/DemoPage'))) },
  '#challenge': { title: 'Parivault, the bank run challenge', Page: lazy(latest(() => import('./challenge/ChallengePage'))) },
  '#lab': { title: 'Parivault, the bank run lab', Page: lazy(latest(() => import('./lab/LabPage'))) },
  '#privacy': { title: 'Parivault, who can see what', Page: lazy(latest(() => import('./privacy/PrivacyPage'))) },
  '#proof': { title: 'Parivault, check the fund yourself', Page: lazy(latest(() => import('./proof/ProofPage'))) },
  '#fund': { title: 'Parivault, the live fund', Page: lazy(latest(() => import('./FundPage'))) },
}
type Hash = keyof typeof PAGES

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}
/** The first page is there at once. Only the change from one page to the next is softened. */
let moved = false
window.addEventListener('hashchange', () => { moved = true })
const currentPage = (): Hash => (window.location.hash in PAGES ? (window.location.hash as Hash) : '')

// Asked for together with the page's code. The browser would otherwise find it only after that code has run.
if (['#demo', '#challenge', '#proof', '#fund'].includes(currentPage())) preload(HEADER_PICTURE, { as: 'image', fetchPriority: 'high' })

// A phone gets the picture of the glass bird. A computer plays the film, and asks for its first picture by itself.
if (currentPage() === '' && window.location.hash === '' && TOUCH) preload(vaultFile('hero-still.webp'), { as: 'image', fetchPriority: 'high' })

export function Root() {
  const hash = useSyncExternalStore(subscribe, currentPage)
  const { title, Page } = PAGES[hash]
  const top = useRef<HTMLDivElement>(null)
  const shown = useRef(hash)
  useEffect(() => {
    if (shown.current === hash) return
    shown.current = hash
    // The link that was pressed is gone, and the focus with it. Start at the top of the new page, for Tab and for screen readers.
    // It has a name only while it has the focus: a named box around the whole page would hide the landmarks inside it.
    const box = top.current
    if (!box) return
    const forget = () => ['role', 'aria-label'].forEach((name) => box.removeAttribute(name))
    if (document.activeElement === box) box.blur() // two changes in a row: the second name has to be read out too
    box.setAttribute('role', 'group')
    box.setAttribute('aria-label', PAGES[hash].title)
    box.addEventListener('blur', forget, { once: true })
    box.focus({ preventScroll: true })
    return () => box.removeEventListener('blur', forget)
  }, [hash])
  useEffect(() => {
    const goesToSection = window.location.hash !== '' && !(window.location.hash in PAGES)
    if (!goesToSection) window.scrollTo(0, 0)
    document.title = title
  }, [title])
  return (
    <div ref={top} tabIndex={-1} className="outline-none">
      <PageGuard key={hash}>
        <Suspense fallback={<Opening home={hash === ''} />}>
          <div className={moved ? 'page-in' : undefined}><Page /></div>
        </Suspense>
      </PageGuard>
    </div>
  )
}

const BLOCK = 'rounded-lg bg-ink/8'

/** The shape of the page that is on its way: words on the paper of the home page, or on the panel that tops every other page. */
function Opening({ home }: { home: boolean }) {
  return (
    <div className="min-h-dvh">
      <p role="status" className="sr-only">Opening Parivault</p>
      <div aria-hidden="true">
        <div className="fixed inset-x-3 top-3 flex h-14 items-center gap-2 rounded-full border border-ink/20 bg-page/80 px-5 text-lg font-semibold tracking-tight sm:inset-x-5 sm:top-4">
          <Mark className="w-8" /> Parivault
        </div>
        <div className={home ? 'mx-auto max-w-[90rem] px-5 pt-32 sm:px-8' : 'mx-2 mt-2 min-h-[70svh] rounded-[1.75rem] bg-sky px-5 pt-28 sm:mx-3 sm:mt-3 sm:px-8'}>
          <div className="mx-auto max-w-7xl space-y-4">
            <div className={`h-12 w-4/5 max-w-lg ${BLOCK}`} />
            <div className={`h-12 w-3/5 max-w-md ${BLOCK}`} />
            <div className={`mt-8 h-5 w-full max-w-md ${BLOCK}`} />
            <div className={`h-5 w-5/6 max-w-sm ${BLOCK}`} />
          </div>
        </div>
      </div>
    </div>
  )
}
