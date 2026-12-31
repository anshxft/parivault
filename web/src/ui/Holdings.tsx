import { useState } from 'react'
import type { Hex } from 'viem'
import { FUND, PRIVATE_USDC } from '../config'
import type { useHolder } from '../fund/useFund'
import { money, share } from '../lib/money'
import { useAction } from '../fund/useAction'
import { useFundWrites } from '../fund/useFundWrites'
import { usePrivateAmounts } from '../fund/usePrivateAmounts'
import { clock } from '../lib/clock'
import { ActionNote } from './ActionNote'
import { Button } from './Button'
import { Journey } from './Journey'
import { PrivateAmounts } from './PrivateAmounts'

type Props = {
  holder: ReturnType<typeof useHolder>
  walletHandle: Hex | undefined
  /** Seconds until this round may close. Missing while the time of the chain is not known. */
  closesIn: number | undefined
  onChange: () => Promise<void>
}

/** Amounts only this wallet can read. Nothing is decrypted until the person asks. */
export function Holdings({ holder, walletHandle, closesIn, onChange }: Props) {
  const action = useAction()
  const { collect } = useFundWrites()

  const rows = [
    { label: 'In the fund', handle: holder.position, contract: FUND },
    { label: holder.payoutReady ? 'Asked for in a closed round' : 'Waiting to withdraw', handle: holder.requested, contract: FUND },
    { label: 'Last payout', handle: holder.lastPayout, contract: FUND },
    { label: 'Private USDC in your wallet', handle: walletHandle, contract: PRIVATE_USDC },
  ]
  const amounts = usePrivateAmounts(rows)
  // Settling clears the request, so what was asked for is remembered here, on this page only.
  const [asked, setAsked] = useState<{ amount: bigint; before: Hex | undefined }>()
  const collectPayout = () => {
    const amount = amounts.valueOf(holder.requested)
    return action.run('Collected. The payout is in your private USDC, and any unpaid part is back in the fund.', async (stage) => {
      await collect(stage)
      setAsked(amount ? { amount, before: holder.lastPayout } : undefined)
      await onChange()
    })
  }
  const paid = asked && holder.lastPayout !== asked.before ? amounts.valueOf(holder.lastPayout) : undefined

  return (
    <section aria-labelledby="holdings">
      <h2 id="holdings" className="text-2xl">
        What you have
      </h2>
      <PrivateAmounts rows={rows} unlockLabel="Show my amounts" />
      {(holder.movedThisRound || holder.payoutReady) && (
        <div className="mt-6 rounded-2xl bg-sky p-5">
          <p className="font-semibold">{holder.payoutReady ? 'You can collect now' : closesIn === undefined || closesIn > 0 ? 'Waiting for the round to close' : 'The time is up, and the round has to be closed'}</p>
          <p className="mt-1 max-w-[46ch] text-ink/85">
            {holder.payoutReady
              ? 'Your round has closed. Collect to get your share of what you asked for. Everyone in the round gets the same share.'
              : closesIn === undefined
                ? 'Your move is in this round. If you asked to withdraw, you can collect once it has closed.'
              : closesIn > 0
                ? `Your move is in this round, which can close in ${clock(closesIn)}. If you asked to withdraw, you can collect after that.`
                : 'Anyone can do it, also you, at the top of this page. If you asked to withdraw, you can collect right after.'}
          </p>
          <Journey steps={['Sent', 'Round closes', 'Collect', 'In your wallet']} at={holder.payoutReady ? 2 : 1} />
          {holder.payoutReady && (
            <Button className="mt-4" disabled={action.busy} onClick={() => void collectPayout()}>
              Collect payout
            </Button>
          )}
        </div>
      )}
      <ActionNote {...action} className="mt-3" />
      {asked && paid !== undefined && (
        <p className="font-semibold">
          You were paid {money(paid)} of {money(asked.amount)}, a share of {share(paid, asked.amount)}. Only you can
          see this.
        </p>
      )}
      <p className="mt-3 max-w-[48ch] text-ink/80">
        Showing them takes one free signature. Only this wallet can read these amounts, not the council. Interest and earned
        exit costs are added when you next move or collect.
      </p>
    </section>
  )
}
