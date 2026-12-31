import { lazy, Suspense, useState } from 'react'
import { latest } from '../lib/latest'
import { AFTER } from '../lib/places'
import { useSettled } from '../lib/watch'
import { SiteFooter } from '../ui/SiteFooter'
import { SiteNav } from '../ui/SiteNav'
import { VaultHeader } from '../ui/VaultHeader'
import { Waiting } from '../ui/Waiting'

import { Happened } from './Happened'

const Checks = lazy(latest(() => import('./Checks')))

/** Everything a stranger can check about the live fund, without a wallet. */
export default function ProofPage() {
  const [crowd, setCrowd] = useState(0)
  const settled = useSettled() // the wallet and encryption code is heavy, and would hold up the words above it
  return (
    <div className="min-h-dvh">
      <SiteNav />
      <VaultHeader label="Check the fund" bolts={crowd} locked>
        <h1 className="max-w-[11ch] text-[clamp(2.4rem,6vw,5rem)] leading-[0.98]">Check the fund yourself</h1>
        <p className="mt-5 max-w-[38ch] text-lg leading-relaxed text-paper/90">
          Check live responses from BNB testnet, Zama, Sourcify and the hosted keeper without a wallet. Compare them with the saved evidence below.
        </p>
      </VaultHeader>
      <main tabIndex={-1} className="mx-auto max-w-7xl px-5 py-16 sm:px-8 md:py-24">
        <Happened />
        <Suspense fallback={<Asking />}>
          {settled ? <Checks onCrowd={setCrowd} /> : <Asking />}
        </Suspense>
      </main>
      <SiteFooter next={AFTER.proof} />
    </div>
  )
}

function Asking() {
  return <div className="min-h-[150vh]"><Waiting>Asking the chain…</Waiting></div>
}
