import { useRef } from 'react'
import { cn } from '../lib/utils'
import { useClip } from '../lib/useClip'
import { vaultFile } from '../vault/file'

export type ClipName = 'hero' | 'dial' | 'glass' | 'scale' | 'coins' | 'slot' | 'drawers' | 'bolts' | 'clock'

/** One of the loops rendered in Blender (see /blender/clips.py and hero.py). It illustrates the words beside it, so it has no text of its own. */
export function Clip({ name, className }: { name: ClipName; className?: string }) {
  const video = useRef<HTMLVideoElement>(null)
  useClip(video)
  return (
    <video ref={video} aria-hidden="true" tabIndex={-1} muted loop playsInline preload="none" poster={vaultFile(`${name}.webp`)} className={cn('size-full bg-sky object-cover', className)}>
      <source src={vaultFile(`${name}.webm`)} type="video/webm" />
      <source src={vaultFile(`${name}.mp4`)} type="video/mp4" />
    </video>
  )
}
