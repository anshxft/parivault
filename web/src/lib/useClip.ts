import { useEffect, type RefObject } from 'react'
import { useCalm } from './calm'
import { useReducedMotion } from './watch'

/** Plays a muted loop only while it is on screen. People who asked for less motion keep the still picture. */
export function useClip(video: RefObject<HTMLVideoElement | null>) {
  const less = useReducedMotion()
  const calm = useCalm()
  const still = less || calm
  useEffect(() => {
    const clip = video.current
    if (!clip || still) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        // A browser may refuse to play, for example to save power. The poster stays up then.
        if (entry!.isIntersecting) clip.play().catch(() => undefined)
        else clip.pause()
      },
      { threshold: 0.15 },
    )
    observer.observe(clip)
    return () => {
      observer.disconnect()
      clip.pause()
    }
  }, [video, still])
}
