import { EXPLORER, FUND } from '../addresses'
import { formatUsdc } from '../fund/amount'
import { money, share } from '../lib/money'
import { Drawn } from '../motion/Drawn'
import { Rolling } from '../motion/Rolling'
import { Written } from '../motion/Written'
import { interestIn, sharesOf } from '../proof/run'
import { PillLink } from '../ui/PillLink'
import { LIVE_VERSION } from './findings'

const RUN = __EVIDENCE__.run

/** The shortage that was played on BNB testnet, from the published evidence. Nothing is shown for another fund or a run that is not complete. */
export function PublicRound() {
  if (!RUN || RUN.fund.toLowerCase() !== FUND.toLowerCase()) return null
  const { shortage, refused, transactions } = RUN
  const wallets = sharesOf(shortage)
  const interest = interestIn(shortage)
  const day = new Date(shortage.closedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  return (
    <section id="run" aria-labelledby="run-title" className="scroll-mt-20 px-5 pt-24 sm:px-8 md:pt-32">
      <div className="mx-auto grid max-w-[84rem] gap-x-20 gap-y-12 lg:grid-cols-[1fr_1.25fr]">
        <div>
          <h2 id="run-title" className="title max-w-[14ch]"><Written>It has already paid a shortage</Written></h2>
          <Written as="p" className="mt-5 max-w-[48ch] text-lg leading-relaxed">
            Recorded on {day}: three test wallets of one person asked for everything back while half of the cash was locked. This is what
            the contract did on BNB testnet.
          </Written>
          <Written as="p" className="mt-4 max-w-[48ch] text-lg leading-relaxed">
            On the chain the payouts are encrypted. We opened our own to show them here.
            {refused && ' When one wallet tried to read what another was paid, it was refused.'}
          </Written>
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
                    <span className="bg-bronze" style={{ width: `${Number((paid * 10_000n) / held) / 100}%` }} />
                    <span className="flex-1 bg-sky" />
                  </div>
                  <p className="mt-1.5 font-semibold text-bronze-deep">{share(paid, held)}</p>
                </li>
              ),
            )}
          </ul>
          {shortage.totals && (
            <dl className="mt-8 grid grid-cols-2 items-end gap-x-8 border-t-2 border-ink pt-5">
              <div><dt className="text-ink/85">Requested in the round</dt><dd className="display text-3xl sm:text-4xl">{money(BigInt(shortage.totals.requested))}</dd></div>
              <div><dt className="text-ink/85">Net allocation</dt><dd className="display text-3xl sm:text-4xl">{money(BigInt(shortage.totals.paid))}</dd></div>
            </dl>
          )}
          <p className="mt-4 max-w-[60ch] text-ink/85">In play USDC, rounded to the cent. {interest > 0n && `The total requested includes ${formatUsdc(interest)} of simulated interest, which the wallets had earned by then. `}The part that was not paid stayed in each position, less the exit cost.</p>
        </div>
      </div>
      <Kinds round={shortage.round} heldEnough={shortage.fundHeldEnough} transactions={transactions} />
    </section>
  )
}

/** What kind of evidence each claim rests on, because they are not worth the same. Only the first two come from the network. */
function Kinds({ round, heldEnough, transactions }: { round: number; heldEnough: boolean | undefined; transactions: number }) {
  const source = `${EXPLORER}/address/${FUND}#code`
  const kinds = [
    { kind: 'Recorded on the chain', figure: String(transactions), what: `transactions on BNB testnet. ${heldEnough ? `When round ${round} closed, the fund held everything it owed. ` : ''}That is one moment in the past. Every close is checked again.` },
    { kind: 'Live, as you watch', figure: '3', what: 'services, asked when you open the proof page: BNB testnet, Zama and Sourcify. It says when one does not answer.' },
    { kind: 'Source code', figure: LIVE_VERSION.replace('version ', 'v'), what: <>is live. <a href={source} className="underline underline-offset-4">Its code is published</a> and matches the contract. That shows what runs, and not that it is safe.</> },
    { kind: 'Outside audit', figure: '0', what: 'so far. All tests are our own.' },
  ]
  return (
    <dl className="mx-auto mt-16 grid max-w-[84rem] grid-cols-2 gap-3 max-sm:-mx-2 sm:gap-5 lg:grid-cols-4">
      {kinds.map(({ kind, figure, what }) => (
        <Drawn key={kind}>
          <dt className="shelf flex min-h-14 items-center px-3.5 py-2.5 font-mono text-[0.875rem] leading-tight sm:px-5 sm:text-[0.95rem]"><Written>{kind}</Written></dt>
          <dd>
            <p className="shelf display px-3.5 py-5 text-5xl leading-none sm:px-5"><Rolling>{figure}</Rolling></p>
            <Written as="p" className="max-w-[42ch] px-3.5 py-4 leading-normal text-ink/90 sm:px-5">{what}</Written>
          </dd>
        </Drawn>
      ))}
    </dl>
  )
}
