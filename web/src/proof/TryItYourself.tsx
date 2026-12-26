import { EXPLORER } from '../addresses'

const DEPOSIT = '0xe2c4eaf4e6bb1690c4777923fdb89d6aa4a22e53dee35891699d586f68a69914'
const CLOSE = '0x7b8f0ed12242f1d78ca8014ecee3e30a97ecb2e7fd23b1a1c4fd7e027c32f0b4'
const SHOWN = [
  {
    title: 'A deposit you cannot read',
    body: 'This transaction put money into an older version of the fund. Open it and look for the amount. The chain only has two encrypted values and a proof.',
    link: { href: `${EXPLORER}/tx/${DEPOSIT}`, label: 'Open the deposit' },
  },
  {
    title: 'A round anyone could close',
    body: 'Also from an earlier version. Closing sets one proportional share for everybody, on encrypted totals, in a single transaction.',
    link: { href: `${EXPLORER}/tx/${CLOSE}`, label: 'Open the close' },
  },
]
const LIMITS = [
  'Nobody outside the project has audited the contract.',
  'It runs on a testnet with play money. The public run was played by one person with three wallets.',
  'One person holds all three council keys on testnet, so the rule of two is tested and the power is not spread.',
  'Zama runs the encryption service. If it stops, amounts cannot be read or moved until it returns.',
  'The chain shows which wallets moved and when. Only the amounts and directions are hidden.',
  'The slow assets are time locks with play money. No real loan or bond stands behind them.',
]

/** Two real transactions to look at, and what this page cannot prove. */
export function TryItYourself() {
  return (
    <div className="mt-24 grid gap-x-16 gap-y-16 md:mt-32 md:grid-cols-2">
      <section aria-labelledby="transactions">
        <h2 id="transactions" className="text-3xl">
          Earlier deployments
        </h2>
        {SHOWN.map(({ title, body, link }) => (
          <div key={title} className="mt-8">
            <h3 className="text-xl font-semibold">{title}</h3>
            <p className="mt-2 max-w-[52ch] leading-relaxed text-ink/90">{body}</p>
            <a href={link.href} className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              {link.label}
            </a>
          </div>
        ))}
      </section>
      <section aria-labelledby="limits">
        <h2 id="limits" className="text-3xl">
          What this does not prove
        </h2>
        <ul className="mt-8 grid list-disc gap-4 pl-5 marker:text-cobalt">
          {LIMITS.map((limit) => (
            <li key={limit} className="max-w-[52ch] pl-1 leading-relaxed text-ink/90">
              {limit}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
