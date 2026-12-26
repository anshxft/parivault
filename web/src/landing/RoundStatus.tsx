import { useEffect, useState } from 'react'
import { FUND, IS_DEPLOYED } from '../addresses'
import { cn } from '../lib/utils'

const RPC = import.meta.env.VITE_RPC_URL || 'https://bsc-testnet-rpc.publicnode.com'
const CURRENT_EPOCH = '0x76671808' // currentEpoch()
const AGAIN_MS = 60_000
const PATIENCE_MS = 12_000

type Reading = { round: bigint; at: Date }

/** The live round number, read with one plain request so this page needs no wallet code. It says how fresh the number is. */
export function RoundStatus() {
  const [reading, setReading] = useState<Reading>()
  const [missed, setMissed] = useState(false)
  useEffect(() => {
    if (!IS_DEPLOYED) return
    const stop = new AbortController()
    const read = () => {
      if (document.hidden) return
      // Older iPhones cannot join two signals into one, so the time limit gets a controller of its own.
      const one = new AbortController()
      const giveUp = () => one.abort()
      const late = window.setTimeout(giveUp, PATIENCE_MS)
      stop.signal.addEventListener('abort', giveUp, { once: true })
      readRound(one.signal)
        .then(
          (round) => {
            if (stop.signal.aborted) return
            setReading({ round, at: new Date() })
            setMissed(false)
          },
          () => !stop.signal.aborted && setMissed(true),
        )
        .finally(() => {
          window.clearTimeout(late)
          stop.signal.removeEventListener('abort', giveUp)
        })
    }
    read()
    const timer = window.setInterval(read, AGAIN_MS)
    document.addEventListener('visibilitychange', read)
    return () => {
      document.removeEventListener('visibilitychange', read)
      window.clearInterval(timer)
      stop.abort()
    }
  }, [])
  if (!IS_DEPLOYED) return null
  const look = missed ? 'bg-wait' : reading ? 'bg-cobalt' : 'bg-ink/25'
  return (
    <div className="mt-6 text-[0.95rem]">
      <p className="flex min-h-11 flex-wrap items-center gap-x-2.5 font-semibold">
        <span aria-hidden="true" className={cn('size-2.5 shrink-0 rounded-full', look)} />
        <a href="#fund" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{lineOf(reading, missed)}</a>
      </p>
      <p className="text-ink/80">Testnet software with play money. Nobody outside has audited it.</p>
      <p>
        <a href="#proof" className="inline-flex min-h-11 items-center font-semibold text-ink underline decoration-ink/35 underline-offset-4 hover:decoration-current">
          Check it on the chain
        </a>
      </p>
    </div>
  )
}

function lineOf(reading: Reading | undefined, missed: boolean): string {
  if (!reading) return missed ? 'BNB testnet did not answer. Open the fund' : 'Reading BNB testnet…'
  const round = `Round ${reading.round + 1n} on BNB testnet`
  return missed ? `${round}, as of ${reading.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : `${round} is open`
}

async function readRound(signal: AbortSignal): Promise<bigint> {
  const call = { jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: FUND, data: CURRENT_EPOCH }, 'latest'] }
  const response = await fetch(RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(call),
    signal,
  })
  const { result } = (await response.json()) as { result?: unknown }
  if (typeof result !== 'string' || !/^0x[0-9a-f]{64}$/i.test(result)) throw new Error('Unexpected answer')
  return BigInt(result)
}
