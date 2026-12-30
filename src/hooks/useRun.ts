import { useEffect, useState } from 'react'
import type { Run } from '../components/runs/readRuns'
import type { ReportIndexEntry } from '../types/report'
import type { GradeIndexRow } from './useGrades'

/** How many tasks were tried again and how many of them then finished, in which other run if it was one, and which tasks these are, by their first eight characters, where the rows of the report do not say it. Null where nobody counted. */
export type Again = { tasks: number; finished: number; where?: string[]; before?: number; which?: string[] } | null

/** What `scripts/aggregate-run-files.mjs` writes for one run. */
export interface RunFile {
  run: string
  /** What was different about this run, in one line of our own. Null for a run that is new. */
  different: string | null
  /** The description in its settings file. */
  about: string | null
  /** Null for a run that left no report and was only judged. */
  report: ReportIndexEntry | null
  /** The grading that this site shows for it, or null. */
  grade: GradeIndexRow | null
  again?: Again
  /** Why its tasks did not finish, by the first eight characters of the task, where we read that out of the record ourselves. */
  why?: Record<string, { name: string; said: string }>
  /** Where the scores of a run without a report are. */
  scores?: { grade: string; model: string | null; tasks: number; judged: number; listed: boolean }
  /** What the list of all runs knows about a run without a report. */
  went?: Pick<Run, 'finished' | 'seconds' | 'from' | 'date' | 'dayOfJudging' | 'score' | 'counted' | 'read' | 'judge'> | null
  /** The entry that this run is a part of. */
  part_of?: string | null
}

export type RunState = { status: 'loading' | 'missing' | 'failed'; file: null } | { status: 'ready'; file: RunFile }

/** The one file of a run. A static host may answer for a missing file with the site's own page, so a file that is no JSON is a run that does not exist. */
export function useRun(id: string): RunState {
  const [answer, setAnswer] = useState<{ id: string; state: RunState } | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    const settle = (state: RunState) => { if (!controller.signal.aborted) setAnswer({ id, state }) }
    fetch(`${import.meta.env.BASE_URL}generated/runs/${encodeURIComponent(id)}.json`, { signal: controller.signal, cache: 'no-cache' })
      .then(async (response) => {
        if (response.status === 404 || (response.ok && !(response.headers.get('content-type') ?? '').includes('json'))) {
          settle({ status: 'missing', file: null })
          return controller.abort() // What came instead is not read, and would keep the request open.
        }
        if (!response.ok) return settle({ status: 'failed', file: null })
        settle({ status: 'ready', file: (await response.json()) as RunFile })
      })
      .catch(() => settle({ status: 'failed', file: null }))
    return () => controller.abort()
  }, [id])
  return answer?.id === id ? answer.state : { status: 'loading', file: null }
}
