import { lazy, Suspense } from 'react'
import { latest } from './lib/latest'
import { FundTop, GoToConnect } from './ui/FundTop'
import { SiteNav } from './ui/SiteNav'

const loading = latest(() => import('./Live'))() // at once, not when React first draws it
const Live = lazy(() => loading)

/** The live fund. The wallet and encryption code is heavy, so the top of the page does not wait for it. */
export default function FundPage() {
  return (
    <Suspense fallback={<Opening />}>
      <Live />
    </Suspense>
  )
}

function Opening() {
  return (
    <div className="min-h-dvh">
      <SiteNav action={<GoToConnect />} />
      <FundTop>Reading the fund…</FundTop>
      <main tabIndex={-1} className="min-h-[150vh]" />
    </div>
  )
}
