/** Prints the addresses of the three test wallets, one per line. `contracts/deploy.ps1` makes them the council. */
import { reason, unlock } from './terminal.ts'
import { threeAccounts } from './wallets.ts'

const name = process.argv[2] ?? ''
if (!/^[\w-]+$/.test(name)) throw new Error('Give the wallet name.')
await unlock(name).then(
  (key) => { for (const { address } of threeAccounts(key)) console.log(address) },
  (error) => { console.error(reason(error)); process.exitCode = 1 },
)
