import { useEffect } from 'react'
import { useZamaSDK } from '@zama-fhe/react-sdk'
import type { Address } from 'viem'
import { FUND } from '../config'

let warmed = false

/**
 * The first encryption downloads about 50 MB of public keys. Encrypting a throwaway zero as soon as a
 * wallet connects moves that wait behind the setup steps. The result is dropped and never sent on chain.
 */
export function useWarmEncryption(account: Address) {
  const sdk = useZamaSDK()
  useEffect(() => {
    if (warmed) return
    warmed = true
    sdk
      .encrypt({ values: [{ value: 0n, type: 'euint64' }], contractAddress: FUND, userAddress: account })
      .catch(() => {
        warmed = false // The real move will load the keys itself and report any failure.
      })
  }, [sdk, account])
}
