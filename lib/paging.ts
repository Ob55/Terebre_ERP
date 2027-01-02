/** Rows on one page of any list or table. */
export const PAGE_SIZE = 40

/** Every row of a query, read 1,000 at a time (the most the API returns at once), up to `max`. The query needs a fixed order. */
export async function allRows<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, max = 5000) {
  const out: T[] = []
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await read(from, from + 999)
    if (error) throw new Error(error.message)
    out.push(...(data ?? []))
    if ((data ?? []).length < 1000) break
  }
  return out
}
