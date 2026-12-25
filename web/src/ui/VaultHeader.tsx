import { lazy, type ReactNode } from 'react'
import { Backdrop } from '../vault/Backdrop'

const RoundVault = lazy(() => import('../vault/RoundVault'))

type Props = { bolts?: number; locked?: boolean; children: ReactNode; label: string }

/** The top of the demo and fund pages: words on the left, the live 3D door on the right. Each wallet that moved throws one bolt. Without `bolts` only a picture. */
export function VaultHeader({ bolts, locked = false, children, label }: Props) {
  return (
    <section aria-label={label} data-dark className="on-dark relative isolate mx-2 mt-2 overflow-clip rounded-t-[1.75rem] bg-night text-paper sm:mx-3 sm:mt-3">
      <Backdrop className="-z-10" shade="header-shade">
        {bolts !== undefined && ((scene) => <RoundVault {...scene} bolts={bolts} locked={locked} />)}
      </Backdrop>
      <div className="mx-auto flex min-h-[47rem] max-w-7xl flex-col px-5 pt-24 pb-8 sm:px-8 md:min-h-[38rem] md:pt-32">
        {children}
      </div>
    </section>
  )
}
