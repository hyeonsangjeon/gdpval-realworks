import { useEffect, useState } from 'react'
import { readResults, type Results, type ResultsFile } from '../components/results/readResults'

/** The data of the first screen: one small file, built from the published grades. */
export function useResults() {
  const [state, setState] = useState<{ results: Results | null; error: string | null }>({ results: null, error: null })
  useEffect(() => {
    const controller = new AbortController()
    fetch(`${import.meta.env.BASE_URL}generated/results.json`, { signal: controller.signal, cache: 'no-cache' })
      .then((response) => { if (!response.ok) throw new Error(`the server answered ${response.status}`); return response.json() as Promise<ResultsFile> })
      .then((file) => setState({ results: readResults(file), error: null }))
      .catch((failure: Error) => { if (failure.name !== 'AbortError') setState({ results: null, error: failure.message }) })
    return () => controller.abort()
  }, [])
  return state
}
