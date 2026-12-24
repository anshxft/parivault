import { parseArgs } from 'node:util'
import { getAddress, isAddress, type Address } from 'viem'

export const LIVE_FUND: Address = '0x633a07ba296Ae35699914A2fb9f289c1DfFA3B83'
export const LIVE_BLOCK = 150366644
/** Zama's test token, and the public play USDC behind it. */
export const PRIVATE_USDC: Address = '0xbD875FBC6048461f703691793049Da082CeF9e78'
export const PUBLIC_USDC: Address = '0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC'
export const PUBLIC_RPC = 'https://bsc-testnet-rpc.publicnode.com'
/** BNB Chain's own. It answers no log queries, which only --pay-holders needs. */
export const BACKUP_RPC = 'https://data-seed-prebsc-1-s1.bnbchain.org:8545'

export const HELP = `Does the fund's routine work: returns matured locks, closes finished rounds and opens old totals.
Without --send it only prints what is due.

  --send              Send the transactions. Asks for the wallet password once.
  --account <name>    Wallet made with "cast wallet import" (needed with --send)
  --pay-holders       Also pay every wallet that is waiting. Costs one transaction each.
  --wait <minutes>    Without --watch: stay this long at most if the next job is due before that
  --watch             Keep running and look again every minute
  --health <port>     With --watch: answer GET /health on this port, or on host:port (default host 127.0.0.1)
  --log json          One JSON object per line instead of plain text
  --password-file <f> Read the wallet password from a file, for a machine nobody sits at
  --fund <address>    Fund to look after (default: the live one)
  --from-block <n>    Block the fund was deployed in
  --rpc <url>         BNB testnet endpoint. Give it more than once to have others to fall back on
                      (default: two public ones)`

export type Options = {
  send: boolean
  account?: string
  payHolders: boolean
  watch: boolean
  waitMinutes: number
  health?: { host: string; port: number }
  jsonLog: boolean
  passwordFile?: string
  fund: Address
  fromBlock: bigint
  rpcs: string[]
}

export function readOptions(args: string[]): Options | 'help' {
  const { values } = parseArgs({
    args,
    options: {
      send: { type: 'boolean', default: false },
      account: { type: 'string' },
      'pay-holders': { type: 'boolean', default: false },
      watch: { type: 'boolean', default: false },
      wait: { type: 'string', default: '0' },
      health: { type: 'string' },
      log: { type: 'string', default: 'text' },
      'password-file': { type: 'string' },
      fund: { type: 'string', default: LIVE_FUND },
      'from-block': { type: 'string', default: String(LIVE_BLOCK) },
      rpc: { type: 'string', multiple: true, default: [PUBLIC_RPC, BACKUP_RPC] },
      help: { type: 'boolean', default: false },
    },
  })
  if (values.help) return 'help'
  if (!isAddress(values.fund)) throw new Error('--fund is not an address.')
  if (values.send && !values.account) throw new Error('--send needs --account <name>.')
  // The name becomes part of a file path.
  if (values.account && !/^[\w-]+$/.test(values.account)) throw new Error('--account may use letters, digits, - and _ only.')
  const waitMinutes = wholeNumber('--wait', values.wait)
  if (waitMinutes > 0 && values.watch) throw new Error('--wait is for a single run. --watch stays anyway.')
  if (values.health && !values.watch) throw new Error('--health needs --watch.')
  if (values.log !== 'text' && values.log !== 'json') throw new Error('--log is text or json.')
  return {
    send: values.send,
    account: values.account,
    payHolders: values['pay-holders'],
    watch: values.watch,
    waitMinutes,
    health: values.health ? listenOn(values.health) : undefined,
    jsonLog: values.log === 'json',
    passwordFile: values['password-file'],
    fund: getAddress(values.fund),
    fromBlock: BigInt(wholeNumber('--from-block', values['from-block'])),
    rpcs: values.rpc,
  }
}

function listenOn(text: string) {
  const [, host = '127.0.0.1', digits] = /^(?:([\w.-]+):)?(\d{1,5})$/.exec(text) ?? []
  const port = Number(digits)
  if (!digits || port < 1 || port > 65_535) throw new Error('--health must be a port or host:port.')
  return { host, port }
}

function wholeNumber(name: string, text: string): number {
  if (!/^\d+$/.test(text)) throw new Error(`${name} must be a whole number.`)
  return Number(text)
}
