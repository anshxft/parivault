import { IS_DEPLOYED, REPO } from '../addresses'
import { cn } from '../lib/utils'
import { Rolling } from '../motion/Rolling'
import { Written } from '../motion/Written'
import { Tile, type Shape } from '../mosaic/Tile'
import { FINDINGS, FORK_TESTS, LIVE_VERSION } from './findings'

const CHECKS: { count: string; what: string; color: string; shape: Shape }[] = [
  { count: String(__EVIDENCE__.contractTests), what: 'contract tests, with both attacks among them', color: 'bg-dusk', shape: 'rings' },
  { count: String(FORK_TESTS), what: 'more tests against a copy of the live chain', color: 'bg-cobalt text-paper', shape: 'dome' },
  { count: '0', what: 'outside audits so far. This is testnet software', color: 'bg-white', shape: 'wedge' },
]

export function Attacks() {
  return (
    <section id="security" aria-labelledby="security-title" className="scroll-mt-20 px-3 py-24 sm:px-8 md:py-32">
      <div className="mx-auto grid max-w-[90rem] gap-x-12 gap-y-12 lg:grid-cols-[1fr_2fr]">
        <div className="px-2 sm:px-0 lg:sticky lg:top-28 lg:self-start">
          <h2 id="security-title" className="title max-w-[12ch]">
            <Written>We attacked our own fund. It leaked twice.</Written>
          </h2>
          <p className="mt-5 max-w-[34ch] text-lg leading-relaxed">
            Both leaks came out in our own tests, to the cent. Both are closed in {LIVE_VERSION} of the contract, the one that is live now.
          </p>
          {IS_DEPLOYED && (
            <a href="#proof" className="mt-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              Check the live fund yourself
            </a>
          )}
        </div>
        <div className="grid gap-3 sm:gap-5 md:grid-cols-6">
          {FINDINGS.map(({ stolen, color, title, how, impact, fix, test }) => (
            <article key={title} className={cn('flex flex-col rounded-[1.75rem] p-6 sm:p-8 md:col-span-3', color)}>
              <p className="display text-[clamp(3rem,5.6vw,5.25rem)] leading-none">
                <Rolling>{stolen}</Rolling> <span className="font-mono text-lg tracking-normal">USDC</span>
              </p>
              <h3 className="mt-8 text-2xl font-semibold tracking-tight">{title}</h3>
              <p className="mt-3 leading-relaxed">{how}</p>
              <p className="mt-3 mb-6 leading-relaxed font-semibold">{impact}</p>
              <div className="on-dark mt-auto rounded-2xl bg-ink p-5 text-paper">
                <p className="leading-relaxed">{fix}</p>
                <p className="mt-3 text-paper/85">
                  This test tries it again on every change:{' '}
                  <a href={`${REPO}/blob/main/contracts/test/Leaks.t.sol`} className="font-mono text-[0.85rem] break-all text-sky underline underline-offset-4">{test}</a>
                </p>
              </div>
            </article>
          ))}
          {CHECKS.map(({ count, what, color, shape }) => (
            <div key={what} className={cn('relative flex min-h-60 flex-col justify-between overflow-hidden rounded-[1.75rem] p-6 md:col-span-2', color)}>
              <p className="max-w-[20ch] text-lg leading-snug font-medium">{what}</p>
              <p className="display text-8xl leading-none"><Rolling>{count}</Rolling></p>
              <div aria-hidden="true" className="absolute right-0 bottom-0 [--tile:6.5rem]">
                <Tile shape={shape} back="transparent" front={color.includes('text-paper') ? 'var(--color-sky)' : 'var(--color-ink)'} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
