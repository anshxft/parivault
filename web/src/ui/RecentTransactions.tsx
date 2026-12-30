import { useEffect, useState } from 'react'
import type { Address } from 'viem'
import { EXPLORER } from '../addresses'
import { recent, RECENT_CHANGED, remember } from '../fund/recent'
import { isOpen, type Fate } from '../fund/fate'
import { useFates } from '../fund/useSent'

const FATES: Record<Fate, string> = {
  looking: 'Not seen yet, still looking',
  waiting: 'Waiting for a block',
  confirmed: 'Confirmed',
  failed: 'Failed on chain',
  mined: 'In a block. BscScan has the result',
  unknown: 'Not found here. Check BscScan',
}

export function RecentTransactions({ account }: { account: Address }) {
  const [entries, setEntries] = useState(() => recent(account))
  useEffect(() => {
    const refresh = () => setEntries(recent(account))
    window.addEventListener(RECENT_CHANGED, refresh)
    return () => window.removeEventListener(RECENT_CHANGED, refresh)
  }, [account])
  const fates = useFates(entries)
  if (!entries.length) return null
  const open = fates.filter(isOpen).length
  return (
    <>
    {open > 0 && (
      <p className="mb-4 max-w-[70ch] rounded-2xl bg-sky p-4 font-medium">
        {open === 1 ? 'A transaction you sent is' : `${open} transactions you sent are`} still on the way. Wait for {open === 1 ? 'it' : 'them'} before you send the same again.
      </p>
    )}
    <details className="mb-8 border-y border-ink/20">
      <summary className="cursor-pointer py-4 font-semibold">Transactions in this tab ({entries.length})</summary>
      <p>Latest first. The chain is asked for each result. Check BscScan before you try one again.</p>
      <ol className="flex flex-wrap gap-x-6">
        {entries.map((hash, i) => (
          <li key={hash}>
            <a className="inline-flex min-h-11 items-center font-mono underline" href={`${EXPLORER}/tx/${hash}`}
              target="_blank" rel="noopener noreferrer">{hash.slice(0, 10)}…{hash.slice(-8)} ↗</a>{' '}
            <span className={fates[i] === 'failed' ? 'font-medium text-alert' : 'text-ink/80'}>{fates[i] ? FATES[fates[i]] : 'Asking the chain'}</span>
          </li>
        ))}
      </ol>
      <button type="button" className="mb-2 min-h-11 underline" onClick={() => remember(account)}>Clear from this tab</button>
    </details>
    </>
  )
}
