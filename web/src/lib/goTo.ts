const PATIENCE_MS = 30_000

/** Jumps to a heading within the page. An address after # belongs to a page of its own here, so this is for buttons. */
function jump(id: string): boolean {
  const heading = document.getElementById(id)
  if (!heading) return false
  heading.tabIndex = -1
  heading.style.scrollMarginTop = '7rem'
  heading.focus({ preventScroll: true })
  heading.scrollIntoView()
  return true
}

/** The same for a part that may still be loading: it goes there as soon as the part is on the page, or gives up after a while. */
export function goTo(id: string) {
  if (jump(id)) return
  const watcher = new MutationObserver(() => {
    if (jump(id)) watcher.disconnect()
  })
  watcher.observe(document.body, { childList: true, subtree: true })
  window.setTimeout(() => watcher.disconnect(), PATIENCE_MS)
}
