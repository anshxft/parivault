import { useAction, type Stage } from '../fund/useAction'
import { useFundWrites } from '../fund/useFundWrites'
import type { Readiness } from '../fund/useReadiness'
import { formatUsdc } from '../fund/amount'
import { cn } from '../lib/utils'
import { ActionNote } from './ActionNote'
import { Button } from './Button'

const TEST_AMOUNT = 1_000_000_000n
const PERMISSION_SECONDS = 30 * 24 * 60 * 60

/** Three steps a new wallet needs once. They happen in order, so they are numbered. */
export function WalletSteps({ ready }: { ready: Readiness }) {
  const action = useAction()
  const { mint, makePrivate, allowFund } = useFundWrites()
  const publicUnits = ready.publicUnits ?? 0n

  const steps = [
    {
      done: ready.hasPrivate || publicUnits > 0n,
      label: 'Get 1,000 test USDC',
      detail: 'Free play money on BNB testnet.',
      finished: 'You have test USDC.',
      work: (stage: Stage) => mint(TEST_AMOUNT, stage),
    },
    {
      done: ready.hasPrivate,
      label: `Make ${formatUsdc(publicUnits)} USDC private`,
      detail: 'Approval and wrapping are two transactions. The wrapped amount is public. Later fund moves encrypt the amounts.',
      finished: 'Your test USDC is private.',
      work: (stage: Stage) => makePrivate(publicUnits, stage),
    },
    {
      done: ready.isOperator,
      label: 'Let the fund collect your deposits',
      detail: 'Lasts 30 days. The fund only takes amounts you encrypt and send yourself.',
      finished: 'The fund can collect your deposits.',
      work: (stage: Stage) => allowFund(PERMISSION_SECONDS, stage),
    },
  ]
  const current = steps.findIndex((step) => !step.done)

  return (
    <section aria-labelledby="wallet-steps">
      <h2 id="wallet-steps" className="text-2xl">
        Set up your wallet
      </h2>
      <ol className="mt-5 space-y-5">
        {steps.map((step, i) => (
          <li key={i} className={cn('grid grid-cols-[2rem_1fr] gap-x-3', i > current && 'opacity-55')}>
            <span className="text-xl font-semibold">{step.done ? '✓' : i + 1}</span>
            <div>
              <p className="font-semibold">{step.done ? step.finished : step.label}</p>
              {!step.done && <p className="max-w-[48ch] text-ink/80">{step.detail}</p>}
              {i === current && (
                <Button
                  className="mt-3"
                  disabled={action.busy}
                  onClick={() =>
                    action.run(step.finished, async (stage) => {
                      await step.work(stage)
                      await ready.refresh()
                    })
                  }
                >
                  {step.label}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ol>
      <ActionNote {...action} className="mt-3" />
    </section>
  )
}
