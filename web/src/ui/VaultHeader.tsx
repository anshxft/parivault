import { lazy, type ReactNode } from 'react'
import { Backdrop } from '../vault/Backdrop'

// Without `latest`: the door is a decoration, and a page in use must not reload for it. The picture stays when it does not arrive.
const RoundVault = lazy(() => import('../vault/RoundVault'))

type Props = { bolts?: number; locked?: boolean; children: ReactNode; label: string }

/** The top of the demo and fund pages: words on the left, the live 3D door on the right. On a phone the door stands below the words. Each wallet that moved throws one bolt. Without `bolts` only a picture. */
export function VaultHeader({ bolts, locked = false, children, label }: Props) {
  return (
    <section aria-label={label} className="on-dark daylight relative isolate mx-2 mt-2 overflow-clip rounded-t-[1.75rem] bg-night text-paper [--door:23rem] sm:mx-3 sm:mt-3">
      <Backdrop className="-z-10 max-md:top-auto max-md:h-(--door)" shade="header-shade">
        {bolts !== undefined && ((scene) => <RoundVault {...scene} bolts={bolts} locked={locked} />)}
      </Backdrop>
      <div className="mx-auto flex max-w-7xl flex-col px-5 pt-24 pb-8 max-md:pb-[calc(var(--door)+1rem)] sm:px-8 md:min-h-[38rem] md:pt-32">
        {children}
      </div>
    </section>
  )
}
