import { useId } from 'react'

const HEAD = 'M4 34 34 24A20 20 0 0 1 72 34 38 38 0 0 1 34 72V44L30 40Z'
const EYE = 'M44.4 30a4.6 4.6 0 1 0 9.2 0a4.6 4.6 0 1 0-9.2 0Z'
const BREAST = 'M72 40A44 44 0 0 1 34 78L52 96 72 76Z'

type Tone = 'dark' | 'light' | 'flat'
/** The head, from the light that falls on its back to the beak. */
const HEADS = { dark: ['#a9ccff', '#31577f', '#0d151b'], light: ['#6fa8ff', '#d5e4ff', '#f8f6f4'] }

/**
 * The logo: a kingfisher, with blue light on the back of its head. `light` is for dark ground, and `flat` takes the colour of the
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
            <stop stopColor="#a9ccff" />
            <stop offset="0.3" stopColor="#d3b7e4" />
            <stop offset="0.62" stopColor="#f7a8c9" />
            <stop offset="1" stopColor="#f294bb" />
          </linearGradient>
        </defs>
      )}
      <path d={HEAD + EYE} fillRule="evenodd" fill={flat ? 'currentColor' : `url(#${id}h)`} />
      <path d={BREAST} fill={flat ? 'currentColor' : `url(#${id}b)`} />
    </svg>
  )
}
