import type { ReactNode } from 'react'
import { DOCS, IS_DEPLOYED } from '../addresses'
import { PillLink } from './PillLink'

const LINK = 'inline-flex min-h-10 items-center underline-offset-4 hover:underline'
const DOT = 'absolute size-[7px] bg-ink'

/** The way in, in front of a wall of deposit boxes. `before` stands above it. The demo page leads on to the fund. */
export function SiteFooter({ before, onDemo = false }: { before?: ReactNode; onDemo?: boolean }) {
  return (
    <footer data-dark className="on-dark relative mx-2 mb-2 overflow-clip rounded-[1.75rem] bg-night sm:mx-3 sm:mb-3">
      <img src="/vault/boxes.webp" alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      <div className="footer-shade absolute inset-0" />
      <div className="relative">
        {before}
        <div className={`mx-auto max-w-3xl px-3 pb-3 sm:px-5 sm:pb-8 ${before ? '' : 'pt-40'}`}>
          <div className="rounded-[1.75rem] bg-page p-5 text-ink sm:p-8">
            <div className="relative grid place-items-center border border-ink/15 px-4 py-20 text-center sm:py-28">
              <i className={`${DOT} -top-1 -left-1`} />
              <i className={`${DOT} -top-1 -right-1`} />
              <i className={`${DOT} -bottom-1 -left-1`} />
              <i className={`${DOT} -right-1 -bottom-1`} />
              <p className="display text-[clamp(2rem,5vw,3.5rem)] leading-[1.02]">
                {onDemo ? 'Now join a real round' : 'See a run for yourself'}
              </p>
              <p className="mt-4 mb-7 max-w-[34ch] text-lg leading-snug">
                {onDemo ? 'It runs on BNB testnet, with play money.' : 'No wallet and no sign-up. It takes a minute.'}
              </p>
              {onDemo ? <PillLink href="#fund">Open the fund</PillLink> : <PillLink href="#demo">Try a run</PillLink>}
            </div>
          </div>
          <div className="mt-2 rounded-[1.75rem] bg-page px-6 text-ink py-5 sm:px-8">
            <ul className="flex flex-wrap gap-x-6 font-medium">
              <li><a className={LINK} href="#fund">Live fund</a></li>
              <li><a className={LINK} href="#demo">Demo</a></li>
              <li><a className={LINK} href="#challenge">Bank run challenge</a></li>
              <li><a className={LINK} href="#lab">Bank run lab</a></li>
              <li><a className={LINK} href="#privacy">Who sees what</a></li>
              <li><a className={LINK} href="#how">How it works</a></li>
              <li><a className={LINK} href="#questions">Questions</a></li>
              <li><a className={LINK} href="#security">What we broke and fixed</a></li>
              {IS_DEPLOYED && <li><a className={LINK} href="#proof">Check it yourself</a></li>}
              <li><a className={LINK} href={DOCS}>Documents</a></li>
              <li><a className={LINK} href="https://docs.zama.org/protocol">Zama's encryption</a></li>
              <li><a className={LINK} href="/licences.txt">Licences</a></li>
            </ul>
            <p className="mt-3 max-w-[68ch] leading-relaxed text-ink/80">
              Unaudited testnet software. The money is play money, and the slow assets are time locks standing in for real ones.
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
