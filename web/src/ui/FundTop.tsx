import type { ReactNode } from 'react'
import { goToConnect } from '../lib/connect'
import { VaultHeader } from './VaultHeader'

/** The heading of the fund page. It stays the same while the wallet code loads and the fund is read. */
export function FundHeading() {
  return <h1 className="max-w-[11ch] text-[clamp(2.4rem,6vw,5rem)] leading-[0.98]">Move with encrypted amounts</h1>
}

/** The top of the fund page until the fund has been read. Without `bolts` a picture stands in for the 3D door. */
export function FundTop({ bolts, children, action }: { bolts?: number; children: ReactNode; action?: ReactNode }) {
  return (
    <VaultHeader label="Fund status" bolts={bolts}>
      <FundHeading />
      <p role="status" className="mt-5 max-w-[42ch] text-lg leading-relaxed text-paper/90">{children}</p>
      {action}
    </VaultHeader>
  )
}

export function GoToConnect({ disabled = false }: { disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={goToConnect}
      className="min-h-11 cursor-pointer rounded-full bg-ink px-5 font-semibold text-paper transition-transform duration-160 press disabled:cursor-wait in-[.on-dark]:bg-paper in-[.on-dark]:text-ink"
    >
      Connect
    </button>
  )
}
