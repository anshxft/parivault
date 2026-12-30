import { Component, Suspense, useRef, useState, type ReactNode } from 'react'
import { cn } from '../lib/utils'
import type { SceneProps } from './VaultCanvas'
import { useCalm } from '../lib/calm'
import { useOnScreen, useReducedMotion, useSettled } from '../lib/watch'
import { HEADER_PICTURE } from './headerPicture'

type Props = { children: false | ((scene: SceneProps) => ReactNode); className?: string; shade?: string }

/** Holds a 3D scene behind words: fades it in when ready, stops it off screen, and does without it if WebGL fails. */
export function Backdrop({ children, className, shade }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const less = useReducedMotion()
  const calm = useCalm()
  const still = less || calm
  const visible = useOnScreen(box)
  const settled = useSettled() // the 3D code is heavy, and would hold up the words in front of it
  const [ready, setReady] = useState(false)
  const [wanted, setWanted] = useState(false) // on a phone the scene can stand below the screen: nobody pays for what they do not reach
  if (settled && visible && !wanted) setWanted(true)
  return (
    <div ref={box} aria-hidden="true" className={cn('absolute inset-0 overflow-hidden', className)}>
      {shade === 'header-shade' && (
        <img src={HEADER_PICTURE} alt="" fetchPriority="high" className={cn('absolute inset-0 h-full w-full object-cover transition-opacity duration-700', ready ? 'opacity-0' : 'opacity-25')} />
      )}
      <div className={cn('absolute inset-0 transition-opacity duration-700', ready ? 'opacity-100' : 'opacity-0')}>
        <SceneGuard>
          <Suspense fallback={null}>{wanted && children && children({ still, visible, onReady: () => setReady(true) })}</Suspense>
        </SceneGuard>
      </div>
      <div className={cn('absolute inset-0', shade)} />
    </div>
  )
}

class SceneGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
