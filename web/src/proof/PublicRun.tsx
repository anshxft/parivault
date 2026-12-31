import { Written } from '../motion/Written'
import { CHAIN_ID } from '../config'
import { EXPLORER, FUND } from '../addresses'
import { formatUsdc } from '../fund/amount'
import { money, share } from '../lib/money'
import { cn } from '../lib/utils'
import { Button } from '../ui/Button'
import { Exact } from '../ui/Exact'
import { sharesOf, WALLETS, type PlayedRound, type Share, type TestnetRun, type Who } from './run'
import { useEvidence, type EvidenceIndex } from './useEvidence'

const time = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const TITLES = { normal: 'A normal round', shortage: 'The run', recovery: 'The recovery' }
/** The step of the run that closed each round, as the keeper names it. */
const CLOSES = { normal: 'closeNotice', shortage: 'closeRun', recovery: 'closeRecovery' }
const usdc = (text: string) => `${money(BigInt(text))} USDC`

/** The one story played on the public network. The page says nothing about it until the file is there. */
export function PublicRun() {
  const { data: index } = useEvidence<EvidenceIndex>('index.json')
  const entry = index?.files.find(({ file, status }) => file === 'testnet-run.json' && status === 'ready')
  const { data: run, isError, refetch } = useEvidence<TestnetRun>('testnet-run.json', Boolean(entry?.sha256), entry?.sha256)
  if (!entry?.sha256) return null
  const ours = run?.chainId === CHAIN_ID && run.fund.toLowerCase() === FUND.toLowerCase()
  return (
    <section aria-labelledby="public-run" className="mt-24 md:mt-32">
      <h2 id="public-run" className="title max-w-[18ch]"><Written>A run on BNB testnet, from start to end</Written></h2>
      <p className="mt-5 max-w-[62ch] text-lg leading-relaxed">
        This is a recording from version 3, the contract that is live now. One person played three wallets. It shows that the contract does this with real encryption, and not how strangers would
        behave. On the chain the payouts are encrypted. We opened our own to show them here.
      </p>
      {run && ours ? <Played run={run} /> : (
        <p role="status" className="mt-8 text-lg font-medium">
          {run ? 'The file is about another fund, so it is not shown.' : isError ? 'The run could not be loaded, or the file does not match the list below.' : 'Loading the run…'}
        </p>
      )}
      {isError && <Button className="mt-4" onClick={() => void refetch()}>Try again</Button>}
    </section>
  )
}

function Played({ run: { rounds = [], books, readBySomeoneElse, transactions } }: { run: TestnetRun }) {
  return (
    <>
      <ol className="mt-10 grid gap-y-12">
        {rounds.map((round) => <Round key={round.name} round={round} receipt={transactions.find(({ step }) => step === CLOSES[round.name])?.hash} />)}
      </ol>
      <div className="mt-12 grid gap-x-16 gap-y-8 border-t-2 border-ink pt-5 md:grid-cols-2">
        <div>
          <h3 className="text-xl font-semibold">Do the books add up?</h3>
          {books ? (
            <p className="mt-2 max-w-[52ch] leading-relaxed">
              {usdc(books.putIn)} went in. {usdc(books.received)} was paid out and {usdc(books.stillInFund)} is still there.{' '}
              <span className={cn('font-semibold', !books.balanced && 'text-alert')}>
                {books.balanced ? 'Yes, any difference is within the exit cost and the interest.' : 'No, they do not.'}
              </span>
            </p>
          ) : (
            <p className="mt-2 max-w-[52ch] leading-relaxed">Not every amount could be read yet.</p>
          )}
        </div>
        <div>
          <h3 className="text-xl font-semibold">Could a stranger read a payout?</h3>
          <p className={cn('mt-2 max-w-[52ch] leading-relaxed', readBySomeoneElse && !readBySomeoneElse.denied && 'text-alert')}>
            {readBySomeoneElse === undefined
              ? 'Not tried yet.'
              : `Wallet 3 asked to read what wallet 2 was paid. ${readBySomeoneElse.denied ? 'It was refused.' : 'It was shown, which should not happen.'}`}
          </p>
        </div>
      </div>
      <Receipts transactions={transactions} />
    </>
  )
}

function Round({ round, receipt }: { round: PlayedRound; receipt: string | undefined }) {
  const { name, walletsThatMoved, closedAt, fundHeldEnough, payouts } = round
  return (
    <li className="grid gap-x-16 gap-y-5 border-t-2 border-ink pt-5 md:grid-cols-[1fr_2fr]">
      <div>
        <h3 className="text-xl font-semibold">{TITLES[name]}</h3>
        <p className="mt-1 text-ink/85">
          Round {round.round}, closed {time.format(new Date(closedAt))}. {walletsThatMoved === 1 ? '1 wallet' : `${walletsThatMoved} wallets`} moved.
        </p>
        <p className={cn('mt-3 max-w-[34ch] font-medium', fundHeldEnough === false && 'text-alert')}>
          {fundHeldEnough === undefined ? 'Whether the fund held what it owed is not readable yet.' : fundHeldEnough ? 'The fund held everything it owed.' : 'The fund held less than it owed.'}
        </p>
        {receipt && (
          <a href={`${EXPLORER}/tx/${receipt}`} aria-label={`See round ${round.round} close on BscScan`} className="mt-1 inline-flex min-h-11 items-center font-medium underline underline-offset-4">
            See it close on BscScan
          </a>
        )}
      </div>
      {name === 'shortage' ? <Shares shares={sharesOf(round)} same={round.sameShare} /> : <Payout who={name === 'normal' ? 'second' : 'manager'} payouts={payouts} name={name} />}
    </li>
  )
}

function Payout({ who, payouts, name }: { who: Who; payouts: PlayedRound['payouts']; name: PlayedRound['name'] }) {
  const paid = payouts[who]
  return (
    <p className="max-w-[52ch] text-lg leading-relaxed">
      {name === 'normal' ? `${WALLETS[who]} asked for 100 USDC while there was enough for everybody. ` : `The locked money came back, and ${WALLETS[who].toLowerCase()} asked for the rest. `}
      {paid === undefined ? 'The payout is not readable yet.' : <>It was paid <span className="font-semibold">{usdc(paid)}</span>.</>}
    </p>
  )
}

/** Unequal amounts and equal bars: that is the whole promise. */
function Shares({ shares, same }: { shares: Share[]; same: boolean | undefined }) {
  return (
    <div>
      <p className="max-w-[52ch] text-lg leading-relaxed">
        Half of the cash was locked, and all three asked for everything back.{' '}
        {same !== undefined && (
          <span className={cn('font-semibold', !same && 'text-alert')}>
            {same ? 'Each was paid the same share of what it held.' : 'They were not paid the same share.'}
          </span>
        )}
      </p>
      <ul className="mt-6 grid gap-5">
        {shares.map(({ who, wallet, held, paid, percent }) => (
          <li key={who}>
            <p className="flex flex-wrap justify-between gap-x-4">
              <span>
                {wallet}{held !== undefined && `, held ${money(held)} USDC`}
              </span>
              <span className="font-semibold">
                {paid === undefined ? 'Not readable yet' : `Paid ${money(paid)}`}{held && paid !== undefined && `, ${share(paid, held)}`}
              </span>
            </p>
            <div aria-hidden="true" className="mt-1.5 h-3 rounded-r-sm bg-ink/10">
              {percent !== undefined && <div className="h-full rounded-r-sm bg-cobalt" style={{ width: `${Math.min(100, percent)}%` }} />}
            </div>
          </li>
        ))}
      </ul>
      {shares.every(({ held, paid }) => held !== undefined && paid !== undefined) && (
        <Exact
          columns={['Held, asked for', 'Paid']}
          rows={shares.map(({ wallet, held, paid }) => ({ name: wallet, cells: [formatUsdc(held!), formatUsdc(paid!)] }))}
          note="In USDC, with all six decimals, as the wallets themselves opened them."
        />
      )}
    </div>
  )
}

function Receipts({ transactions }: Pick<TestnetRun, 'transactions'>) {
  return (
    <details className="answer mt-10">
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-lg font-semibold underline underline-offset-4">
        All {transactions.length} transactions
      </summary>
      <ol className="mt-3 max-w-4xl divide-y divide-ink/15 border-y border-ink/15">
        {transactions.map(({ what, hash, block, gasUsed, succeeded }) => (
          <li key={hash} className="flex flex-wrap items-center justify-between gap-x-8 py-2">
            <span>{what}{!succeeded && <strong className="text-alert">, failed</strong>}</span>
            <a href={`${EXPLORER}/tx/${hash}`} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
              Block {block.toLocaleString('en-US')}, {(gasUsed / 1e6).toFixed(2)}M gas
            </a>
          </li>
        ))}
      </ol>
    </details>
  )
}
