import { Written } from '../motion/Written'
import { cn } from '../lib/utils'
import { useEvidence, type Benchmarks, type Cost } from './useEvidence'

const CALLS: { key: string; name: string }[] = [
  { key: 'seal', name: 'Close a round' },
  { key: 'move', name: 'Move' },
  { key: 'move with settlement', name: 'Move and collect' },
  { key: 'settle', name: 'Collect' },
  { key: 'start a lock', name: 'Start a lock' },
]
const MEASURES: { key: keyof Cost; name: string; what: string }[] = [
  { key: 'depth', name: 'Longest chain', what: 'Steps that have to wait for each other. The network allows 5 million in one transaction.' },
  { key: 'total', name: 'All work', what: 'Everything added up. The network allows 20 million in one transaction.' },
]
const millions = (units: number) => `${(units / 1e6).toFixed(2)}M`

/** Close to the limit, a round could not close and nobody could leave. So the distance to it is worth showing. */
export function Costs() {
  const { data, isError } = useEvidence<Benchmarks>('benchmarks.json')
  return (
    <section aria-labelledby="costs" className="mt-24 md:mt-32">
      <h2 id="costs" className="title max-w-[18ch]"><Written>How close is it to the limit?</Written></h2>
      <p className="mt-5 max-w-[62ch] text-lg leading-relaxed">
        Computing on encrypted numbers is slow, so the network caps it. Closing a round is the heaviest call. If it went over,
        nobody could be paid. {data?.after.cost.seal && `Closing uses ${millions(data.after.cost.seal.total)} of ${data.limits.total / 1e6}M units, for any number of people. `}
        Measured in our own tests, which fail before the cap.
      </p>
      {!data ? (
        <p role="status" className="mt-8 text-lg font-medium">{isError ? 'The measurements could not be loaded.' : 'Loading the measurements…'}</p>
      ) : (
        <div className="mt-10 grid gap-x-16 gap-y-14 md:grid-cols-2">
          {MEASURES.map(({ key, name, what }) => (
            <figure key={key}>
              <figcaption>
                <h3 className="text-xl font-semibold">{name}</h3>
                <p className="mt-1 max-w-[46ch] text-ink/85">{what}</p>
              </figcaption>
              <ul className="mt-6 grid gap-5">
                {CALLS.map((call) => {
                  const after = data.after.cost[call.key]?.[key]
                  const before = data.before.cost[call.key]?.[key]
                  if (after === undefined) return null
                  const changed = before !== undefined && Math.abs(before - after) / before > 0.01
                  return (
                    <li key={call.key}>
                      <p className="flex justify-between gap-4">
                        <span>{call.name}</span>
                        <span className="font-semibold">{millions(after)}{changed && <span className="font-normal text-ink/80">, was {millions(before)}</span>}</span>
                      </p>
                      <div aria-hidden="true" className="relative mt-1.5 h-3 rounded-r-sm bg-ink/10">
                        <span className="absolute inset-y-0 left-0 rounded-r-sm bg-cobalt" style={{ width: `${(after / data.limits[key]) * 100}%` }} />
                        {changed && <span className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: `${(before / data.limits[key]) * 100}%` }} />}
                      </div>
                    </li>
                  )
                })}
              </ul>
              <p className="mt-4 text-[0.95rem] text-ink/80">
                <span className={cn('mr-2 inline-block h-3 w-0.5 bg-ink align-middle')} aria-hidden="true" />
                The version before. A full bar is the limit.
              </p>
            </figure>
          ))}
        </div>
      )}
    </section>
  )
}
