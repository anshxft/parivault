import { EXPLORER, FUND } from '../addresses'
import { goTo } from '../lib/goTo'
import { share } from '../lib/money'
import { PillLink } from '../ui/PillLink'
import { sharesOf } from './run'

const { run, keeper } = __EVIDENCE__
const LINK = 'inline-flex min-h-11 items-center text-left font-semibold underline underline-offset-4'
const day = (date: string) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** What already happened on the public chain, each with the receipt to open. It needs no answer from anybody, so it is there at once. */
export function Happened() {
  if (!run || run.fund.toLowerCase() !== FUND.toLowerCase()) return null
  const { shortage, transactions, receipts } = run
  const shares = sharesOf(shortage).map(({ held, paid }) => (held && paid !== undefined ? share(paid, held) : undefined))
  const same = shares.every((one) => one === shares[0]) ? shares[0] : undefined
  return (
    <section aria-labelledby="happened" className="mb-20 md:mb-28">
      <h2 id="happened" className="title max-w-[20ch]">Already on the public chain</h2>
      <div className="mt-8 grid gap-3 sm:gap-5 lg:grid-cols-[1.5fr_1fr]">
        <article className="rounded-[1.75rem] bg-white p-6 sm:p-9">
          <h3 className="text-2xl">A shortage, on {day(shortage.closedAt)}</h3>
          <p className="mt-3 max-w-[56ch] text-lg leading-relaxed">
            Half of the cash was locked and three wallets asked for everything.{' '}
            {same && <strong>Each was paid {same} of what it held.</strong>} One person played all three.
          </p>
          <PillLink href={`${EXPLORER}/tx/${receipts.closed}`} className="mt-5">See the round on BscScan</PillLink>
          <ul className="mt-3 flex flex-wrap gap-x-6">
            <li><a className={LINK} href={`${EXPLORER}/tx/${receipts.locked}`}>The lock before it</a></li>
            {receipts.paid.map((hash, i) => <li key={hash}><a className={LINK} href={`${EXPLORER}/tx/${hash}`}>Payout {i + 1}</a></li>)}
            <li><button type="button" className={`${LINK} cursor-pointer`} onClick={() => goTo('public-run')}>All {transactions} transactions</button></li>
          </ul>
        </article>
        {keeper && (
          <article className="rounded-[1.75rem] bg-sky p-6 sm:p-9">
            <h3 className="text-2xl">A job done by the keeper</h3>
            <p className="mt-3 max-w-[44ch] text-lg leading-relaxed">
              A wallet with no special rights published the totals of round {keeper.round}. Anyone could have. It was started by hand.
            </p>
            <a className={`${LINK} mt-3`} href={`${EXPLORER}/tx/${keeper.hash}`}>Open the keeper’s transaction</a>
          </article>
        )}
      </div>
    </section>
  )
}
