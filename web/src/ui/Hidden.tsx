/** A blacked-out value, the way a redacted page shows one. */
export function Hidden() {
  return (
    // `relative` keeps the hidden word inside this box. Without it the word can widen the whole page.
    <span className="relative inline-flex w-full max-w-32 items-center align-middle">
      <span aria-hidden="true" className="h-4 w-full rounded-[2px] bg-current" />
      <span className="sr-only">Hidden</span>
    </span>
  )
}
