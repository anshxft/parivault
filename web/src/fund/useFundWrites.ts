import { useEncrypt } from '@zama-fhe/react-sdk'
import { useAccount } from 'wagmi'
import { erc20Abi, parseAbi } from 'viem'
import { FUND, PRIVATE_USDC, PUBLIC_USDC } from '../config'
import { fundAbi } from './abi'
import { PlainError, useSend, type Stage } from './useSend'

const fund = { address: FUND, abi: fundAbi } as const
const mintAbi = parseAbi(['function mint(address to, uint256 amount)'])
const privateAbi = parseAbi([
  'function wrap(address to, uint256 amount) returns (bytes32)',
  'function setOperator(address operator, uint48 until)',
])

export function useFundWrites() {
  const { address } = useAccount()
  const send = useSend()
  const { mutateAsync: encrypt } = useEncrypt()

  const self = () => {
    if (!address) throw new PlainError('Connect a wallet first.')
    return address
  }

  /** A deposit, a withdrawal and a blank move all send two encrypted amounts through the same call. */
  const move = async (deposit: bigint, withdraw: bigint, stage: Stage) => {
    const userAddress = self()
    stage('Encrypting both amounts in your browser')
    const { encryptedValues, inputProof } = await encrypt({
      values: [
        { value: deposit, type: 'euint64' },
        { value: withdraw, type: 'euint64' },
      ],
      contractAddress: FUND,
      userAddress,
    })
    const args = [encryptedValues[0]!, encryptedValues[1]!, inputProof]
    await send({ ...fund, functionName: 'move', args }, 'Confirm the move in your wallet', stage)
  }

  const closeRound = (stage: Stage) => send({ ...fund, functionName: 'seal' }, 'Confirm in your wallet', stage)

  const collect = (stage: Stage) =>
    send({ ...fund, functionName: 'settle', args: [self()] }, 'Confirm in your wallet', stage)

  /** Manager only. The contract locks at most the cash that was there when the last round closed. */
  const lock = async (amount: bigint, stage: Stage) => {
    const userAddress = self()
    stage('Encrypting the amount in your browser')
    const { encryptedValues, inputProof } = await encrypt({
      values: [{ value: amount, type: 'euint64' }],
      contractAddress: FUND,
      userAddress,
    })
    const args = [encryptedValues[0]!, inputProof]
    await send({ ...fund, functionName: 'lockTranche', args }, 'Confirm the lock in your wallet', stage)
  }

  const unlock = (id: bigint, stage: Stage) =>
    send({ ...fund, functionName: 'returnTranche', args: [id] }, 'Confirm in your wallet', stage)

  const publish = (round: bigint, stage: Stage) =>
    send({ ...fund, functionName: 'disclose', args: [round] }, 'Confirm in your wallet', stage)

  const mint = (amount: bigint, stage: Stage) =>
    send(
      { address: PUBLIC_USDC, abi: mintAbi, functionName: 'mint', args: [self(), amount] },
      'Confirm in your wallet',
      stage,
    )

  const makePrivate = async (amount: bigint, stage: Stage) => {
    await send(
      { address: PUBLIC_USDC, abi: erc20Abi, functionName: 'approve', args: [PRIVATE_USDC, amount] },
      'Confirm the approval in your wallet (1 of 2)',
      stage,
    )
    await send(
      { address: PRIVATE_USDC, abi: privateAbi, functionName: 'wrap', args: [self(), amount] },
      'Confirm the conversion in your wallet (2 of 2)',
      stage,
    )
  }

  const allowFund = (seconds: number, stage: Stage) =>
    send(
      {
        address: PRIVATE_USDC,
        abi: privateAbi,
        functionName: 'setOperator',
        args: [FUND, Math.floor(Date.now() / 1000) + seconds],
      },
      'Confirm the permission in your wallet',
      stage,
    )

  return { move, closeRound, collect, lock, unlock, publish, mint, makePrivate, allowFund }
}
