import { useRef } from 'react'
import { cn } from '../lib/utils'
import { useClip } from '../lib/useClip'

export type ClipName = 'dial' | 'glass' | 'scale' | 'coins' | 'slot' | 'drawers' | 'bolts' | 'clock'

/** One of the loops rendered in Blender (see /blender/clips.py). It illustrates the words beside it, so it has no text of its own. */
export function Clip({ name, className }: { name: ClipName; className?: string }) {
  const video = useRef<HTMLVideoElement>(null)
  useClip(video)
  return (
    <video ref={video} aria-hidden="true" tabIndex={-1} muted loop playsInline preload="none" poster={`/vault/${name}.webp`} className={cn('size-full bg-night object-cover', className)}>
      <source src={`/vault/${name}.webm`} type="video/webm" />
      <source src={`/vault/${name}.mp4`} type="video/mp4" />
    </video>
  )
}
