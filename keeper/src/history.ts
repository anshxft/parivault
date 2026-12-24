/** Reads each entry until `isOver` says that it can never change again, and then answers from memory. */
export function rememberWhenOver<T, Context>(read: (id: number) => Promise<T>, isOver: (entry: T, context: Context) => boolean) {
  const over = new Map<number, T>()
  return async (id: number, context: Context): Promise<T> => {
    const known = over.get(id)
    if (known !== undefined) return known
    const entry = await read(id)
    if (isOver(entry, context)) over.set(id, entry)
    return entry
  }
}
