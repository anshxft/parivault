import { useMutation } from '@tanstack/react-query'
import { useZamaSDK } from '@zama-fhe/react-sdk'
import type { Hex } from 'viem'
import { inTime } from '../lib/patience'

/** Zama usually takes five to fifteen seconds. After this the page says that there is no answer, and offers to ask again. */
export const ZAMA_PATIENCE_MS = 40_000

/** Asks Zama for numbers that the contract has opened to everyone, and does not wait for ever. */
export function useOpened() {
  const sdk = useZamaSDK()
  return useMutation({ mutationFn: (handles: Hex[]) => inTime(sdk.decryption.decryptPublicValues(handles), ZAMA_PATIENCE_MS, 'Zama') })
}
