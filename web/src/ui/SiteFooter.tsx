import { vaultFile } from '../vault/file'
import type { ReactNode } from 'react'
import { DOCS, EXPLORER, FUND, IS_DEPLOYED, REPO } from '../addresses'
import { Drawn } from '../motion/Drawn'
import { Mark } from './Mark'
import { PillLink } from './PillLink'

const LINK = 'inline-flex min-h-10 items-center underline-offset-4 hover:underline pointer-coarse:min-h-11'
const COLUMNS = [
  {
    name: 'Product',
    links: [
      { href: '#fund', label: 'Live fund' },
      { href: '#challenge', label: 'Bank run challenge' },
      { href: '#demo', label: 'Demo' },
      { href: '#lab', label: 'Bank run lab' },
    ],
  },
  {
    name: 'Technology',
    links: [
      { href: '#how', label: 'How it works' },
      { href: '#privacy', label: 'Who sees what' },
      { href: '#proof', label: 'Check it yourself' },
      { href: '#security', label: 'What we broke and fixed' },
      { href: '#questions', label: 'Questions' },
    ],
  },
  {
    name: 'Resources',
    links: [
      { href: DOCS, label: 'Documents' },
      { href: REPO, label: 'GitHub' },
      { href: 'https://docs.zama.org/protocol', label: "Zama's encryption" },
      ...(IS_DEPLOYED ? [{ href: `${EXPLORER}/address/${FUND}`, label: 'Fund on BscScan' }] : []),
      { href: '/licences.txt', label: 'Licences' },
    ],
  },
]

/** The way in, in front of a wall of deposit boxes. `before` stands above it. The demo page leads on to the fund. */
export function SiteFooter({ before, onDemo = false }: { before?: ReactNode; onDemo?: boolean }) {
  return (
    <footer data-dark className="on-dark relative mx-2 mb-2 overflow-clip rounded-[1.75rem] bg-night sm:mx-3 sm:mb-3">
      <img src={vaultFile('boxes.webp')} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      <div className="footer-shade absolute inset-0" />
      <div className="relative">
        {before}
        <div className={`mx-auto max-w-4xl px-3 pb-3 sm:px-5 sm:pb-8 ${before ? '' : 'pt-24 md:pt-32'}`}>
          <div className="rounded-[1.75rem] bg-page p-5 text-ink sm:p-8">
            <Drawn className="grid place-items-center rounded-[1.1rem] px-4 py-14 text-center sm:py-20">
              <p className="display text-[clamp(2rem,5vw,3.5rem)] leading-[1.08]">
                {onDemo ? 'Now join a real round' : 'See a run for yourself'}
              </p>
              <p className="mt-4 mb-7 max-w-[34ch] text-lg leading-snug">
                {onDemo ? 'It runs on BNB testnet, with play money.' : 'No wallet and no sign-up. It takes a minute.'}
              </p>
              {onDemo ? <PillLink href="#fund">Open the fund</PillLink> : <PillLink href="#demo">Try a run</PillLink>}
            </Drawn>
          </div>
          <div className="mt-2 rounded-[1.75rem] bg-page px-6 py-7 text-ink sm:px-8">
            <div className="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-[1.35fr_1fr_1fr_1fr]">
              <div className="max-sm:col-span-2">
                <p className="flex items-center gap-2 text-lg font-semibold"><Mark className="w-6" /> Parivault</p>
                <p className="mt-2 max-w-[26ch] leading-relaxed">Encrypted withdrawals, and the same share for everyone in a round.</p>
              </div>
              {COLUMNS.map(({ name, links }) => (
                <nav key={name} aria-label={name}>
                  <h2 className="font-sans text-base font-semibold tracking-normal">{name}</h2>
                  <ul className="mt-1">
                    {links.map(({ href, label }) => <li key={href}><a className={LINK} href={href}>{label}</a></li>)}
                  </ul>
                </nav>
              ))}
            </div>
            <p className="mt-7 max-w-[68ch] border-t border-ink/15 pt-4 leading-relaxed text-ink/80">
              Unaudited testnet software. The money is play money, and the slow assets are time locks standing in for real ones.
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
