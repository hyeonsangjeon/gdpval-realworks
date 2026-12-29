import { useEffect, useState } from 'react'
import { readRuns, type RunsFile } from '../components/runs/readRuns'

/** Kept until the page is loaded again, so that the way back to the list finds it as long as it was. */
let kept: RunsFile | null = null

/** The list of runs: one small file, built from the reports and the published grades. Asked for once `wanted`. */
export function useRuns(wanted: boolean) {
  const [state, setState] = useState<{ list: RunsFile | null; error: string | null }>({ list: kept, error: null })
  useEffect(() => {
    if (!wanted || kept) return undefined
    const controller = new AbortController()
    fetch(`${import.meta.env.BASE_URL}generated/runs.json`, { signal: controller.signal, cache: 'no-cache' })
      .then((response) => { if (!response.ok) throw new Error(`the server answered ${response.status}`); return (response.json() as Promise<RunsFile>).catch((failure: Error) => { throw failure.name === 'AbortError' ? failure : new Error('the file with the list cannot be read') }) })
      .then((file) => { kept = readRuns(file); setState({ list: kept, error: null }) })
      .catch((failure: Error) => { if (failure.name !== 'AbortError') setState({ list: null, error: failure.message }) })
    return () => controller.abort()
  }, [wanted])
  return state
}
