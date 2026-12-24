import { useEffect } from 'react'
import { useSmoothScroll } from '../motion/scroll'
import { useReducedMotion } from '../lib/watch'
import { SiteFooter } from '../ui/SiteFooter'
import { SiteNav } from '../ui/SiteNav'
import { Attacks } from './Attacks'
import { CardStack } from './CardStack'
import { CouncilLock } from './CouncilLock'
import { LastWords } from './LastWords'
import { LinePosition } from './LinePosition'
import { Opening } from './Opening'
import { Questions } from './Questions'
import { RoundSteps } from './RoundSteps'
import { VaultStory } from './VaultStory'

export default function LandingPage() {
  useSmoothScroll(!useReducedMotion())
  useEffect(() => {
    // Arriving from another page at a link such as #security.
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [])
  return (
    <>
      <SiteNav />
      <main tabIndex={-1} className="graph">
        <Opening />
        <VaultStory />
        <LinePosition />
        <CardStack />
        <RoundSteps />
        <CouncilLock />
        <Attacks />
        <Questions />
      </main>
      <SiteFooter before={<LastWords />} />
    </>
  )
}
