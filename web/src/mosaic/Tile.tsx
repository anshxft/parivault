import { cn } from '../lib/utils'
import { Mark } from '../ui/Mark'

export type Shape = 'plain' | 'disc' | 'quarter' | 'bite' | 'wedge' | 'diamond' | 'dome' | 'rings' | 'bands' | 'mark'
/** `photo` is a picture from the rendered vault, shown instead of the shape. */
export type TileLook = { shape: Shape; back: string; front: string; photo?: string }

/** Dials, rings, wards and bars: lock parts as flat shapes on a 40 by 40 square. */
const PATHS: Record<Exclude<Shape, 'plain' | 'mark'>, string> = {
  disc: 'M20 0a20 20 0 1 1 0 40a20 20 0 1 1 0-40Z',
  quarter: 'M0 0H40A40 40 0 0 1 0 40Z',
  bite: 'M0 0H20A20 20 0 0 1 0 20Z',
  wedge: 'M0 0H40L0 40Z',
  diamond: 'M20 0L40 20L20 40L0 20Z',
  dome: 'M0 40V20a20 20 0 0 1 40 0V40Z',
  rings: 'M0 0H10A10 10 0 0 1 0 10ZM20 0H30A30 30 0 0 1 0 30V20A20 20 0 0 0 20 0Z',
  bands: 'M0 0H40V8H0ZM0 16H40V24H0ZM0 32H40V40H0Z',
}

export function Tile({ shape, back, front, photo, className }: TileLook & { className?: string }) {
  return (
    <div className={cn('tile size-(--tile) shrink-0 overflow-hidden', className)} style={{ background: back, color: front }}>
      {photo ? (
        <img src={photo} alt="" className="size-full object-cover" />
      ) : shape === 'mark' ? (
        <Mark className="size-full p-[20%]" />
      ) : (
        shape !== 'plain' && (
          <svg viewBox="0 0 40 40" className="tile-art block size-full">
            <path d={PATHS[shape]} fill="currentColor" />
          </svg>
        )
      )}
    </div>
  )
}
