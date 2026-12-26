/** What is being read, over the shape of the rows that will follow. It keeps their room, so nothing jumps when they arrive. */
export function Waiting({ children, rows = 5 }: { children: string; rows?: number }) {
  return (
    <div>
      <p role="status" className="text-lg font-medium">{children}</p>
      <div aria-hidden="true" className="mt-8 border-t-2 border-ink/20">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="grid h-20 grid-cols-[1fr_2fr] items-center gap-8 border-b border-ink/12">
            <span className="h-4 w-3/5 rounded-sm bg-ink/10" />
            <span className="h-4 w-4/5 rounded-sm bg-ink/8" />
          </div>
        ))}
      </div>
    </div>
  )
}
