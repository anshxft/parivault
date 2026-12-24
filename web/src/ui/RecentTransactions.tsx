import { useEffect, useState } from 'react'
import type { Address } from 'viem'
import { EXPLORER } from '../addresses'
import { recent, RECENT_CHANGED, remember } from '../fund/recent'

export function RecentTransactions({ account }: { account: Address }) {
  const [entries, setEntries] = useState(() => recent(account))
  useEffect(() => {
    const refresh = () => setEntries(recent(account))
    window.addEventListener(RECENT_CHANGED, refresh)
    return () => window.removeEventListener(RECENT_CHANGED, refresh)
  }, [account])
  if (!entries.length) return null
  return (
    <details className="mb-8 border-y border-ink/20">
      <summary className="cursor-pointer py-4 font-semibold">Transactions in this tab ({entries.length})</summary>
      <p>Latest submissions first. Check each receipt on BscScan before retrying. A hash alone doesn’t confirm success.</p>
      <ol className="flex flex-wrap gap-x-6">
        {entries.map(hash => (
          <li key={hash}>
            <a className="inline-flex min-h-11 items-center font-mono underline" href={`${EXPLORER}/tx/${hash}`}
              target="_blank" rel="noopener noreferrer">{hash.slice(0, 10)}…{hash.slice(-8)} ↗</a>
          </li>
        ))}
      </ol>
      <button type="button" className="mb-2 min-h-11 underline" onClick={() => remember(account)}>Clear from this tab</button>
    </details>
  )
}
