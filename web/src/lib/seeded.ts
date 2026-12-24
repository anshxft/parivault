/** Repeatable random numbers from 0 to 1, so a pattern looks the same on every visit. */
export function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}
