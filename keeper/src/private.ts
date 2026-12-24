import { memoryStorage, ZamaSDK } from '@zama-fhe/sdk'
import { bscTestnet, node } from '@zama-fhe/sdk/node'
import { createConfig } from '@zama-fhe/sdk/viem'
import type { Address, Hex } from 'viem'
import type { Client, Wallet } from './send.ts'

/** Encryption and decryption for one wallet, through Zama's testnet service. */
export function openPrivacy(client: Client, wallet: Wallet, rpc: string) {
  const sdk = new ZamaSDK(createConfig({
    chains: [{ ...bscTestnet, network: rpc }],
    publicClient: client,
    walletClient: wallet,
    relayers: { [bscTestnet.id]: node() },
    storage: memoryStorage,
    permitStorage: memoryStorage,
  }))
  return {
    /** The amounts and one proof that they were encrypted by this wallet for this contract. */
    encrypt: async (contractAddress: Address, amounts: bigint[]) => {
      const { encryptedValues, inputProof } = await sdk.encrypt({
        values: amounts.map((value) => ({ value, type: 'euint64' as const })),
        contractAddress,
        userAddress: wallet.account.address,
      })
      return [...encryptedValues, inputProof]
    },
    readPublic: async (values: Hex[]) => (await sdk.decryption.decryptPublicValues(values)).clearValues,
    /** Signs, without a transaction, to read an amount that belongs to this wallet. */
    readOwn: async (contractAddress: Address, value: Hex) => {
      await sdk.permits.grantPermit([contractAddress])
      return (await sdk.decryption.decryptValues([{ encryptedValue: value, contractAddress }]))[value]
    },
    close: () => sdk.terminate(),
  }
}
