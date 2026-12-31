import { useRef, useState, type FormEvent } from 'react'
import { formatUsdc, parseUsdc } from '../fund/amount'
import { useAction } from '../fund/useAction'
import { useFundWrites } from '../fund/useFundWrites'
import { cn } from '../lib/utils'
import { companyOf } from '../fund/company'
import { ActionNote } from './ActionNote'
import { Button } from './Button'
import { Choice } from './Choice'

type Direction = 'deposit' | 'withdraw'
/** MAX_DEPOSIT in Parivault.sol. A larger deposit would go through on chain but move nothing. */
const MAX_DEPOSIT = 1n << 37n
const COPY = {
  deposit: { tab: 'Deposit', submit: 'Deposit', done: 'Your move is confirmed. Show your private amounts to check the deposit.' },
  withdraw: {
    tab: 'Withdraw',
    submit: 'Request withdrawal',
    done: 'Your move is confirmed. Now wait for the round to close, then collect your payout.',
  },
} as const
const DIRECTIONS = (['deposit', 'withdraw'] as const).map((value) => ({ value, label: COPY[value].tab }))

/** `over` means the time of this round is up. The contract takes no more moves until somebody closes it. */
export function MoveForm({ over, others, minCrowd, onMoved }: { over: boolean; others: number; minCrowd: number; onMoved: () => Promise<void> }) {
  const company = companyOf(others, minCrowd)
  const [direction, setDirection] = useState<Direction>('deposit')
  const [text, setText] = useState('')
  const [problem, setProblem] = useState<string>()
  const field = useRef<HTMLInputElement>(null)
  const action = useAction()
  const { move } = useFundWrites()

  const send = (deposit: bigint, withdraw: bigint, done: string) =>
    action.run(done, async (stage) => {
      await move(deposit, withdraw, stage)
      setText('')
      await onMoved()
    })

  /** Going to the field also has a screen reader read what is wrong with it. */
  const refuse = (why: string) => {
    setProblem(why)
    field.current?.focus()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const amount = parseUsdc(text)
    if (!amount.ok) return refuse(amount.reason)
    const isDeposit = direction === 'deposit'
    if (isDeposit && amount.units > MAX_DEPOSIT) return refuse(`One deposit can be at most ${formatUsdc(MAX_DEPOSIT)} USDC. Split it into several.`)
    setProblem(undefined)
    void send(isDeposit ? amount.units : 0n, isDeposit ? 0n : amount.units, COPY[direction].done)
  }

  return (
    <section aria-labelledby="move">
      <h2 id="move" className="text-2xl">
        Make a move
      </h2>
      <form onSubmit={submit} noValidate className="mt-5 max-w-md">
        {over && <p className="mb-5 rounded-2xl bg-sky p-4 font-medium">The time of this round is up. Close it above, then make your move in the next one.</p>}
        <fieldset disabled={action.busy || over} className={cn(over && 'opacity-60')}>
          <Choice name="direction" legend="Direction" options={DIRECTIONS} value={direction} onChange={(next) => { setDirection(next); setProblem(undefined) }} />
          <label htmlFor="amount" className="mt-5 block font-semibold">
            Amount in USDC
          </label>
          <input
            ref={field}
            id="amount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="250.00"
            value={text}
            onChange={(event) => setText(event.target.value)}
            aria-invalid={problem !== undefined}
            aria-describedby="amount-note"
            className="mt-1.5 w-full rounded-2xl border border-ink/35 bg-white px-4 py-3 text-2xl font-semibold placeholder:font-normal placeholder:text-ink/45"
          />
          <p id="amount-note" className={cn('mt-1.5 text-[0.95rem]', problem ? 'font-medium text-alert' : 'text-ink/80')}>
            {problem ??
              (direction === 'deposit'
                ? 'If your wallet holds less than this, nothing moves.'
                : 'Your request is capped at your position. A short round can pay less.')}
          </p>
          {!over && (
            <div className="mt-5 rounded-2xl bg-haze p-4">
              <h3 className="font-semibold">{company.title}</h3>
              <p className="mt-1 text-[0.95rem] text-ink/85">{company.text}</p>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <Button type="submit">{COPY[direction].submit}</Button>
            <Button look="quiet" onClick={() => { setProblem(undefined); void send(0n, 0n, 'Blank move sent. No money moved.') }}>
              Send a blank move
            </Button>
          </div>
        </fieldset>
      </form>
      <ActionNote {...action} className="mt-3" />
      <p className="mt-2 max-w-[52ch] text-ink/80">
        A blank move requests no new transfer. It uses the same encrypted call as a withdrawal, so
        people who are leaving stand out less.
      </p>
    </section>
  )
}
