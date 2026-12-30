import { vaultFile } from '../vault/file'
import type { ReactNode } from 'react'
import { DOCS, EXPLORER, FUND, IS_DEPLOYED, REPO } from '../addresses'
import { Drawn } from '../motion/Drawn'
import { Written } from '../motion/Written'
import { CHALLENGE, DEMO, LAB, LIVE, TOUR, type Next } from '../lib/places'
import { CalmButton } from './CalmButton'
import { Mark } from './Mark'
import { PillLink } from './PillLink'

const LINK = 'inline-flex min-h-10 items-center py-1 underline-offset-4 hover:underline pointer-coarse:min-h-11'
const COLUMNS: { name: string; links: { href: string; label: string; about?: string }[] }[] = [
  { name: 'Product', links: [CHALLENGE, DEMO, LAB, LIVE] },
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

/** Where to go from here, in front of a wall of deposit boxes. `before` stands above it. */
export function SiteFooter({ before, next }: { before?: ReactNode; next: Next }) {
  const here = window.location.hash
  return (
    <footer data-dark className="on-dark relative mx-2 mb-2 overflow-clip rounded-[1.75rem] bg-night sm:mx-3 sm:mb-3">
      <img src={vaultFile('boxes.webp')} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      <div className="footer-shade absolute inset-0" />
      <div className="relative">
        {before}
        <div className={`mx-auto max-w-4xl px-3 pb-3 sm:px-5 sm:pb-8 ${before ? '' : 'pt-24 md:pt-32'}`}>
          <div className="rounded-[1.75rem] bg-page p-5 text-ink sm:p-8">
            <Drawn className="grid place-items-center rounded-[1.1rem] px-4 py-14 text-center sm:py-20">
              <p className="display max-w-[18ch] text-[clamp(1.9rem,4.6vw,3.25rem)] leading-[1.08]"><Written>{next.title}</Written></p>
              <Written as="p" className="mt-4 mb-7 max-w-[38ch] text-lg leading-snug text-pretty">{next.note}</Written>
              <PillLink href={next.href}>{next.label}</PillLink>
            </Drawn>
            <nav aria-label="Four stops, no wallet needed" className="mt-6">
              <ol className="grid gap-x-6 sm:grid-cols-4">
                {TOUR.map(({ href, stop }, i) => (
                  <li key={href}>
                    <a href={href} aria-current={here === href ? 'page' : undefined} className="tour-stop flex min-h-11 items-center gap-2.5 border-t-2 border-ink/20 py-2 font-medium hover:border-ink aria-[current]:border-cobalt aria-[current]:text-cobalt">
                      <span aria-hidden="true">{i + 1}</span> {stop}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
          <div className="mt-2 rounded-[1.75rem] bg-page px-6 py-7 text-ink sm:px-8">
            <div className="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-[1.1fr_1.35fr_1fr_1fr]">
              <div className="max-sm:col-span-2">
                <p className="flex items-center gap-2 text-lg font-semibold"><Mark className="w-8" /> Parivault</p>
                <p className="mt-2 max-w-[26ch] leading-relaxed">Encrypted withdrawals, and the same share for everyone in a round.</p>
                <CalmButton className="mt-2" />
              </div>
              {COLUMNS.map(({ name, links }) => (
                <nav key={name} aria-label={name}>
                  <h2 className="font-sans text-base font-semibold tracking-normal">{name}</h2>
                  <ul className="mt-1">
                    {links.map(({ href, label, about }) => (
                      <li key={href}>
                        <a className={LINK} href={href}>
                          <span>{label}{about && <span className="block text-[0.95rem] leading-snug text-ink/80">{about}</span>}</span>
                        </a>
                      </li>
                    ))}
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
