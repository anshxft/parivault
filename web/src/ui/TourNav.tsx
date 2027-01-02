import { TOUR } from '../lib/places'

/** The way through the site in numbered stops. The one you are at is marked. */
export function TourNav({ label, className }: { label: string; className?: string }) {
  const here = window.location.hash
  return (
    <nav aria-label={label} className={className}>
      <ol className="grid gap-x-4 sm:grid-cols-5">
        {TOUR.map(({ href, stop }, i) => (
          <li key={href}>
            <a href={href} aria-current={here === href ? 'page' : undefined} className="tour-stop flex min-h-12 items-center gap-2.5 border-t-2 border-ink/20 py-2 font-medium hover:border-ink aria-[current]:border-bronze aria-[current]:text-bronze-deep sm:h-full sm:items-start">
              <span aria-hidden="true">{i + 1}</span> {stop}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}
