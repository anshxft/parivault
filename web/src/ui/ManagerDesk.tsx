import { useState, type FormEvent } from 'react'
import { FUND } from '../config'
import { parseUsdc } from '../fund/amount'
import { useAction } from '../fund/useAction'
import { useFundWrites } from '../fund/useFundWrites'
import type { PastRound } from '../fund/useLedger'
import { cn } from '../lib/utils'
import { ActionNote } from './ActionNote'
import { Button } from './Button'
import { PrivateAmounts } from './PrivateAmounts'

type Props = { lastRound: PastRound | undefined; minCrowd: number; onChange: () => Promise<void> }

/** Shown only to the manager's wallet. The contract enforces the same rule. */
export function ManagerDesk({ lastRound, minCrowd, onChange }: Props) {
  const [text, setText] = useState('')
  const [problem, setProblem] = useState<string>()
  const action = useAction()
  const { lock } = useFundWrites()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const amount = parseUsdc(text)
    if (!amount.ok) return setProblem(amount.reason)
    setProblem(undefined)
    void action.run('The money is locked.', async (stage) => {
      await lock(amount.units, stage)
      setText('')
      await onChange()
    })
  }

  return (
    <section aria-labelledby="manager" className="mt-16 border-t-2 border-ink pt-8">
      <h2 id="manager" className="text-2xl">
        Manager desk
      </h2>
      {!lastRound ? (
        <p className="mt-3 max-w-[60ch]">Close the first round to begin. You can only lock cash that was there at a close.</p>
      ) : (
        <div className="mt-6 grid gap-x-16 gap-y-12 md:grid-cols-2">
          <form onSubmit={submit} noValidate>
            <fieldset disabled={action.busy}>
              <label htmlFor="lock-amount" className="block font-semibold">
                Move cash into a slow asset, in USDC
              </label>
              <input
                id="lock-amount"
                inputMode="decimal"
                autoComplete="off"
                placeholder="200.00"
                value={text}
                onChange={(event) => setText(event.target.value)}
                aria-invalid={problem !== undefined}
                aria-describedby="lock-note"
                className="mt-1.5 w-full rounded-2xl border border-ink/35 bg-white px-4 py-3 text-2xl font-semibold placeholder:font-normal placeholder:text-ink/45"
              />
              <p id="lock-note" className={cn('mt-1.5 text-[0.95rem]', problem ? 'font-medium text-alert' : 'text-ink/80')}>
                {problem ??
                  'Asking for more than the cash at the last close locks all of it. You are not told how much that was.'}
              </p>
              <Button type="submit" className="mt-4">
                Lock money
              </Button>
            </fieldset>
            <ActionNote {...action} className="mt-3" />
          </form>
          <div>
            <h3 className="font-semibold">Round {String(lastRound.id + 1n)} totals, for you only until they are published</h3>
            <PrivateAmounts
              unlockLabel="Show the totals"
              rows={[
                { label: 'Asked for', handle: lastRound.requested, contract: FUND },
                { label: 'Paid', handle: lastRound.paid, contract: FUND },
                { label: 'Cash left after the close', handle: lastRound.cashAfter, contract: FUND },
              ]}
            />
            <p className="mt-3 max-w-[52ch] text-ink/80">
              Withdrawal totals read zero when fewer than {minCrowd} wallets withdrew. Cash reads zero when fewer than{' '}
              {minCrowd} deposited. Otherwise a total could be one person's amount.
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
