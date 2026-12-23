import type { ReportIndexEntry } from '../types/report'

export const PROMPT_COMPLEXITY_REPORT_IDS = ['exp003', 'exp004', 'exp005'] as const

export type PromptComplexityReportId = (typeof PROMPT_COMPLEXITY_REPORT_IDS)[number]

/**
 * What each report has to say about itself, and the colour the note gives it.
 * The names the reader sees are words, so they live with the other words of
 * the note in `src/notes`.
 */
const expectedById: Record<PromptComplexityReportId, { condition: string; executionMode: string; color: string }> = {
  exp003: { condition: 'Baseline', executionMode: 'subprocess', color: '#2563eb' },
  exp004: { condition: 'Elicit', executionMode: 'subprocess', color: '#b45309' },
  exp005: { condition: 'Elicit v2', executionMode: 'subprocess', color: '#be123c' },
}

/**
 * Errors a run can only meet while doing what the long instruction asks for and
 * the short one does not: build the files with LibreOffice, end the answer with
 * CONFIDENCE[XX], and stop when the page count is out of range. The error text
 * is in the report index, so the split is counted from the runs, not typed.
 */
const LONG_INSTRUCTION_ERRORS = [
  /No such file or directory: '(?:libreoffice|soffice)'/,
  /name 'CONFIDENCE' is not defined/,
  /Page count is outside required range/,
]

export interface PromptComplexityBenchmarkRow {
  shortId: PromptComplexityReportId
  color: string
  condition: string
  executionMode: string
  successCount: number
  totalTasks: number
  /**
   * Tasks that failed the first pass. Every one of them is run again, so this
   * is the failure count before any re-run, whatever the re-run limit was.
   */
  retriedCount: number
  /** Tasks still failing after the last re-run, split by {@link LONG_INSTRUCTION_ERRORS}. */
  instructionErrorCount: number
  otherErrorCount: number
  successRatePct: number
  avgQaScore: number
}

export type PromptComplexityBenchmarkSelection =
  | {
      status: 'ready'
      rows: PromptComplexityBenchmarkRow[]
      completionDeltaPctPoints: number
    }
  | {
      status: 'missing'
      missingIds: PromptComplexityReportId[]
    }
  | {
      status: 'invalid'
      invalidIds: PromptComplexityReportId[]
    }

export type ReadyPromptBenchmark = Extract<PromptComplexityBenchmarkSelection, { status: 'ready' }>

const roundToOneDecimal = (value: number) => Math.round(value * 10) / 10

/**
 * A report that has been through {@link isValidBenchmarkReport} — in particular
 * one whose `avg_qa_score` was actually measured.
 *
 * `summary.avg_qa_score` is `number | null` in general, because a run whose
 * tasks all errored has no average to report. The rows below read it as a plain
 * number, and this type is what makes that safe rather than lucky: such a run
 * fails the guard, lands in `invalidIds`, and never reaches the row builder.
 */
type ValidatedBenchmarkReport = ReportIndexEntry & {
  summary: ReportIndexEntry['summary'] & { avg_qa_score: number }
}

function isValidBenchmarkReport(
  shortId: PromptComplexityReportId,
  report: ReportIndexEntry,
): report is ValidatedBenchmarkReport {
  const { meta, summary, error_tasks: errorTasks } = report
  if (!meta || !summary) return false
  if (typeof meta.condition_name !== 'string' || typeof meta.execution_mode !== 'string') return false

  const expected = expectedById[shortId]
  if (meta.condition_name !== expected.condition) return false
  if (meta.execution_mode !== expected.executionMode) return false

  const { total_tasks: totalTasks, success_count: successCount, retried_count: retriedCount, success_rate_pct: successRate, avg_qa_score: avgQaScore } = summary
  if (!Number.isInteger(totalTasks) || totalTasks <= 0) return false
  if (!Number.isInteger(successCount) || successCount < 0 || successCount > totalTasks) return false
  // A task still failing at the end failed the first pass too.
  if (!Number.isInteger(retriedCount) || retriedCount < totalTasks - successCount || retriedCount > totalTasks) return false
  // Every failure needs its error text, or the split by reason would miss it.
  if (!Array.isArray(errorTasks) || errorTasks.length !== totalTasks - successCount) return false
  if (errorTasks.some((task) => typeof task?.error !== 'string')) return false
  if (!Number.isFinite(successRate) || successRate < 0 || successRate > 100) return false
  // Number.isFinite(null) is already false, so an unmeasured score has always
  // been rejected here. Spelling the null out keeps that deliberate.
  if (avgQaScore == null || !Number.isFinite(avgQaScore) || avgQaScore < 0 || avgQaScore > 10) return false

  return Math.abs(successRate - roundToOneDecimal((successCount / totalTasks) * 100)) < 0.05
}

export function selectPromptComplexityBenchmark(
  reports: ReportIndexEntry[],
): PromptComplexityBenchmarkSelection {
  const matchingReports = new Map(
    PROMPT_COMPLEXITY_REPORT_IDS.map((shortId) => [
      shortId,
      reports.filter((report) => report.short_id === shortId),
    ]),
  )
  const missingIds = PROMPT_COMPLEXITY_REPORT_IDS.filter((shortId) => matchingReports.get(shortId)?.length === 0)

  if (missingIds.length > 0) return { status: 'missing', missingIds }

  // Kept as it validates, so the row builder below reads the same object the
  // guard just approved instead of looking it up again and losing what the
  // guard proved about it.
  const validated = new Map<PromptComplexityReportId, ValidatedBenchmarkReport>()
  const invalidIds = PROMPT_COMPLEXITY_REPORT_IDS.filter((shortId) => {
    const matches = matchingReports.get(shortId) ?? []
    if (matches.length !== 1) return true
    const report = matches[0]
    if (!isValidBenchmarkReport(shortId, report)) return true
    validated.set(shortId, report)
    return false
  })

  if (invalidIds.length > 0) return { status: 'invalid', invalidIds }

  const rows = PROMPT_COMPLEXITY_REPORT_IDS.map((shortId) => {
    const report = validated.get(shortId)!
    const instructionErrorCount = report.error_tasks
      .filter((task) => LONG_INSTRUCTION_ERRORS.some((pattern) => pattern.test(task.error)))
      .length
    return {
      shortId,
      color: expectedById[shortId].color,
      condition: report.meta.condition_name,
      executionMode: report.meta.execution_mode,
      successCount: report.summary.success_count,
      totalTasks: report.summary.total_tasks,
      retriedCount: report.summary.retried_count,
      instructionErrorCount,
      otherErrorCount: report.error_tasks.length - instructionErrorCount,
      successRatePct: report.summary.success_rate_pct,
      avgQaScore: report.summary.avg_qa_score,
    }
  })

  const baseline = rows[0]
  const headless = rows[rows.length - 1]
  const completionDeltaPctPoints = roundToOneDecimal(
    ((headless.successCount / headless.totalTasks) - (baseline.successCount / baseline.totalTasks)) * 100,
  )

  return { status: 'ready', rows, completionDeltaPctPoints }
}
