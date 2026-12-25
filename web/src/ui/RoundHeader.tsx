import type { FundState } from '../fund/useFund'
import { useAction } from '../fund/useAction'
import { useFundWrites } from '../fund/useFundWrites'
import { clock } from '../lib/clock'
import { goToConnect } from '../lib/connect'
import { ActionNote } from './ActionNote'
import { Button } from './Button'
import { Solvency } from './Solvency'
import { VaultHeader } from './VaultHeader'

type Props = { state: FundState; now: number | undefined; canWrite: boolean; onChange: () => Promise<void> }

/** The round as a vault door: one identical bolt per wallet that moved, whichever way its money went. */
export function RoundHeader({ state, now, canWrite, onChange }: Props) {
  const action = useAction()
  const { closeRound } = useFundWrites()
  const elapsed = now === undefined ? 0 : Math.max(0, now - state.startedAt)
  const left = Math.max(0, state.roundLength - elapsed)
  const ready = now !== undefined && left === 0
  // A round nobody has joined has no end yet: the contract starts its clock again with the first move.
  const empty = state.crowd === 0

  const close = () =>
    action.run(`Round ${state.round + 1n} is closed. Payouts are ready.`, async (stage) => {
      await closeRound(stage)
      await onChange()
    })

  return (
    <>
      <VaultHeader label="Current round" bolts={state.crowd} locked={ready && !empty}>
        <h1 className="max-w-[11ch] text-[clamp(2.4rem,6vw,5rem)] leading-[0.98]">Move with encrypted amounts</h1>
        <p className="mt-5 max-w-[38ch] text-lg leading-relaxed text-paper/90">{crowdLine(state)}</p>
      </VaultHeader>
      <section data-dark aria-label="Round status" className="on-dark mx-2 rounded-b-[1.75rem] bg-ink text-paper sm:mx-3">
        <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
          <div className="grid gap-x-12 gap-y-7 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.2fr]">
            <div>
              <p className="text-paper/80">Round {String(state.round + 1n)}</p>
              <p className="text-3xl font-semibold">{now === undefined ? 'Reading chain time…' : !ready ? `Closes in ${clock(left)}` : empty ? 'Open for the first move' : 'Ready to close'}</p>
              {ready && (
                <>
                  <p className="text-[0.95rem] text-paper/80">{empty
                      ? 'The clock starts again with the first move. Closing it now only matters to a lock that waits to start.'
                      : 'Its time is up, so nobody can join it. Anyone can close it, without the council and without a server.'}</p>
                  <Button look="light" className="mt-4" onClick={canWrite ? close : goToConnect} disabled={action.busy}>
                    {canWrite ? 'Close the round' : 'Connect to close it'}
                  </Button>
                </>
              )}
            </div>
            <div>
              <p className="text-paper/80">Wallets that moved</p>
              <p className="text-3xl font-semibold">{state.crowd}</p>
            </div>
            {state.lastRound && <Solvency round={state.lastRound} />}
            <Interest state={state} now={now} />
          </div>
          {(action.stage ?? action.error ?? action.done) && <ActionNote {...action} className="mt-7" />}
        </div>
      </section>
    </>
  )
}

/** The rate is public and the same for everyone, so it gives nothing away about how much is locked. */
function Interest({ state, now }: { state: FundState; now: number | undefined }) {
  const left = now === undefined ? 0 : state.earningUntil - now
  return (
    <div>
      <p className="text-paper/80">Simulated interest</p>
      <p className="text-3xl font-semibold">{left > 0 ? `${state.yearlyInterest}% a year` : 'Not running'}</p>
      <p className="text-[0.95rem] text-paper/80">
        {left > 0 ? `For another ${clock(left)}, while money is locked` : 'It runs while the council has money locked'}
      </p>
    </div>
  )
}

function crowdLine({ crowd, minCrowd }: FundState): string {
  const who = crowd === 0 ? 'No wallet has' : crowd === 1 ? '1 wallet has' : `${crowd} wallets have`
  return `${who} moved this round. Every wallet that moves throws the same bolt on the door, whichever way its money goes. Withdrawal totals stay hidden unless at least ${minCrowd} wallets withdraw.`
}
