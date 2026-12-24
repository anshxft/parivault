import type { ReactNode } from 'react'

/** A dark top without the 3D door, for the pages that bring a moving picture of their own. */
export function PageTop({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section data-dark aria-label={title} className="on-dark mx-2 mt-2 rounded-[1.75rem] bg-night text-paper sm:mx-3 sm:mt-3">
      <div className="mx-auto max-w-7xl px-5 pt-28 pb-10 sm:px-8 md:pt-36 md:pb-12">
        <h1 className="max-w-[16ch] text-[clamp(2.4rem,6vw,5rem)] leading-[0.98]">{title}</h1>
        {children}
      </div>
    </section>
  )
}
