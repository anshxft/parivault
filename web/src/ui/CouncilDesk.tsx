import { useRef, useState, type FormEvent } from 'react'
import { isAddressEqual, type Address } from 'viem'
import { FUND } from '../config'
import { parseUsdc } from '../fund/amount'
import { explain } from '../fund/errors'
import { useAction } from '../fund/useAction'
import { useCouncil, type Proposal } from '../fund/useCouncil'
import { useCouncilWrites } from '../fund/useCouncilWrites'
import type { PastRound } from '../fund/useLedger'
import { usePrivateAmounts } from '../fund/usePrivateAmounts'
import { clock } from '../lib/clock'
import { cn } from '../lib/utils'
import { ActionNote } from './ActionNote'
import { Button } from './Button'
import { Hidden } from './Hidden'
import { PrivateAmounts } from './PrivateAmounts'

type Props = {
  council: Address
  account: Address
  /** The open round. */
  round: bigint
  lastRound: PastRound | undefined
  minCrowd: number
  now: number | undefined
  onChange: () => Promise<void>
}

/** Shown only to the three council members. The contract enforces the same rule. */
export function CouncilDesk({ council: address, account, round, lastRound, minCrowd, now, onChange }: Props) {
  const council = useCouncil(address, lastRound?.id)
  // Who is on the council is public, so nobody learns anything from this.
  if (council.error) {
    return (
      <p role="status" className="mt-16 font-medium">
        The council could not be read, so its desk may be missing here. {explain(council.error)}{' '}
        <button type="button" className="min-h-11 underline" onClick={() => void council.refresh()}>Read it again</button>
      </p>
    )
  }
  if (!council.members.some((member) => isAddressEqual(member, account))) return null
  const refresh = async () => {
    await Promise.all([council.refresh(), onChange()])
  }
  return (
    <section aria-labelledby="council" className="mt-16 border-t-2 border-ink pt-8">
      <h2 id="council" className="text-2xl">
        Council desk
      </h2>
      <p className="mt-2 max-w-[60ch] text-ink/80">
        You are one of three. Locking money takes two: one of you suggests an amount and another agrees. That
        announces the lock. It can start two rounds later, so everyone has a whole round to leave first.
      </p>
      {round === 0n ? (
        <p className="mt-3 max-w-[60ch]">Close the first round to begin. You can only lock cash that was there at a close.</p>
      ) : (
        <div className="mt-6 grid gap-x-16 gap-y-12 md:grid-cols-2">
          <div>
            <SuggestLock council={address} onChange={refresh} />
            <Proposals council={address} account={account} proposals={council.proposals} now={now} onChange={refresh} />
          </div>
          {lastRound && <Totals council={address} round={lastRound} shared={council.totalsShared} minCrowd={minCrowd} onChange={refresh} />}
        </div>
      )}
    </section>
  )
}

function SuggestLock({ council, onChange }: { council: Address; onChange: () => Promise<void> }) {
  const [text, setText] = useState('')
  const [problem, setProblem] = useState<string>()
  const field = useRef<HTMLInputElement>(null)
  const action = useAction()
  const { suggestLock } = useCouncilWrites(council)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const amount = parseUsdc(text)
    if (!amount.ok) {
      setProblem(amount.reason)
      field.current?.focus()
      return
    }
    setProblem(undefined)
    void action.run('Suggested. Another member has a day to agree.', async (stage) => {
      await suggestLock(amount.units, stage)
      setText('')
      await onChange()
    })
  }
  return (
    <form onSubmit={submit} noValidate>
      <fieldset disabled={action.busy}>
        <label htmlFor="lock-amount" className="block font-semibold">
          Move cash into a slow asset, in USDC
        </label>
        <input
          ref={field}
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
          {problem ?? 'When a lock starts, a quarter of what the fund owes stays in cash. If you ask for more than the rest, only the rest is locked, and you are not told how much that was.'}
        </p>
        <Button type="submit" className="mt-4">
          Suggest this lock
        </Button>
      </fieldset>
      <ActionNote {...action} className="mt-3" />
    </form>
  )
}

type ProposalsProps = { council: Address; account: Address; proposals: Proposal[]; now: number | undefined; onChange: () => Promise<void> }

function Proposals({ council, account, proposals, now, onChange }: ProposalsProps) {
  const action = useAction()
  const { agreeToLock } = useCouncilWrites(council)
  const amounts = usePrivateAmounts(proposals.map(({ amount }) => ({ handle: amount, contract: council })), council)
  if (proposals.length === 0) return null

  const agree = (id: bigint) =>
    action.run('Agreed. The lock is announced, and anyone can start it two rounds from now.', async (stage) => {
      await agreeToLock(id, stage)
      await onChange()
    })
  const state = (p: Proposal) => {
    if (p.done) return 'Announced'
    if (now === undefined) return ''
    if (now >= p.expiresAt) return 'Ran out'
    if (isAddressEqual(p.proposer, account)) return `Waiting for another member, ${clock(p.expiresAt - now)} left`
    return undefined
  }
  return (
    <div className="mt-8">
      <h3 className="font-semibold">Suggested locks</h3>
      <ul className="mt-2 divide-y divide-ink/15">
        {proposals.map((p) => {
          const amount = amounts.show(p.amount)
          return (
            <li key={String(p.id)} className="flex min-h-15 flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2">
              <span className="flex min-w-28 text-xl font-semibold">{amount === 'Hidden' ? <Hidden /> : amount}</span>
              {state(p) ?? (
                <Button disabled={action.busy || !amounts.unlocked} onClick={() => void agree(p.id)}>
                  Agree to this lock
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      {!amounts.unlocked && (
        <Button look="quiet" className="mt-3" disabled={!amounts.canUnlock} onClick={amounts.unlock}>
          {amounts.isUnlocking ? 'Sign in your wallet…' : 'Show the amounts'}
        </Button>
      )}
      <ActionNote {...action} className="mt-3" />
    </div>
  )
}

type TotalsProps = { council: Address; round: PastRound; shared: boolean | undefined; minCrowd: number; onChange: () => Promise<void> }

function Totals({ council, round, shared, minCrowd, onChange }: TotalsProps) {
  const action = useAction()
  const { shareTotals } = useCouncilWrites(council)
  const share = () =>
    action.run('The three of you can read them now.', async (stage) => {
      await shareTotals(round.id, stage)
      await onChange()
    })
  return (
    <div>
      <h3 className="font-semibold">Round {String(round.id + 1n)} totals, for the council only until they are published</h3>
      {shared ? (
        <PrivateAmounts
          unlockLabel="Show the totals"
          rows={[
            { label: 'Requested', handle: round.requested, contract: FUND },
            { label: 'Net allocation', handle: round.paid, contract: FUND },
            { label: 'Cash left after the close', handle: round.cashAfter, contract: FUND },
          ]}
        />
      ) : (
        <Button look="quiet" className="mt-4" disabled={action.busy || shared === undefined} onClick={() => void share()}>
          Open them to the council
        </Button>
      )}
      <ActionNote {...action} className="mt-3" />
      <p className="mt-3 max-w-[52ch] text-ink/80">
        Withdrawal totals read zero when fewer than {minCrowd} wallets withdrew. Cash reads zero when fewer than {minCrowd}{' '}
        deposited. Otherwise a total could be one person's amount.
      </p>
    </div>
  )
}
