import { useEffect, useState } from 'react'
import { FUND, IS_DEPLOYED } from '../addresses'
import { cn } from '../lib/utils'

const RPC = import.meta.env.VITE_RPC_URL || 'https://bsc-testnet-rpc.publicnode.com'
const CURRENT_EPOCH = '0x76671808' // currentEpoch()

/** The live round number, read with one plain request so this page needs no wallet code. */
export function RoundStatus() {
  const [round, setRound] = useState<bigint>()
  useEffect(() => {
    if (!IS_DEPLOYED) return
    const stop = new AbortController()
    readRound(stop.signal).then(setRound, () => undefined) // without an answer the link still works
    return () => stop.abort()
  }, [])
  return (
    <a href="#fund" className="inline-flex min-h-11 items-center gap-2.5 font-semibold underline-offset-4 hover:underline">
      {IS_DEPLOYED && <span aria-hidden="true" className={cn('size-2.5 shrink-0 rounded-full', round === undefined ? 'bg-ink/20' : 'bg-emerald')} />}
      <span className="grid">
        <span className="col-start-1 row-start-1">{round === undefined ? 'Open the live fund' : openRound(round)}</span>
        {/* Holds the room for the longer line, so that the page does not move when the answer arrives. */}
        {IS_DEPLOYED && <span aria-hidden="true" className="invisible col-start-1 row-start-1">{openRound(0n)}</span>}
      </span>
    </a>
  )
}

const openRound = (round: bigint) => `Round ${round + 1n} is open on BNB testnet`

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
