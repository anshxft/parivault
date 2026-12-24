import { parseArgs } from 'node:util'
import { getAddress, isAddress, type Address } from 'viem'

export const LIVE_FUND: Address = '0xdE03727BeE1e94451dD5C4189350645292cbD4fa'
const LIVE_BLOCK = 150145208
export const PUBLIC_RPC = 'https://bsc-testnet-rpc.publicnode.com'

export const HELP = `Does the fund's routine work: returns matured locks, closes finished rounds and opens old totals.
Without --send it only prints what is due.

  --send              Send the transactions. Asks for the wallet password once.
  --account <name>    Wallet made with "cast wallet import" (needed with --send)
  --pay-holders       Also pay every wallet that is waiting. Costs one transaction each.
  --watch             Keep running and look again every minute
  --patience <min>    How long a finished round waits for enough wallets (default 60)
  --fund <address>    Fund to look after (default: the live one)
  --from-block <n>    Block the fund was deployed in
  --rpc <url>         BNB testnet endpoint`

export type Options = {
  send: boolean
  account?: string
  payHolders: boolean
  watch: boolean
  patience: number
  fund: Address
  fromBlock: bigint
  rpc: string
}

export function readOptions(args: string[]): Options | 'help' {
  const { values } = parseArgs({
    args,
    options: {
      send: { type: 'boolean', default: false },
      account: { type: 'string' },
      'pay-holders': { type: 'boolean', default: false },
      watch: { type: 'boolean', default: false },
      patience: { type: 'string', default: '60' },
      fund: { type: 'string', default: LIVE_FUND },
      'from-block': { type: 'string', default: String(LIVE_BLOCK) },
      rpc: { type: 'string', default: PUBLIC_RPC },
      help: { type: 'boolean', default: false },
    },
  })
  if (values.help) return 'help'
  if (!isAddress(values.fund)) throw new Error('--fund is not an address.')
  if (values.send && !values.account) throw new Error('--send needs --account <name>.')
  // The name becomes part of a file path.
  if (values.account && !/^[\w-]+$/.test(values.account)) throw new Error('--account may use letters, digits, - and _ only.')
  return {
    send: values.send,
    account: values.account,
    payHolders: values['pay-holders'],
    watch: values.watch,
    patience: wholeNumber('--patience', values.patience) * 60,
    fund: getAddress(values.fund),
    fromBlock: BigInt(wholeNumber('--from-block', values['from-block'])),
    rpc: values.rpc,
  }
}

function wholeNumber(name: string, text: string): number {
  if (!/^\d+$/.test(text)) throw new Error(`${name} must be a whole number.`)
  return Number(text)
}
