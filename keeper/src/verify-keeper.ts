import { isAddressEqual, parseEventLogs, type Address, type Hash } from 'viem'
import { fundAbi } from '../../web/src/fund/abi.ts'
import type { Receipt } from './verify-story.ts'

/** evidence/keeper-run.json: the first job a keeper with a wallet of its own did on BNB testnet. */
export type KeeperFile = {
  chainId: number
  fund: Address
  keeper: Address
  job: { do: 'openTotals'; round: number; hash: Hash; block: number; gasUsed: number }
}

/** What is wrong with the file, held against the receipt and the council. It must be this wallet, this fund and this round. */
export function problemsWithKeeper({ chainId, fund, keeper, job }: KeeperFile, liveFund: Address, council: readonly Address[], receipt: Receipt): string[] {
  const published = parseEventLogs({ abi: fundAbi, eventName: 'EpochDisclosed', logs: receipt.logs })
    .some((log) => isAddressEqual(log.address, liveFund) && Number(log.args.epoch) === job.round - 1)
  return [
    chainId !== 97 && 'is not from BNB testnet',
    !isAddressEqual(fund, liveFund) && 'is about another fund',
    council.some((member) => isAddressEqual(member, keeper)) && 'names a wallet of the council, which the keeper must not be',
    receipt.status !== 'success' && 'names a transaction that failed',
    Number(receipt.blockNumber) !== job.block && 'names another block',
    Number(receipt.gasUsed) !== job.gasUsed && 'names other gas',
    !isAddressEqual(receipt.from, keeper) && 'names a transaction of another wallet',
    (!receipt.to || !isAddressEqual(receipt.to, liveFund)) && 'names a transaction to another contract',
    !published && `names a transaction that did not publish round ${job.round}`,
  ].filter((problem) => problem !== false).map((problem) => `keeper-run.json ${problem}.`)
}
