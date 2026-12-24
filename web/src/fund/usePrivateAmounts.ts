import { useDecryptValues, useGrantPermit, useHasPermit } from '@zama-fhe/react-sdk'
import type { Hex } from 'viem'
import { FUND, PRIVATE_USDC } from '../config'
import { formatUsdc } from './amount'

const SCOPE = [FUND, PRIVATE_USDC]

export type PrivateAmount = { handle: Hex | undefined; contract: Hex }

/** Decrypts amounts this wallet is allowed to read, once the person has signed for it. */
export function usePrivateAmounts(amounts: PrivateAmount[]) {
  const permit = useHasPermit({ contractAddresses: SCOPE })
  const grant = useGrantPermit()
  const inputs = amounts.flatMap(({ handle, contract }) =>
    handle ? [{ encryptedValue: handle, contractAddress: contract }] : [],
  )
  const unlocked = permit.data === true
  const values = useDecryptValues(inputs, { enabled: unlocked && inputs.length > 0 })

  const show = (handle: Hex | undefined) => {
    if (!handle) return '0.00'
    if (!unlocked) return 'Hidden'
    const value = values.data?.[handle]
    if (typeof value === 'bigint') return formatUsdc(value)
    return values.isError ? 'Unavailable' : 'Reading…'
  }
  return {
    show,
    unlocked,
    canUnlock: !grant.isPending && !permit.isLoading,
    isUnlocking: grant.isPending,
    unlock: () => grant.mutate(SCOPE),
    failedToRead: values.isError,
    readAgain: () => void values.refetch(),
    error: grant.error ?? values.error,
  }
}
