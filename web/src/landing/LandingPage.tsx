import { startTransition, useEffect, useState } from 'react'
import { useSmoothScroll } from '../motion/scroll'
import { AFTER } from '../lib/places'
import { useReducedMotion } from '../lib/watch'
import { SiteFooter } from '../ui/SiteFooter'
import { SiteNav } from '../ui/SiteNav'
import { Attacks } from './Attacks'
import { CardStack } from './CardStack'
import { CouncilLock } from './CouncilLock'
import { LastWords } from './LastWords'
import { LinePosition } from './LinePosition'
import { OneRequest } from './OneRequest'
import { Opening } from './Opening'
import { PublicRound } from './PublicRound'
import { Questions } from './Questions'
import { RoundSteps } from './RoundSteps'
import { VaultStory } from './VaultStory'

const LATER = [VaultStory, LinePosition, PublicRound, OneRequest, CardStack, RoundSteps, CouncilLock, Attacks, Questions]
const NEXT_MS = 40

/**
 * How many of the sections below the first screen are on the page. They are added one after another once that screen is drawn:
 * all at once they would hold a phone up for a second. A link to one of them brings the rest at once.
 */
function useLaterSections(): number {
  const [count, setCount] = useState(() => (window.location.hash.length > 1 ? LATER.length : 0))
  useEffect(() => {
    if (count >= LATER.length) return
    const timer = window.setTimeout(() => startTransition(() => setCount(count + 1)), NEXT_MS)
    return () => window.clearTimeout(timer)
  }, [count])
  useEffect(() => {
    const all = () => setCount(LATER.length)
    window.addEventListener('hashchange', all)
    return () => window.removeEventListener('hashchange', all)
  }, [])
  return count
}

export default function LandingPage() {
  const count = useLaterSections()
  const complete = count === LATER.length
  useSmoothScroll(!useReducedMotion())
  useEffect(() => {
    // Arriving from another page at a link such as #security, or following one before its section was there.
    if (!complete) return
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [complete])
  return (
    <>
      <SiteNav />
      <main tabIndex={-1}>
        <Opening />
        {LATER.slice(0, count).map((Section, i) => (
          <Section key={i} />
        ))}
      </main>
      {complete && <SiteFooter before={<LastWords />} next={AFTER.home} />}
    </>
  )
}
