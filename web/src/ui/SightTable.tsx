import type { ReactNode } from 'react'
import { Hidden } from './Hidden'

/** `null` marks a value this person cannot see. */
export type SightRow = { what: string; cells: (ReactNode | null)[] }
type Props = { labelledBy: string; viewers: string[]; rows: SightRow[]; dense?: boolean }

const ROW = 'max-md:grid max-md:gap-x-4'

/**
 * Who can see what. On a phone each row stacks its question above the three answers, so nothing is off screen.
 * The roles are spelled out because changing `display` makes some browsers forget that this is a table.
 */
export function SightTable({ labelledBy, viewers, rows, dense = false }: Props) {
  const style = { gridTemplateColumns: `repeat(${viewers.length}, minmax(0, 1fr))` }
  const pad = dense ? 'md:py-2.5' : 'md:py-5'
  return (
    <table role="table" aria-labelledby={labelledBy} className="w-full border-collapse text-left max-md:block">
      <thead role="rowgroup" className="max-md:block">
        <tr role="row" style={style} className={`border-b-2 border-ink ${ROW}`}>
          <td role="cell" className="max-md:hidden" />
          {viewers.map((viewer) => (
            <th key={viewer} role="columnheader" scope="col" className={`${dense ? 'py-2' : 'py-3'} align-bottom font-semibold max-md:self-end md:pl-6`}>
              {viewer}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="max-md:block">
        {rows.map(({ what, cells }) => (
          <tr key={what} role="row" style={style} className={`border-b border-ink/15 max-md:py-4 ${ROW}`}>
            <th role="rowheader" scope="row" className={`font-medium max-md:col-span-full md:max-w-[24ch] ${pad}`}>
              {what}
            </th>
            {cells.map((cell, i) => (
              <td key={viewers[i]} role="cell" className={`font-semibold max-md:pt-2 md:pl-6 ${pad}`}>
                {cell ?? <Hidden />}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
