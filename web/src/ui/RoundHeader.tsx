import { useDecryptPublicValues } from '@zama-fhe/react-sdk'
import type { FundState } from '../fund/useFund'
import { useAction } from '../fund/useAction'
import { useFundWrites } from '../fund/useFundWrites'
import { clock } from '../lib/clock'
import { ActionNote } from './ActionNote'
import { Button } from './Button'
import { VaultHeader } from './VaultHeader'

type Props = { state: FundState; now: number | undefined; canWrite: boolean; onChange: () => Promise<void> }

/** The round as a vault door: one identical bolt per wallet that moved, whichever way its money went. */
export function RoundHeader({ state, now, canWrite, onChange }: Props) {
  const action = useAction()
  const { closeRound } = useFundWrites()
  const elapsed = now === undefined ? 0 : Math.max(0, now - state.startedAt)
  const left = Math.max(0, state.roundLength - elapsed)
  const ready = now !== undefined && left === 0

  const close = () =>
    action.run(`Round ${state.round + 1n} is closed. Payouts are ready.`, async (stage) => {
      await closeRound(stage)
      await onChange()
    })

  return (
    <>
      <VaultHeader label="Current round" bolts={state.crowd} locked={ready}>
        <h1 className="max-w-[11ch] text-[clamp(2.4rem,6vw,5rem)] leading-[0.98]">Move without being watched</h1>
        <p className="mt-5 max-w-[38ch] text-lg leading-relaxed text-paper/90">{crowdLine(state)}</p>
      </VaultHeader>
      <section data-dark aria-label="Round status" className="on-dark mx-2 rounded-b-[1.75rem] bg-ink text-paper sm:mx-3">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-12 gap-y-6 px-5 py-8 sm:px-8">
          <div>
            <p className="text-paper/80">Round {String(state.round + 1n)}</p>
            <p className="text-3xl font-semibold">{ready ? 'Ready to close' : `Closes in ${clock(left)}`}</p>
          </div>
          <div>
            <p className="text-paper/80">Wallets that moved</p>
            <p className="text-3xl font-semibold">{state.crowd}</p>
          </div>
          <div className="flex flex-1 flex-wrap items-center gap-x-6 gap-y-3 lg:justify-end">
            <SolvencyCheck state={state} />
            {ready && canWrite && (
              <Button look="light" onClick={close} disabled={action.busy}>
                Close the round
              </Button>
            )}
          </div>
          {(action.stage ?? action.error ?? action.done) && <ActionNote {...action} className="w-full text-paper" />}
        </div>
      </section>
    </>
  )
}

function SolvencyCheck({ state }: { state: FundState }) {
  const { lastRound } = state
  const check = useDecryptPublicValues()
  if (!lastRound) return null
  const answer = check.data?.clearValues[lastRound.solvent]
  if (answer !== undefined) {
    return (
      <p className="font-medium">
        {answer
          ? `At the close of round ${lastRound.id + 1n} the fund held everything it owed.`
          : `At the close of round ${lastRound.id + 1n} the fund held less than it owed.`}
      </p>
    )
  }
  return (
    <button
      type="button"
      disabled={check.isPending}
      onClick={() => check.mutate([lastRound.solvent])}
      className="min-h-11 cursor-pointer text-left font-medium underline decoration-paper/50 underline-offset-4 hover:decoration-paper"
    >
      {check.isPending
        ? 'Asking Zama to reveal the answer…'
        : check.isError
          ? 'The answer is not ready yet. Check again'
          : 'Check that the fund holds what it owes'}
    </button>
  )
}

function crowdLine({ crowd, minCrowd }: FundState): string {
  const who = crowd === 0 ? 'No wallet has' : crowd === 1 ? '1 wallet has' : `${crowd} wallets have`
  return `${who} moved this round. Every wallet that moves throws the same bolt on the door, whichever way its money goes. Withdrawal totals stay hidden unless at least ${minCrowd} wallets withdraw.`
}
