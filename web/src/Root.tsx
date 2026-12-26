import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react'
import { preload } from 'react-dom'
import { latest } from './lib/latest'
import { Mark } from './ui/Mark'
import { HEADER_PICTURE } from './vault/headerPicture'

// Separate downloads: the landing page and the demo open without the wallet and encryption code.
const PAGES = {
  '': { title: 'Parivault', Page: lazy(latest(() => import('./landing/LandingPage'))) },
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
const currentPage = (): Hash => (window.location.hash in PAGES ? (window.location.hash as Hash) : '')

// Asked for together with the page's code. The browser would otherwise find it only after that code has run.
if (['#demo', '#challenge', '#proof', '#fund'].includes(currentPage())) preload(HEADER_PICTURE, { as: 'image', fetchPriority: 'high' })

export function Root() {
  const hash = useSyncExternalStore(subscribe, currentPage)
  const { title, Page } = PAGES[hash]
  useEffect(() => {
    const goesToSection = window.location.hash !== '' && !(window.location.hash in PAGES)
    if (!goesToSection) window.scrollTo(0, 0)
    document.title = title
  }, [title])
  return (
    <Suspense fallback={<Opening />}>
      <Page />
    </Suspense>
  )
}

function Opening() {
  return (
    <div className="on-dark daylight flex min-h-dvh items-center justify-center gap-3 bg-night text-paper">
      <Mark className="w-9" />
      <p role="status" className="text-lg font-semibold">
        Opening Parivault…
      </p>
    </div>
  )
}
