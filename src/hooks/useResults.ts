import { useEffect, useState } from 'react'
import { readResults, type Results, type ResultsFile } from '../components/results/readResults'

/** Kept until the page is loaded again, so that the way back to the first screen finds it as tall as it was. */
let kept: Results | null = null

/** The data of the first screen: one small file, built from the published grades. */
export function useResults() {
  const [state, setState] = useState<{ results: Results | null; error: string | null }>({ results: kept, error: null })
  useEffect(() => {
    if (kept) return undefined
    const controller = new AbortController()
    fetch(`${import.meta.env.BASE_URL}generated/results.json`, { signal: controller.signal, cache: 'no-cache' })
      .then((response) => { if (!response.ok) throw new Error(`the server answered ${response.status}`); return (response.json() as Promise<ResultsFile>).catch((failure: Error) => { throw failure.name === 'AbortError' ? failure : new Error('the file with the numbers cannot be read') }) })
      .then((file) => { kept = readResults(file); setState({ results: kept, error: null }) })
      .catch((failure: Error) => { if (failure.name !== 'AbortError') setState({ results: null, error: failure.message }) })
    return () => controller.abort()
  }, [])
  return state
}
