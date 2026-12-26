const RELOADED = 'parivault-reloaded-at'
const AGAIN_MS = 60_000
/** iPhones often send only the second. */
const SIGNS = ['beforeunload', 'pagehide']

/**
 * For code that is downloaded later. A page left open during an update asks for a file that is no longer there, and would turn
 * white. It loads the new version instead, but not over and over when the network is the problem.
 *
 * Leaving the page also breaks off a download. That is no reason to load anything: a reload would get in the way of the visitor.
 */
export const latest = <T>(load: () => Promise<T>) => () => {
  let leaving = false
  const leave = () => { leaving = true }
  for (const sign of SIGNS) window.addEventListener(sign, leave)
  return load().catch((error: unknown) => {
    if (leaving) return new Promise<T>(() => undefined)
    if (!navigator.onLine) throw error // a reload would leave the browser's own error page
    if (Date.now() - Number(sessionStorage.getItem(RELOADED)) < AGAIN_MS) throw error
    sessionStorage.setItem(RELOADED, String(Date.now()))
    window.location.reload()
    return new Promise<T>(() => undefined) // what is on screen stays until the new page is there
  }).finally(() => SIGNS.forEach((sign) => window.removeEventListener(sign, leave)))
}
