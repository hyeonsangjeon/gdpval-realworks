import { useEffect, useState } from 'react'
import type { GradeResult } from './useGrades'

/**
 * The whole record of one grade, item rows (`tasks_v1`) included, from
 * `generated/grades/<id>.json`. aggregate-grades.mjs writes that file next to
 * `grades-index.json`, whose row for the same grade is this record without
 * `tasks_v1`.
 *
 * A plain fetch, so the browser's cache applies: the index is asked for anew
 * each time because it changes on every deploy, but a grade's own file does not
 * change.
 *
 * A static host serving an SPA answers a missing file with 200 and
 * `text/html`, not 404, so a response that is not JSON, or JSON for another
 * grade, reads as "not found" rather than as a grade.
 */
export type GradeDetailState =
  | { status: 'idle' | 'loading' | 'not_found' | 'error'; grade: null }
  | { status: 'ready'; grade: GradeResult }

const IDLE: GradeDetailState = { status: 'idle', grade: null }
const LOADING: GradeDetailState = { status: 'loading', grade: null }
/** The last two gradings that were read, so that the way back finds the page as tall as it was. */
let kept: GradeResult[] = []

export function useGradeDetail(gradeId: string | undefined): GradeDetailState {
  // Each answer remembers the id it answers. Following a link from one grade
  // page to another keeps this component mounted, and for one render the
  // stored answer still belongs to the previous grade: it is never returned
  // for the new id.
  const [answer, setAnswer] = useState<{ id: string | undefined; state: GradeDetailState }>({
    id: undefined,
    state: IDLE,
  })

  useEffect(() => {
    if (!gradeId || kept.some(({ id }) => id === gradeId)) return
    const controller = new AbortController()
    const settle = (state: GradeDetailState) => {
      if (!controller.signal.aborted) setAnswer({ id: gradeId, state })
    }
    fetch(`${import.meta.env.BASE_URL}generated/grades/${encodeURIComponent(gradeId)}.json`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (res.status === 404) return settle({ status: 'not_found', grade: null })
        if (!res.ok) return settle({ status: 'error', grade: null })
        const type = res.headers.get('content-type') ?? ''
        if (!type.includes('json')) return settle({ status: 'not_found', grade: null })
        const data = (await res.json()) as GradeResult
        if (!data || data.id !== gradeId) return settle({ status: 'not_found', grade: null })
        kept = [data, ...kept].slice(0, 2)
        settle({ status: 'ready', grade: data })
      })
      .catch(() => settle({ status: 'error', grade: null }))
    return () => controller.abort()
  }, [gradeId])

  if (!gradeId) return IDLE
  const found = kept.find(({ id }) => id === gradeId)
  if (found) return { status: 'ready', grade: found }
  return answer.id === gradeId ? answer.state : LOADING
}
