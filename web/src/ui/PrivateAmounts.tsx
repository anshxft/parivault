import type { ReactNode } from 'react'
import { explain } from '../fund/errors'
import { usePrivateAmounts, type PrivateAmount } from '../fund/usePrivateAmounts'
import { Button } from './Button'
import { Hidden } from './Hidden'

type Props = { rows: (PrivateAmount & { label: string })[]; unlockLabel: string; children?: ReactNode }

const shown = (amount: string) => (amount === 'Hidden' ? <Hidden /> : amount)

/** Encrypted amounts with a button to read them. `children` are extra buttons beside it. */
export function PrivateAmounts({ rows, unlockLabel, children }: Props) {
  const amounts = usePrivateAmounts(rows)
  return (
    <>
      <dl className="mt-4 divide-y divide-ink/15">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-6 py-3">
            <dt>{row.label}</dt>
            <dd className="flex min-w-28 justify-end text-xl font-semibold">{shown(amounts.show(row.handle))}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap gap-3">
        {!amounts.unlocked && (
          <Button look="quiet" disabled={!amounts.canUnlock} onClick={amounts.unlock}>
            {amounts.isUnlocking ? 'Sign in your wallet…' : unlockLabel}
          </Button>
        )}
        {amounts.failedToRead && (
          <Button look="quiet" onClick={amounts.readAgain}>
            Read again
          </Button>
        )}
        {children}
      </div>
      {amounts.error && <p className="mt-3 font-medium text-alert">{explain(amounts.error)}</p>}
    </>
  )
}
