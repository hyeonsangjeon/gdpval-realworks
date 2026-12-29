import { useEffect, useState } from 'react'

/** What was read stays until the page is loaded again, so that the way back finds a page as tall as it was. */
const kept = new Map<string, unknown>()

/** One of the small files that the build writes for a page, or nothing yet where `name` is null. `read` has to be a function of its own, not one made while drawing. */
export function useGenerated<Written, Data>(name: string | null, read: (file: Written) => Data) {
  const [state, setState] = useState<{ data: Data | null; error: string | null }>({ data: null, error: null })
  useEffect(() => {
    if (name === null || kept.has(name)) return undefined
    const controller = new AbortController()
    const load = async () => {
      const response = await fetch(`${import.meta.env.BASE_URL}generated/${name}`, { signal: controller.signal, cache: 'no-cache' })
      if (!response.ok) throw new Error(`the server answered ${response.status}`)
      const file = await (response.json() as Promise<Written>).catch((failure: Error) => { throw failure.name === 'AbortError' ? failure : new Error('the file with the numbers cannot be read') })
      const data = read(file)
      kept.set(name, data)
      setState({ data, error: null })
    }
    load().catch((failure: Error) => { if (failure.name !== 'AbortError') setState({ data: null, error: failure.message }) })
    return () => controller.abort()
  }, [name, read])
  // What is kept is there with the first drawing, so that the page has its height at once.
  return { data: state.data ?? (name === null ? null : (kept.get(name) as Data | undefined) ?? null), error: state.error }
}
