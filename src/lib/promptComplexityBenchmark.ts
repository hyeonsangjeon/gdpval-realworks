import type { ReportIndexEntry } from '../types/report'

export const PROMPT_COMPLEXITY_REPORT_IDS = ['exp003', 'exp004', 'exp005'] as const

export type PromptComplexityReportId = (typeof PROMPT_COMPLEXITY_REPORT_IDS)[number]

interface PromptComplexityPresentation {
  /** What the note calls this instruction. The report calls it `condition`. */
  name: string
  mode: string
  mobileMode: string
  /** The phone picture has no room for the steps, so it says this instead. */
  mobileChecks: string
  steps: string[]
  color: string
}

interface PromptComplexityDefinition extends PromptComplexityPresentation {
  expectedCondition: string
  expectedExecutionMode: string
}

const presentationById: Record<PromptComplexityReportId, PromptComplexityDefinition> = {
  exp003: {
    expectedCondition: 'Baseline',
    expectedExecutionMode: 'subprocess',
    name: '짧은 지시문',
    mode: '영어 108단어',
    mobileMode: '108단어',
    mobileChecks: '점검 없음',
    steps: ['실제 파일을 만들 것', '참고 파일부터 살필 것', '만든 것을 짧게 적을 것'],
    color: '#2563eb',
  },
  exp004: {
    expectedCondition: 'Elicit',
    expectedExecutionMode: 'subprocess',
    name: '긴 지시문',
    mode: '883단어 · 다섯 단계 점검',
    mobileMode: '883단어',
    mobileChecks: '점검 다섯 단계',
    steps: ['1 · 결과물을 이미지로 바꾸기', '2 · 이미지를 보고 확인하기', '3 · 잘림과 빈 페이지 검사하기', '4 · 요청과 맞춰 보기', '5 · 제출할 파일 열어 보기'],
    color: '#b45309',
  },
  exp005: {
    expectedCondition: 'Elicit v2',
    expectedExecutionMode: 'subprocess',
    name: '고친 긴 지시문',
    mode: '848단어 · 두 번째 단계만 고침',
    mobileMode: '848단어',
    mobileChecks: '둘째 단계만 고침',
    steps: ['1 · 결과물을 이미지로 바꾸기', '2 · 이미지를 프로그램으로 검사하기', '3 · 잘림과 빈 페이지 검사하기', '4 · 요청과 맞춰 보기', '5 · 제출할 파일 열어 보기'],
    color: '#be123c',
  },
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

export interface PromptComplexityBenchmarkRow extends PromptComplexityPresentation {
  shortId: PromptComplexityReportId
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

  const presentation = presentationById[shortId]
  if (meta.condition_name !== presentation.expectedCondition) return false
  if (meta.execution_mode !== presentation.expectedExecutionMode) return false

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
      condition: report.meta.condition_name,
      executionMode: report.meta.execution_mode,
      successCount: report.summary.success_count,
      totalTasks: report.summary.total_tasks,
      retriedCount: report.summary.retried_count,
      instructionErrorCount,
      otherErrorCount: report.error_tasks.length - instructionErrorCount,
      successRatePct: report.summary.success_rate_pct,
      avgQaScore: report.summary.avg_qa_score,
      name: presentationById[shortId].name,
      mode: presentationById[shortId].mode,
      mobileMode: presentationById[shortId].mobileMode,
      mobileChecks: presentationById[shortId].mobileChecks,
      steps: presentationById[shortId].steps,
      color: presentationById[shortId].color,
    }
  })

  const baseline = rows[0]
  const headless = rows[rows.length - 1]
  const completionDeltaPctPoints = roundToOneDecimal(
    ((headless.successCount / headless.totalTasks) - (baseline.successCount / baseline.totalTasks)) * 100,
  )

  return { status: 'ready', rows, completionDeltaPctPoints }
}
