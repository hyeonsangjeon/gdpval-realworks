import { useState, useEffect } from 'react'
import { ReportData, ReportIndexEntry, ReportsIndex, ExperimentEntry, SectorMatrix } from '../types/report'
import { applyReportIndexSnapshot } from '../lib/reportIndexSnapshot'

export const HF_BASE = 'https://huggingface.co/datasets/HyeonSang'

/** Kept until the page is loaded again, so that the way back to a list finds it as tall as it was. */
let kept: ReportsIndex | null = null
const EMPTY = { reports: [] as ReportIndexEntry[], experiments: [] as ExperimentEntry[], sectorMatrix: {} as SectorMatrix }

/**
 * Fetch all reports (lightweight index, no task_results) from the aggregated index.
 * Built at deploy time via aggregate-reports.mjs, which falls back to HuggingFace
 * when local report_data.json is absent.
 */
export function useReports(enabled = true) {
  const [index, setIndex] = useState<ReportsIndex | null>(kept)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled || kept) return setIndex(kept)
    const controller = new AbortController()
    setError(null)
    fetch(`${import.meta.env.BASE_URL}generated/reports-index.json`, { signal: controller.signal, cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to fetch reports: ${res.status}`)
        return res.json() as Promise<ReportsIndex>
      })
      .then((data) => {
        kept = data
        setIndex(data)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setError(err.message)
      })

    return () => controller.abort()
  }, [enabled])

  const shown = enabled ? index : null
  return {
    reports: shown?.reports ?? EMPTY.reports,
    experiments: shown?.cross_experiment.experiments ?? EMPTY.experiments,
    sectorMatrix: shown?.cross_experiment.sector_matrix ?? EMPTY.sectorMatrix,
    generated: shown?._generated ?? '',
    loading: enabled && !shown && error === null,
    error: enabled ? error : null,
  }
}

/**
 * Fetch the full report (with task_results) of one entry of the index.
 *
 * Two routes, and the index entry says which one applies:
 *
 *   - `served_locally` — `generated/reports/<short_id>.json`, written by
 *     aggregate-reports.mjs for a report that exists only in this repo.
 *   - otherwise — HuggingFace, the same URL the build itself read.
 *
 * The local route is not an optimisation. A run with `publish_to_hf: false`
 * — every dry run, and so every relay — has no `self_report.json` on the hub
 * at all, and the hub answers 404. Before this route existed, such a run
 * appeared in the leaderboard and the sector matrix (both read the index) and
 * its own page was an error panel: the one place its per-task results were
 * meant to be read.
 *
 * The flag is read rather than the local path being tried first and the hub
 * used on failure. A static host serving an SPA answers a missing file with
 * **200 and `text/html`**, not 404, so a probe cannot distinguish "no local
 * copy" from "here is index.html" and every published report would die on the
 * JSON parse. The build recorded what it wrote; this follows it.
 */
export function useReport(entry: ReportIndexEntry | null) {
  const [answer, setAnswer] = useState<{ entry: ReportIndexEntry | null; report: ReportData | null; error: string | null }>({ entry: null, report: null, error: null })

  useEffect(() => {
    if (!entry) return
    const shortId = entry.short_id
    const controller = new AbortController()
    const url = entry.served_locally
      ? `${import.meta.env.BASE_URL}generated/reports/${shortId}.json`
      : `${HF_BASE}/${entry.meta.experiment_id}/resolve/main/self_report.json`

    fetch(url, { signal: controller.signal, ...(entry.served_locally && { cache: 'no-cache' as const }) })
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load report: ${res.status}`)
        return res.json() as Promise<ReportData>
      })
      .then((data) => {
        const report = applyReportIndexSnapshot(data, entry, shortId)
        // The index holds the text of every error, the rows of the report do not.
        const errors = new Map(report.error_tasks?.map((task) => [task.task_id, task.error]))
        for (const task of report.task_results ?? []) if (errors.has(task.task_id)) task.error = errors.get(task.task_id)
        setAnswer({ entry, report, error: null })
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setAnswer({ entry, report: null, error: err.message })
      })

    return () => controller.abort()
  }, [entry])

  // The stored answer may still belong to the run that was open before this one.
  return answer.entry === entry ? { report: answer.report, error: answer.error } : { report: null, error: null }
}
