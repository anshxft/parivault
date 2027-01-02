import { useState } from 'react'
import { REPO } from '../addresses'
import { cn } from '../lib/utils'
import { Written } from '../motion/Written'
import { STEPS, type Line } from './request'

const SOURCE = `${REPO}/blob/main/contracts/src/Parivault.sol`
const VIEWS = [
  { key: 'you', name: 'What you know', look: 'bg-white' },
  { key: 'contract', name: 'What the contract works with', look: 'bg-bronze text-paper on-dark' },
  { key: 'others', name: 'What everyone else sees', look: 'bg-ink text-paper on-dark' },
] as const
const WHY = [
  { claim: 'Equal shares alone are fair, and public.', then: 'Everybody can watch who asks for how much, and that can start a run.' },
  { claim: 'Encryption alone is private, and still a race.', then: 'If the first in line is paid in full, hiding amounts does not help the last.' },
  { claim: 'Encrypted calculation gives both.', then: 'The contract finds one share for the round without opening a single request.' },
  { claim: 'None of it creates cash.', then: 'If half is there, half is paid, less the exit cost. The rest stays in your position.' },
]

/** One withdrawal from the wallet to the payout, seen by three parties at once. */
export function OneRequest() {
  const [at, setAt] = useState(1)
  const step = STEPS[at]!
  return (
    <section aria-labelledby="request" className="px-3 pt-24 sm:px-8 md:pt-32">
      <div className="mx-auto max-w-[84rem]">
        <h2 id="request" className="title max-w-[17ch] px-2 sm:px-0"><Written>One request, and three views of it</Written></h2>
        <Written as="p" className="mt-5 max-w-[60ch] px-2 text-lg leading-relaxed sm:px-0">
          Zama’s fully homomorphic encryption (FHE) lets a contract calculate with numbers it cannot read. Follow a withdrawal
          from your browser to your payout.
        </Written>
        <div role="group" aria-label="Steps of a request" className="mt-10 grid grid-cols-2 gap-x-3 sm:gap-x-5 lg:grid-cols-4">
          {STEPS.map(({ value, label }, i) => (
            <button key={value} type="button" aria-pressed={i === at} onClick={() => setAt(i)}
              className={cn('flex min-h-14 cursor-pointer items-center gap-3 border-t-4 px-2 text-left text-lg leading-tight font-semibold transition-colors duration-200 sm:px-0', i <= at ? 'border-bronze' : 'border-ink/20 hover:border-ink/50', i === at && 'text-bronze-deep')}>
              <span aria-hidden="true">{i + 1}</span> {label}
            </button>
          ))}
        </div>
        <div aria-live="polite" className="mt-5 grid overflow-hidden rounded-[1.75rem] lg:grid-cols-3">
          {VIEWS.map(({ key, name, look }) => (
            <div key={key} className={cn('p-6 sm:p-8 lg:min-h-72', look)}>
              <h3 className="font-medium">{name}</h3>
              <ul key={step.value} className="mt-4 space-y-3">
                {step[key].map((line, i) => <Item key={line.text} line={line} order={i} />)}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-4 min-h-14 max-w-[70ch] px-2 text-ink/85 sm:min-h-7 sm:px-0">
          An example with twenty equal requests and cash for half of them.{' '}
          {step.call && <>This step is <a href={SOURCE} className="font-mono text-[0.95rem] underline underline-offset-4">{step.call}()</a> in the contract.</>}
        </p>
        <dl className="mt-12 grid gap-x-16 gap-y-7 px-2 sm:px-0 md:grid-cols-2">
          {WHY.map(({ claim, then }) => (
            <div key={claim}>
              <Written as="dt" className="text-xl font-semibold tracking-tight">{claim}</Written>
              <Written as="dd" className="mt-1.5 max-w-[52ch] text-lg leading-relaxed">{then}</Written>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

function Item({ line: { text, sealed }, order }: { line: Line; order: number }) {
  return (
    <li className="settle-in text-lg leading-snug" style={{ '--i': order } as React.CSSProperties}>
      {text}
      {sealed && (
        <span className="mt-1.5 flex items-center gap-3">
          <span aria-hidden="true" className="h-4 w-28 rounded-[2px] bg-current" />
          <span className="text-[0.95rem]">encrypted</span>
        </span>
      )}
    </li>
  )
}
