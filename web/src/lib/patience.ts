/** A server that takes the call and then says nothing would leave the page waiting for good. */
export class NoAnswer extends Error {}

/**
 * `fetch` with a limit on the whole answer, not only its first bytes. `read` turns the response into what the caller needs.
 * Older iPhones cannot join two signals into one, so both end the same controller.
 */
export async function fetchInTime<T>(url: string, ms: number, read: (response: Response) => Promise<T>, { signal, ...init }: RequestInit = {}): Promise<T> {
  const one = new AbortController()
  const stop = () => one.abort()
  let late = false
  const timer = setTimeout(() => { late = true; stop() }, ms)
  if (signal?.aborted) stop()
  signal?.addEventListener('abort', stop, { once: true })
  try {
    return await read(await fetch(url, { ...init, signal: one.signal }))
  } catch (error) {
    if (late) throw new NoAnswer(`${new URL(url, location.href).host} did not answer in ${ms / 1000} seconds.`)
    throw error
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', stop)
  }
}

/** The same for an answer that is not a `fetch` of ours. It cannot be stopped, only no longer waited for. */
export function inTime<T>(answer: Promise<T>, ms: number, who: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new NoAnswer(`${who} did not answer in ${ms / 1000} seconds.`)), ms)
  })
  return Promise.race([answer, late]).finally(() => clearTimeout(timer))
}
