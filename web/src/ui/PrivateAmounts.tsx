import { explain } from '../fund/errors'
import { usePrivateAmounts, type PrivateAmount } from '../fund/usePrivateAmounts'
import { Amount } from './Amount'
import { Button } from './Button'
import { Hidden } from './Hidden'

type Props = { rows: (PrivateAmount & { label: string })[]; unlockLabel: string }


/** Encrypted amounts with a button to read them. */
export function PrivateAmounts({ rows, unlockLabel }: Props) {
  const amounts = usePrivateAmounts(rows)
  const shown = (handle: PrivateAmount['handle']) => {
    const units = amounts.valueOf(handle)
    if (units !== undefined) return <Amount units={units} />
    const text = amounts.show(handle)
    return text === 'Hidden' ? <Hidden /> : text
  }
  return (
    <>
      <dl className="mt-4 divide-y divide-ink/15">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
            <dt>{row.label}</dt>
            <dd className="ml-auto min-w-28 break-all text-right text-xl font-semibold tabular-nums">{shown(row.handle)}</dd>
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
      </div>
      {amounts.error && <p className="mt-3 font-medium text-alert">{explain(amounts.error)}</p>}
    </>
  )
}
