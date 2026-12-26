import { useId, type ReactNode } from 'react'

type Props = { label?: string; columns: string[]; rows: { name: string; cells: ReactNode[] }[]; note?: ReactNode }

/** The figures with all six decimals, for anyone who wants to add them up. Closed until somebody asks. */
export function Exact({ label = 'See the exact figures', columns, rows, note }: Props) {
  const id = useId()
  return (
    <details className="mt-6">
      <summary id={id} className="min-h-11 w-fit cursor-pointer py-2.5 font-semibold underline underline-offset-4">{label}</summary>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby={id}>
        <table className="mt-2 w-full border-collapse text-right text-[0.95rem] whitespace-nowrap">
          <thead>
            <tr className="border-b-2 border-ink">
              <td />
              {columns.map((column) => <th key={column} scope="col" className="py-2 pl-6 font-semibold">{column}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ name, cells }) => (
              <tr key={name} className="border-b border-ink/15">
                <th scope="row" className="py-2 text-left font-medium">{name}</th>
                {cells.map((cell, i) => <td key={columns[i]} className="py-2 pl-6">{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <p className="mt-3 max-w-[70ch] text-ink/80">{note}</p>}
    </details>
  )
}
