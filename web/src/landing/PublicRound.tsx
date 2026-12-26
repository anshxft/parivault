import { FUND } from '../addresses'
import { money, share } from '../lib/money'
import { Written } from '../motion/Written'
import { sharesOf } from '../proof/run'
import { PillLink } from '../ui/PillLink'

const RUN = __EVIDENCE__.run

/** The shortage that was played on BNB testnet, from the published evidence. Nothing is shown for another fund or a run that is not complete. */
export function PublicRound() {
  if (!RUN || RUN.fund.toLowerCase() !== FUND.toLowerCase()) return null
  const { shortage, refused, transactions } = RUN
  const wallets = sharesOf(shortage)
  const day = new Date(shortage.closedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  return (
    <section id="run" aria-labelledby="run-title" className="scroll-mt-20 px-5 pt-24 sm:px-8 md:pt-32">
      <div className="mx-auto grid max-w-[84rem] gap-x-20 gap-y-12 lg:grid-cols-[1fr_1.25fr]">
        <div>
          <h2 id="run-title" className="title max-w-[14ch]"><Written>It has already paid a shortage</Written></h2>
          <p className="mt-5 max-w-[48ch] text-lg leading-relaxed">
            On {day}, three test wallets of one person asked for everything back while half of the cash was locked. This is what
            the contract did on BNB testnet.
          </p>
          <p className="mt-4 max-w-[48ch] text-lg leading-relaxed">
            On the chain the payouts are encrypted. We opened our own to show them here.
            {refused && ' When one wallet tried to read what another was paid, it was refused.'}
          </p>
          <PillLink href="#proof" className="mt-7">Check all {String(transactions)} transactions</PillLink>
        </div>
        <div>
          <ul className="space-y-6">
            {wallets.map(({ who, wallet, held, paid }) =>
              held === undefined || paid === undefined ? null : (
                <li key={who}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6">
                    <span className="text-xl font-semibold">{wallet}</span>
                    <span>paid <strong>{money(paid)}</strong> of {money(held)} USDC</span>
                  </div>
                  <div aria-hidden="true" className="mt-2 flex h-5 gap-0.5 overflow-hidden rounded-xs">
                    <span className="bg-cobalt" style={{ width: `${Number((paid * 10_000n) / held) / 100}%` }} />
                    <span className="flex-1 bg-sky" />
                  </div>
                  <p className="mt-1.5 font-semibold text-cobalt">{share(paid, held)}</p>
                </li>
              ),
            )}
          </ul>
          {shortage.totals && (
            <dl className="mt-8 grid grid-cols-2 gap-x-8 border-t-2 border-ink pt-5">
              <div><dt className="text-ink/85">Requested in the round</dt><dd className="display text-3xl sm:text-4xl">{money(BigInt(shortage.totals.requested))}</dd></div>
              <div><dt className="text-ink/85">Net allocation</dt><dd className="display text-3xl sm:text-4xl">{money(BigInt(shortage.totals.paid))}</dd></div>
            </dl>
          )}
          <p className="mt-4 max-w-[60ch] text-ink/85">In play USDC. The part that was not paid stayed in each position, less the exit cost.</p>
        </div>
      </div>
    </section>
  )
}
