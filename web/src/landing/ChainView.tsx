import { EXPLORER } from '../addresses'
import { cn } from '../lib/utils'
import { Choice } from '../ui/Choice'
import { MOVES, type useChainMove } from './useChainMove'

const REAL_MOVE = `${EXPLORER}/tx/0xe2c4eaf4e6bb1690c4777923fdb89d6aa4a22e53dee35891699d586f68a69914`

export function MoveControls({ move, setMove, amount, setAmount }: ReturnType<typeof useChainMove>) {
  const sent = move === 'blank' ? 0 : amount
  return (
    <>
      <Choice name="chain-move" legend="Your move" options={MOVES} value={move} onChange={setMove} />
      <label className={cn('mt-5 block transition-opacity', move === 'blank' && 'opacity-50')}>
        <span className="flex items-baseline justify-between font-semibold">
          Amount <output className="text-2xl">{sent.toLocaleString('en-US')} USDC</output>
        </span>
        <input
          type="range"
          min={10}
          max={1000}
          step={10}
          value={amount}
          disabled={move === 'blank'}
          onChange={(event) => setAmount(Number(event.target.value))}
          className="mt-1 h-11 w-full cursor-pointer accent-emerald disabled:cursor-not-allowed"
        />
      </label>
    </>
  )
}

export function ChainRecord({ sealed }: { sealed: string[] }) {
  return (
    <div className="on-dark min-w-0 bg-night px-5 pt-4 pb-3 text-paper sm:px-7">
      <h4 className="font-semibold">What everyone else sees</h4>
      <dl className="mt-1.5 grid gap-y-1.5">
        <Row name="Wallet" value="0x7a3c…e19b moved" />
        <Row name="Deposit" value={sealed[0]!} sealed />
        <Row name="Withdrawal" value={sealed[1]!} sealed />
      </dl>
      <p className="mt-1 text-[0.95rem] text-paper/80">
        Made-up values.{' '}
        <a href={REAL_MOVE} className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-white">
          See a real move on BNB testnet
        </a>
      </p>
    </div>
  )
}

function Row({ name, value, sealed = false }: { name: string; value: string; sealed?: boolean }) {
  return (
    <div className="grid grid-cols-[6rem_1fr] items-baseline gap-x-5">
      <dt className="text-paper/75">{name}</dt>
      <dd className={cn('min-w-0 truncate font-semibold', sealed && 'font-mono text-[0.85rem] font-normal text-sage')}>{value}</dd>
    </div>
  )
}
