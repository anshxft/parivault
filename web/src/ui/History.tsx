import { useDecryptPublicValues } from '@zama-fhe/react-sdk'
import { useAction } from '../fund/useAction'
import { useFundWrites } from '../fund/useFundWrites'
import { LAPSES_AFTER, lockState, NOTICE, type Tranche } from '../fund/lockState'
import type { Ledger, PastRound } from '../fund/useLedger'
import { clock } from '../lib/clock'
import { ROUND_STATES, roundState } from '../proof/status'
import { Amount } from './Amount'
import { ActionNote } from './ActionNote'
import { Button } from './Button'
import { Journey } from './Journey'

type Props = { ledger: Ledger; problem: string | undefined; round: bigint; roundLength: number; minCrowd: number; now: number | undefined; canWrite: boolean; onChange: () => Promise<void> }

/** Closed rounds and locks. Anyone may publish a total, start an announced lock or return its money once the time has come. */
export function History({ ledger, problem, round: open, roundLength, minCrowd, now, canWrite, onChange }: Props) {
  const { rounds, tranches } = ledger
  const startBy = ({ announcedIn }: Tranche) => {
    const closed = rounds?.find(({ id }) => id === announcedIn)
    return closed && closed.sealedAt + LAPSES_AFTER * roundLength
  }
  const action = useAction()
  const { publish, startLock, unlock } = useFundWrites()

  const publishTotals = (id: bigint) =>
    action.run(`Round ${id + 1n} totals are public.`, async (stage) => {
      await publish(id, stage)
      await onChange()
    })
  const start = (id: bigint) =>
    action.run(`Lock ${id + 1n} has started.`, async (stage) => {
      await startLock(id, stage)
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
            Anyone can publish a round's totals once the delay has passed. The council cannot stop it.
            The net allocation is what was set aside for all withdrawals, after the exit cost.
          </p>
          {!rounds?.length && <p className="mt-5 font-medium">{rounds ? 'No round has closed yet.' : (problem ?? 'Reading the closed rounds…')}</p>}
          <ul className="mt-3 divide-y divide-ink/15">
            {rounds?.map((round) => (
              <li key={String(round.id)} className="flex min-h-15 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
                <span>
                  <span className="font-semibold">Round {String(round.id + 1n)}</span>, {walletCount(round.crowd)}
                  {now !== undefined && <span className="block text-ink/80">{ROUND_STATES[roundState(round, minCrowd, now)]}</span>}
                </span>
                <RoundTotals round={round} minCrowd={minCrowd} now={now} canWrite={canWrite} busy={action.busy} onPublish={publishTotals} />
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-2xl">Locked money</h2>
          <p className="mt-2 max-w-[52ch] text-ink/80">
            The council announces a lock two rounds ahead, so everyone has a whole round to leave first. When it starts, a quarter
            of what the fund owes stays in cash. The money never leaves the contract, and anyone can return it when its time is up.
          </p>
          {!tranches?.length && <p className="mt-5 font-medium">{tranches ? 'No lock has been announced.' : (problem ?? 'Reading the locks…')}</p>}
          <ul className="mt-3 divide-y divide-ink/15">
            {rounds && tranches?.map((tranche) => (
              <li key={String(tranche.id)} className="flex min-h-15 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
                <span className="font-semibold">Lock {String(tranche.id + 1n)}</span>
                <TrancheState tranche={tranche} startBy={startBy(tranche)} round={open} now={now} canWrite={canWrite} busy={action.busy} onStart={start} onReturn={returnMoney} />
                {now !== undefined && <LockLife state={lockState(tranche, open, now, startBy(tranche))} />}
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
  if (round.crowd < minCrowd) return <span className="text-ink/80">Too few wallets moved</span>
  if (!round.disclosed) {
    const left = now === undefined ? undefined : round.opensAt - now
    if (left === undefined) return null
    if (left > 0) return <span className="text-ink/80">In {clock(left)}</span>
    if (!canWrite) return <span className="text-ink/80">Anyone can do it, with a wallet</span>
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
      <dl className="flex gap-x-6 text-right">
        <div><dt className="text-ink/80">Requested</dt><dd className="font-semibold"><Amount units={requested} /></dd></div>
        <div><dt className="text-ink/80">Net allocation</dt><dd className="font-semibold"><Amount units={paid} /></dd></div>
      </dl>
    )
  }
  return (
    <Button look="quiet" disabled={read.isPending} onClick={() => read.mutate([round.requested, round.paid])}>
      {read.isPending ? 'Asking Zama…' : read.isError ? 'Not ready yet. Read again' : 'Read totals'}
    </Button>
  )
}

type TrancheProps = {
  /** Chain time until which the lock can start, once that is known. */
  startBy: number | undefined
  tranche: Tranche
  round: bigint
  now: number | undefined
  canWrite: boolean
  busy: boolean
  onStart: (id: bigint) => void
  onReturn: (id: bigint) => void
}

function TrancheState({ tranche, startBy, round, now, canWrite, busy, onStart, onReturn }: TrancheProps) {
  if (now === undefined) return null
  const state = lockState(tranche, round, now, startBy)
  if (state === 'returned') return <span className="text-ink/80">Back in cash</span>
  if (state === 'lapsed') return <span className="text-ink/80">Nobody started it in time, so it lapsed</span>
  if (state === 'announced') return <span>Can start once round {String(tranche.announcedIn + NOTICE)} closes</span>
  if (state === 'locked') return <span>Unlocks in {clock(tranche.unlocksAt - now)}</span>
  const starts = state === 'can start'
  if (!canWrite) return <span>Anyone can {starts ? 'start' : 'return'} it now</span>
  return (
    <Button look="quiet" disabled={busy} onClick={() => (starts ? onStart : onReturn)(tranche.id)}>
      {starts ? 'Start the lock' : 'Return to cash'}
    </Button>
  )
}

const LIFE = ['Announced', 'Time to leave', 'Locked', 'Back in cash']
const STANDS_AT: Partial<Record<ReturnType<typeof lockState>, number>> = { announced: 1, 'can start': 1, locked: 2, 'can return': 2, returned: 3 }

/** The four stages every lock goes through. One that lapsed never got past the second. */
function LockLife({ state }: { state: ReturnType<typeof lockState> }) {
  const at = STANDS_AT[state]
  return at === undefined ? null : <div className="w-full pb-2"><Journey steps={LIFE} at={at} /></div>
}

const walletCount = (crowd: number) => (crowd === 1 ? '1 wallet moved' : `${crowd} wallets moved`)
