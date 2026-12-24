import { useDecryptPublicValues } from '@zama-fhe/react-sdk'
import { formatUsdc } from '../fund/amount'
import { useAction } from '../fund/useAction'
import { useFundWrites } from '../fund/useFundWrites'
import type { Ledger, PastRound, Tranche } from '../fund/useLedger'
import { clock } from '../lib/clock'
import { ActionNote } from './ActionNote'
import { Button } from './Button'

type Props = { ledger: Ledger; minCrowd: number; now: number | undefined; canWrite: boolean; onChange: () => Promise<void> }

/** Closed rounds and locked money. Anyone may publish a total or return money once its time has come. */
export function History({ ledger, minCrowd, now, canWrite, onChange }: Props) {
  const action = useAction()
  const { publish, unlock } = useFundWrites()

  const publishTotals = (id: bigint) =>
    action.run(`Round ${id + 1n} totals are public.`, async (stage) => {
      await publish(id, stage)
      await onChange()
    })
  const returnMoney = (id: bigint) =>
    action.run(`Lock ${id + 1n} is back in cash.`, async (stage) => {
      await unlock(id, stage)
      await onChange()
    })

  return (
    <section aria-labelledby="history" className="mt-16">
      <div className="grid gap-x-16 gap-y-12 md:grid-cols-2">
        <div>
          <h2 id="history" className="text-2xl">
            Closed rounds
          </h2>
          <p className="mt-2 max-w-[52ch] text-ink/80">
            Anyone can publish a round's totals once the delay has passed. The manager cannot stop it.
          </p>
          {ledger.rounds.length === 0 && <p className="mt-5 font-medium">No round has closed yet.</p>}
          <ul className="mt-3 divide-y divide-ink/15">
            {ledger.rounds.map((round) => (
              <li key={String(round.id)} className="flex min-h-15 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
                <span>
                  <span className="font-semibold">Round {String(round.id + 1n)}</span>, {walletCount(round.crowd)}
                </span>
                <RoundTotals round={round} minCrowd={minCrowd} now={now} canWrite={canWrite} busy={action.busy} onPublish={publishTotals} />
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-2xl">Locked money</h2>
          <p className="mt-2 max-w-[52ch] text-ink/80">
            Money the manager put into slow assets. It never leaves the contract, and anyone can return it when its time is up.
          </p>
          {ledger.tranches.length === 0 && <p className="mt-5 font-medium">Nothing is locked.</p>}
          <ul className="mt-3 divide-y divide-ink/15">
            {ledger.tranches.map((tranche) => (
              <li key={String(tranche.id)} className="flex min-h-15 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
                <span className="font-semibold">Lock {String(tranche.id + 1n)}</span>
                <TrancheState tranche={tranche} now={now} canWrite={canWrite} busy={action.busy} onReturn={returnMoney} />
              </li>
            ))}
          </ul>
        </div>
      </div>
      <ActionNote {...action} className="mt-3" />
    </section>
  )
}

type TotalsProps = {
  round: PastRound
  minCrowd: number
  now: number | undefined
  canWrite: boolean
  busy: boolean
  onPublish: (id: bigint) => void
}

function RoundTotals({ round, minCrowd, now, canWrite, busy, onPublish }: TotalsProps) {
  const read = useDecryptPublicValues()
  if (round.crowd < minCrowd) return <span className="text-ink/80">Totals stay hidden, too few wallets</span>
  if (!round.disclosed) {
    const left = now === undefined ? undefined : round.opensAt - now
    if (left === undefined) return null
    if (left > 0) return <span className="text-ink/80">Totals open in {clock(left)}</span>
    if (!canWrite) return <span className="text-ink/80">Anyone can publish the totals now</span>
    return (
      <Button look="quiet" disabled={busy} onClick={() => onPublish(round.id)}>
        Publish totals
      </Button>
    )
  }
  const requested = read.data?.clearValues[round.requested]
  const paid = read.data?.clearValues[round.paid]
  if (typeof requested === 'bigint' && typeof paid === 'bigint') {
    if (requested === 0n) return <span className="text-right">Fewer than {minCrowd} wallets withdrew</span>
    return (
      <span className="text-right font-semibold">
        {formatUsdc(requested)} asked, {formatUsdc(paid)} paid
      </span>
    )
  }
  return (
    <Button look="quiet" disabled={read.isPending} onClick={() => read.mutate([round.requested, round.paid])}>
      {read.isPending ? 'Asking Zama…' : read.isError ? 'Not ready yet. Read again' : 'Read totals'}
    </Button>
  )
}

type TrancheProps = { tranche: Tranche; now: number | undefined; canWrite: boolean; busy: boolean; onReturn: (id: bigint) => void }

function TrancheState({ tranche, now, canWrite, busy, onReturn }: TrancheProps) {
  if (tranche.returned) return <span className="text-ink/80">Back in cash</span>
  if (now === undefined) return null
  if (now < tranche.unlocksAt) return <span>Unlocks in {clock(tranche.unlocksAt - now)}</span>
  if (!canWrite) return <span>Anyone can return it now</span>
  return (
    <Button look="quiet" disabled={busy} onClick={() => onReturn(tranche.id)}>
      Return to cash
    </Button>
  )
}

const walletCount = (crowd: number) => (crowd === 1 ? '1 wallet moved' : `${crowd} wallets moved`)
