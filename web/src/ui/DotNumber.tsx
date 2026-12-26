/** Five by seven dots a digit, as on a counter. */
const DOTS: Record<string, string[]> = {
  0: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ',': ['0', '0', '0', '0', '0', '1', '1'],
}
const GAP = 1 // empty columns between two digits

/** A number shown as lit dots. The empty ones stay faintly visible, so a zero still reads as a display that is on. */
export function DotNumber({ value }: { value: number }) {
  const text = value.toLocaleString('en-US')
  let left = 0
  const signs = [...text].map((sign) => {
    const rows = DOTS[sign]!
    const at = left
    left += rows[0]!.length + GAP
    return { rows, at }
  })
  return (
    <span className="block">
      <span className="sr-only">{text}</span>
      <svg aria-hidden="true" viewBox={`0 0 ${left - GAP} 7`} className="h-20 w-auto fill-current sm:h-24">
        {signs.flatMap(({ rows, at }) =>
          rows.flatMap((row, y) => [...row].map((lit, x) => <circle key={`${at}-${x}-${y}`} cx={at + x + 0.5} cy={y + 0.5} r={0.43} opacity={lit === '1' ? 1 : 0.1} />)),
        )}
      </svg>
    </span>
  )
}
