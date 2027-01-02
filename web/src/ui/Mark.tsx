import { useId } from 'react'
import { BREAST, EYE, HEAD } from './markPaths'


type Tone = 'dark' | 'light' | 'flat'
/** The head, from the light that falls on its back to the beak. */
const HEADS = { dark: ['#aab4c6', '#3d424c', '#15171b'], light: ['#a9b4c8', '#e3e8f0', '#f8f6f4'] }

/**
 * The logo: a kingfisher, with light on the back of its head and a bronze breast. `light` is for dark ground, and `flat` takes the colour of the
 * text around it. The same outline is in /blender/bird.py and /brand.
 */
export function Mark({ tone = 'dark', className = '' }: { tone?: Tone; className?: string }) {
  const id = useId()
  const flat = tone === 'flat'
  const head = HEADS[flat ? 'dark' : tone]
  return (
    <svg viewBox="-4.5 12.5 85 85" aria-hidden="true" className={className}>
      {!flat && (
        <defs>
          <linearGradient id={`${id}h`} gradientUnits="userSpaceOnUse" x1="72" y1="20" x2="40" y2="42">
            <stop stopColor={head[0]} />
            <stop offset="0.38" stopColor={head[1]} />
            <stop offset="0.8" stopColor={head[2]} />
          </linearGradient>
          <linearGradient id={`${id}b`} gradientUnits="userSpaceOnUse" x1="72" y1="42" x2="48" y2="94">
            <stop stopColor="#f0e2c8" />
            <stop offset="0.3" stopColor="#d3b17a" />
            <stop offset="0.62" stopColor="#b98b45" />
            <stop offset="1" stopColor="#87652f" />
          </linearGradient>
        </defs>
      )}
      <path d={HEAD + EYE} fillRule="evenodd" fill={flat ? 'currentColor' : `url(#${id}h)`} />
      <path d={BREAST} fill={flat ? 'currentColor' : `url(#${id}b)`} />
    </svg>
  )
}
