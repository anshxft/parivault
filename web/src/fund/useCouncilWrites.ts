import { useEncrypt } from '@zama-fhe/react-sdk'
import { useAccount } from 'wagmi'
import type { Address } from 'viem'
import { councilAbi } from './abi'
import type { Stage } from './useAction'
import { PlainError, useSend } from './useSend'

export function useCouncilWrites(address: Address) {
  const { address: userAddress } = useAccount()
  const send = useSend()
  const { mutateAsync: encrypt } = useEncrypt()
  const council = { address, abi: councilAbi } as const

  /** The fund locks at most the cash of the last close, less its reserve. */
  const suggestLock = async (amount: bigint, stage: Stage) => {
    if (!userAddress) throw new PlainError('Connect a wallet first.')
    stage('Encrypting the amount in your browser', 'encrypt')
    const { encryptedValues, inputProof } = await encrypt({
      values: [{ value: amount, type: 'euint64' }],
      contractAddress: address,
      userAddress,
    })
    const args = [encryptedValues[0]!, inputProof]
    await send({ ...council, functionName: 'proposeLock', args }, 'Confirm the suggestion in your wallet', stage)
  }
  const agreeToLock = (id: bigint, stage: Stage) =>
    send({ ...council, functionName: 'approveLock', args: [id] }, 'Confirm that you agree in your wallet', stage)
  const shareTotals = (round: bigint, stage: Stage) =>
    send({ ...council, functionName: 'shareTotals', args: [round] }, 'Confirm in your wallet', stage)

  return { suggestLock, agreeToLock, shareTotals }
}
