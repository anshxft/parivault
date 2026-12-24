import { EXPLORER } from '../addresses'
import type { ActionState, Step } from '../fund/useAction'
import { cn } from '../lib/utils'

const LABELS: Record<Step, string> = { encrypt: 'Encrypt', confirm: 'Confirm', chain: 'On chain' }

/** Where an action is: the steps it goes through while it runs, then what came of it. */
export function ActionNote({ stage, step, path, error, done, tx, className }: ActionState & { className?: string }) {
  const at = step ? path.indexOf(step) : -1
  return (
    <div className={className}>
      {stage && at >= 0 && (
        <ol className="mb-2 flex max-w-md gap-2" aria-hidden="true">
          {path.map((name, i) => (
            <li key={name} className={cn('flex-1 border-t-[3px] pt-1.5 text-[0.95rem] font-semibold', i <= at ? 'border-current' : 'border-current/25 opacity-60')}>
              {LABELS[name]}
              {i < at && ' ✓'}
            </li>
          ))}
        </ol>
      )}
      <p role="status" className={cn('min-h-6 text-[0.95rem]', error && 'font-medium text-alert in-[.on-dark]:text-paper', done && 'font-medium')}>
        {error ?? done ?? (stage && `${stage}…`)}
        {tx && (
          <>
            {' '}
            <a target="_blank" rel="noopener noreferrer" href={`${EXPLORER}/tx/${tx}`} className="font-semibold underline underline-offset-4">View latest transaction on BscScan</a>
          </>
        )}
      </p>
      {stage && step === 'encrypt' && (
        <p className="text-[0.95rem] opacity-80">
          Your amount never leaves this browser unencrypted. The first time can take a minute, while Zama's public keys
          download.
        </p>
      )}
    </div>
  )
}
