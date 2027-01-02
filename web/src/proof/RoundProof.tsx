import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'
import { useDeviceClock } from '../fund/useFund'
import type { PastRound } from '../fund/useLedger'
import { cn } from '../lib/utils'
import { Amount } from '../ui/Amount'
import { Button } from '../ui/Button'
import { publishText, ROUND_STATES, roundState } from './status'
import { useAnswer, type Totals } from './useAnswers'

const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** One closed round: the answer Zama opened for it, and as much of its totals as the rules let anyone see. */
export function RoundProof({ round, minCrowd }: { round: PastRound; minCrowd: number }) {
  const { data, isError, isFetching, refetch } = useAnswer(round, minCrowd)
  const now = useDeviceClock() / 1000
  return (
    <li className="grid gap-x-12 gap-y-8 rounded-[1.75rem] bg-white p-6 sm:p-9 md:grid-cols-[1.2fr_1fr]">
      <div>
        <h3 className="text-xl font-semibold">Round {String(round.id + 1n)}</h3>
        <p className="mt-1 text-ink/80">
          Closed {date.format(round.sealedAt * 1000)}, {round.crowd === 1 ? '1 wallet moved' : `${round.crowd} wallets moved`}
        </p>
        <div role="status" className={cn('mt-8 flex min-h-14 items-center gap-4', data && !data.solvent && 'text-alert')}>
          {data ? (
            <>
              <span className={cn('grid size-12 shrink-0 place-items-center rounded-full text-paper', data.solvent ? 'bg-bronze' : 'bg-alert')}>
                {data.solvent ? <CheckIcon aria-hidden="true" weight="bold" className="size-6" /> : <WarningIcon aria-hidden="true" weight="bold" className="size-6" />}
              </span>
              <span className="text-2xl leading-tight font-semibold tracking-tight">
                {data.solvent ? 'Yes, it held everything it owed' : 'No, it held less than it owed'}
              </span>
            </>
          ) : isError && !isFetching ? (
            <>
              <span className="text-lg">Zama did not answer.</span>
              <Button look="quiet" onClick={() => void refetch()}>
                Ask again
              </Button>
            </>
          ) : (
            <span className="text-lg text-ink/80">Asking Zama to open the answer…</span>
          )}
        </div>
      </div>
      <div className="border-t border-ink/15 pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-12">
        <h4 className="font-semibold">Money leaving in this round</h4>
        <p className="mt-1 font-medium text-bronze-deep">{ROUND_STATES[roundState(round, minCrowd, now)]}</p>
        <TotalsShown round={round} minCrowd={minCrowd} totals={data?.totals} waiting={!data && (!isError || isFetching)} />
      </div>
    </li>
  )
}

type TotalsProps = { round: PastRound; minCrowd: number; totals: Totals | undefined; waiting: boolean }

function TotalsShown({ round, minCrowd, totals, waiting }: TotalsProps) {
  const now = useDeviceClock() / 1000
  if (round.crowd < minCrowd) {
    return (
      <p className="mt-2 leading-relaxed text-ink/85">
        Fewer than {minCrowd} wallets moved, so a total could give one person away.
      </p>
    )
  }
  if (!round.disclosed) return <p className="mt-2 leading-relaxed text-ink/85">{publishText(round.opensAt, now, date.format(round.opensAt * 1000))}</p>
  if (!totals) return <p className="mt-2 text-ink/85">{waiting ? 'Waiting for Zama.' : 'Not readable yet.'}</p>
  if (totals.requested === 0n) {
    return <p className="mt-2 leading-relaxed text-ink/85">Reads zero, because fewer than {minCrowd} wallets withdrew.</p>
  }
  return (
    <>
      <dl className="mt-4 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Total label="Requested, in USDC" amount={totals.requested} />
        <Total label="Net allocation, in USDC" amount={totals.paid} />
      </dl>
      <p className="mt-3 max-w-[46ch] text-ink/85">
        The net allocation is what the contract set aside for all withdrawals, after the exit cost. Each wallet collects its
        own part, and rounding can leave a few millionths behind.
      </p>
    </>
  )
}

function Total({ label, amount }: { label: string; amount: bigint }) {
  return (
    <div>
      <dt className="text-ink/85">{label}</dt>
      <dd className="display mt-1 text-2xl tabular-nums [overflow-wrap:anywhere]">
        <Amount units={amount} />
      </dd>
    </div>
  )
}
