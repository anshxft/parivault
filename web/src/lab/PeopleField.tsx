import { useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion } from '../lib/watch'
import type { Result, System } from '../sim/simulate'

/** More dots than this turn to dust on a phone. Beyond it, one dot stands for several people. */
const MOST_DOTS = 600
const TURN_MS = 450
const INK = '#111614'
const EMERALD = '#0f6b4f'
const PALE = 'rgb(17 22 20 / 0.16)'

/** `marked` people have asked to leave or, from outside an encrypted fund, have moved in some way. */
type Dot = { marked: boolean; share: number }
type Props = {
  result: Result
  /** Rounds that are over, and rounds people have asked in. */
  closed: number
  asked: number
  system: System
  hidden: boolean
  label: string
}

/**
 * Everyone in the fund. Those who asked to leave stand in the order they came, and each fills up with the share of their
 * money they have in hand. `hidden` draws what the chain gives away when amounts are encrypted: which wallets moved in the
 * round, blank moves included, in no particular order.
 */
export function PeopleField({ result, closed, asked, system, hidden, label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const still = useReducedMotion()
  const [width, setWidth] = useState(0)
  const shown = useRef<number[]>([])

  const order = useMemo(() => {
    const { place } = result
    if (hidden) return [...place.keys()]
    return [...place.keys()].sort((a, b) => (place[a]! < 0 ? 1e9 : place[a]!) - (place[b]! < 0 ? 1e9 : place[b]!) || a - b)
  }, [result, hidden])
  const group = Math.ceil(order.length / MOST_DOTS)
  const dots = useMemo(() => {
    const received = closed > 0 ? result.rounds[closed - 1]!.frames[system].received : undefined
    return Array.from({ length: Math.ceil(order.length / group) }, (_, d): Dot => {
      const people = order.slice(d * group, (d + 1) * group)
      const first = people[0]!
      const marked = hidden ? asked > 0 && result.rounds[asked - 1]!.moved[first] === 1 : result.leftIn[first]! >= 0 && result.leftIn[first]! < asked
      const paid = received ? people.reduce((sum, i) => sum + received[i]!, 0) : 0
      const held = people.reduce((sum, i) => sum + result.deposits[i]!, 0)
      return { marked, share: Math.min(1, paid / held) }
    })
  }, [order, group, result, closed, asked, system, hidden])

  useEffect(() => {
    const element = canvas.current!
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const { columns, cell } = layout(dots.length, width)
  const height = Math.ceil(dots.length / columns) * cell

  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (!context || width === 0) return
    const scale = Math.min(2, window.devicePixelRatio)
    canvas.current!.width = width * scale
    canvas.current!.height = height * scale
    context.scale(scale, scale)
    const from = shown.current.length === dots.length ? shown.current : dots.map(() => 0)
    const began = performance.now()
    let frame = 0
    const draw = (now: number) => {
      const t = still ? 1 : Math.min(1, (now - began) / TURN_MS)
      const eased = 1 - (1 - t) ** 3
      shown.current = dots.map((dot, i) => from[i]! + (dot.share - from[i]!) * eased)
      context.clearRect(0, 0, width, height)
      dots.forEach((dot, i) => drawDot(context, dot, shown.current[i]!, ((i % columns) + 0.5) * cell, (Math.floor(i / columns) + 0.5) * cell, cell * 0.4, hidden))
      if (t < 1) frame = requestAnimationFrame(draw)
    }
    draw(began)
    if (!still) frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [dots, width, height, columns, cell, hidden, still])

  return (
    <figure>
      <canvas ref={canvas} role="img" aria-label={label} className="block w-full" style={{ height }} />
      {group > 1 && <figcaption className="mt-2 text-[0.95rem] text-ink/80">One dot is {group} people.</figcaption>}
    </figure>
  )
}

function drawDot(context: CanvasRenderingContext2D, dot: Dot, share: number, x: number, y: number, r: number, hidden: boolean) {
  const leaving = dot.marked
  context.beginPath()
  context.arc(x, y, leaving ? r : r * 0.55, 0, 2 * Math.PI)
  if (!leaving || hidden) {
    context.fillStyle = leaving ? INK : PALE
    context.fill()
    return
  }
  context.save()
  context.clip()
  context.fillStyle = EMERALD
  context.fillRect(x - r, y + r - 2 * r * share, 2 * r, 2 * r * share)
  context.restore()
  context.strokeStyle = share > 0 ? EMERALD : INK
  context.lineWidth = Math.max(1, r * 0.16)
  context.stroke()
}

/** Cells as large as they can be while the field stays wider than it is tall. */
function layout(count: number, width: number) {
  const columns = Math.max(5, Math.ceil(Math.sqrt(count * 1.5)))
  return { columns, cell: width / columns }
}
