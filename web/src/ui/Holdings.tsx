import type { Hex } from 'viem'
import { FUND, PRIVATE_USDC } from '../config'
import type { useHolder } from '../fund/useFund'
import { useAction } from '../fund/useAction'
import { useFundWrites } from '../fund/useFundWrites'
import { ActionNote } from './ActionNote'
import { Button } from './Button'
import { PrivateAmounts } from './PrivateAmounts'

type Props = { holder: ReturnType<typeof useHolder>; walletHandle: Hex | undefined; onChange: () => Promise<void> }

/** Amounts only this wallet can read. Nothing is decrypted until the person asks. */
export function Holdings({ holder, walletHandle, onChange }: Props) {
  const action = useAction()
  const { collect } = useFundWrites()

  const rows = [
    { label: 'In the fund', handle: holder.position, contract: FUND },
    { label: holder.payoutReady ? 'Withdrawal ready to collect' : 'Waiting to withdraw', handle: holder.requested, contract: FUND },
    { label: 'Last payout', handle: holder.lastPayout, contract: FUND },
    { label: 'Private USDC in your wallet', handle: walletHandle, contract: PRIVATE_USDC },
  ]
  const collectPayout = () =>
    action.run('Payout collected. It is in your private USDC.', async (stage) => {
      await collect(stage)
      await onChange()
    })

  return (
    <section aria-labelledby="holdings">
      <h2 id="holdings" className="text-2xl">
        What you have
      </h2>
      <PrivateAmounts rows={rows} unlockLabel="Show my amounts">
        {holder.payoutReady && (
          <Button disabled={action.busy} onClick={collectPayout}>
            Collect payout
          </Button>
        )}
      </PrivateAmounts>
      <ActionNote {...action} className="mt-3" />
      <p className="mt-1 max-w-[48ch] text-ink/80">
        Showing them takes one free signature. Only this wallet can read these amounts, not the fund manager.
      </p>
    </section>
  )
}
