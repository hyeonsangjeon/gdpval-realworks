/**
 * Report data types for GDPVal Dashboard v2
 * Sourced from batch-runner/results/(experiment_id)/report/report_data.json
 */

import type { CostLedgerReference, CostReceipt, CostSummaries, DerivedCost } from './cost'

export interface TaskResult {
  task_id: string
  sector: string
  occupation: string
  status: 'success' | 'error'
  success?: boolean
  retried: boolean
  files_count: number
  qa_score: number | null
  qa_passed: boolean | null
  qa_issues: string[]
  qa_suggestion: string
  deliverable_summary?: string
  /**
   * How long this task took. `null` on a task that failed before anything was
   * timed — never measured, not measured at zero. Both task tables already
   * render a falsy value as an em dash, so the honest value renders honestly.
   */
  latency_ms: number | null
  error?: string
  /**
   * The run this row was copied from, on a composed report only
   * (`meta.publication_plan` `composed_from_parts`): one of `meta.parts`'
   * `experiment_id`s. The row's files live in that part's dataset at its
   * pinned revision, not under the composed report's own id.
   */
  part?: string
  grading_score?: number | null
  grading_feedback?: string | null
  // task context fields (for detail modal)
  instruction?: string
  reference_file_urls?: string[]
  deliverable_files?: string[]
  // v2 manifest fields (optional — v1 self_reports do not include these)
  prompt_classification?: PromptClassification | null
  policy_results?: Record<string, boolean> | null
  has_deliverable_files?: boolean | null
  /**
   * What generating this deliverable cost. Absent on every run that predates
   * cost instrumentation — absent means "no record", never $0.
   */
  problem_solving_cost?: CostReceipt | null
  observability?: {
    execution_metrics?: TaskExecutionMetrics
    agentic_metrics?: TaskAgenticMetrics
    budget_metrics?: TaskBudgetMetrics
    substrate?: TaskSubstrateManifest
    [key: string]: unknown
  }
}

export interface TaskSubstrateManifest {
  schema_version: string
  sha256: string
  task_image: string
  task_image_id: string
  verifier_image: string
  verifier_image_id: string
  component_sha256: Record<string, string>
  sbom_sha256: string
  uid: number
  gid: number
  network: string
  ipc: string
  pid_namespace: string
  read_only_rootfs: boolean
  cap_drop: string[]
  no_new_privileges: boolean
  selected_transfer_bytes: number
  memory_bytes: number
  memory_swap_bytes: number
  cpus: number
  pids: number
  nofile: number
  apparmor_profile: string
  work_tmpfs: {
    size_bytes: number
    nr_inodes: number
    nosuid: boolean
    nodev: boolean
    noexec: boolean
  }
}

export interface TaskBudgetMetrics {
  schema_version: string
  model_api_calls: number
  input_tokens: number
  output_tokens: number
  cached_tokens: number
  conservative_cost_usd: number
  usage_complete: boolean
  time_to_valid_artifact_ms?: number | null
}

export interface TaskAgenticMetrics {
  schema_version: string
  ledger_cumulative?: boolean
  model_api_calls: number
  model_iterations: number
  tool_calls: number
  tool_errors: number
  tool_calls_by_name: Partial<Record<AgenticToolName, number>>
  model_time_ms: number
  tool_time_ms: number
  task_wall_time_ms: number
  time_to_valid_artifact_ms?: number | null
  finalize_attempts: number
  finalize_required_corrections: number
  capability_misses: number
  recovered_after_tool_error: boolean
  input_tokens: number
  output_tokens: number
  cached_tokens: number
  conservative_cost_usd: number
  usage_complete: boolean
  terminal_error_category: string | null
}

export type AgenticToolName =
  | 'inspect_workspace'
  | 'inspect_environment'
  | 'run_python'
  | 'run_ffmpeg'
  | 'inspect_artifacts'
  | 'finalize'

export interface AgenticMetricsSummary {
  schema_version: string
  measured_tasks: number
  total_tasks: number
  coverage_pct: number
  total_model_api_calls: number
  total_model_iterations: number
  total_tool_calls: number
  total_tool_errors: number
  tool_error_rate_pct: number
  tasks_with_tool_errors: number
  recovered_tasks: number
  recovery_rate_pct: number
  total_finalize_attempts: number
  total_finalize_required_corrections: number
  total_capability_misses: number
  p50_tool_time_ms: number | null
  p95_tool_time_ms: number | null
  total_input_tokens: number
  total_output_tokens: number
  total_cached_tokens: number
  usage_complete_tasks: number
  usage_coverage_pct: number
  conservative_cost_usd: number
  tool_calls_by_name: Record<AgenticToolName, number>
  terminal_error_categories: Record<string, number>
}

export interface TaskExecutionMetrics {
  schema_version: string
  task_wall_time_ms: number
  time_to_valid_artifact_ms: number | null
  model_time_ms: number
  tool_time_ms: number
  verification_time_ms: number
  dependency_time_ms: number
  self_qa_time_ms: number
  orchestration_time_ms: number
  execution_attempt_count: number
  sandbox_attempt_count: number
  tool_call_count: number
  self_qa_call_count: number
  job_run_count: number
  validated_artifact_count: number
}

export interface ExecutionMetricsSummary {
  schema_version: string
  measured_tasks: number
  total_tasks: number
  coverage_pct: number
  avg_task_wall_time_ms: number
  p50_task_wall_time_ms: number
  p95_task_wall_time_ms: number
  max_task_wall_time_ms: number
  avg_successful_task_wall_time_ms: number | null
  avg_failed_task_wall_time_ms: number | null
  measured_time_to_valid_artifact_tasks: number
  avg_time_to_valid_artifact_ms: number | null
  p50_time_to_valid_artifact_ms: number | null
  p95_time_to_valid_artifact_ms: number | null
  total_model_time_ms: number
  total_tool_time_ms: number
  total_verification_time_ms: number
  total_dependency_time_ms: number
  total_self_qa_time_ms: number
  total_orchestration_time_ms: number
  total_execution_attempts: number
  total_sandbox_attempts: number
  total_tool_calls: number
  total_self_qa_calls: number
  total_job_runs: number
}

export interface PromptClassification {
  requires_file: boolean
  explicit_exts: string[]
  inferred_exts: string[]
  confidence: 'explicit' | 'inferred' | 'ambiguous' | 'text_only'
}

export interface SectorBreakdown {
  sector: string
  total: number
  success: number
  success_rate_pct: number
  /**
   * null when this sector produced no scored task at all — every one of its
   * tasks errored. That is not a sector that scored zero, and rendering it as
   * 0 says the model failed every rubric item here.
   */
  avg_qa_score: number | null
  /** null when nothing in this sector recorded a latency. Not a 0ms sector. */
  avg_latency_ms: number | null
}

export interface ResumeRound {
  attempted: number
  recovered: number
  still_failed: number
}

export interface RecoveryStats {
  reflection: {
    tasks_with_reflection: number
    avg_attempts: number
    per_attempt_avg_score: Record<string, number>
    improved: number
    no_change: number
    degraded: number
  }
  resume_rounds: {
    rounds_used: number
    per_round: Record<string, ResumeRound>
  }
}

/**
 * How a report reached the hub, or why it did not. The third value is not a
 * step 6 output: it marks a report this repository composed from several
 * published runs (exp042; `scripts/compose_full220.py`).
 */
export type PublicationPlan = 'dry_run_no_step7' | 'step7_upload_requested' | 'composed_from_parts'

/** One published run a composed report reads, pinned to the dataset revision it was read at. */
export interface ComposedReportPart {
  experiment_id: string
  role: 'first_attempt' | 'retry'
  repo_id: string
  revision: string
  self_report_sha256: string
  /** The part's own cost ledger, a path inside its HuggingFace dataset. */
  hub_cost_ledger: { path: string; sha256: string } | null
  /** The part's top-level grade file stem under data/grades/. */
  grade_id: string
  task_count: number
  rows_used: number
  rows_superseded: number
  success_count: number
  error_count: number
  date: string
  duration: string
  /** The one runner image its rows recorded; null if they recorded more than one. */
  runner_image: string | null
  narrative_model: string | null
  /** The name of the basis its booked USD is on. A name only: no amount travels here. */
  booking_basis: string
  publication_generation: string
  prepared_fingerprint: string
  result_fingerprint: string
}

export interface CompletionCounts {
  total_tasks: number
  success_count: number
  error_count: number
  success_rate_pct: number
}

/** What the runs booked for one side of the work, on one price basis. Amounts on two bases are never added. */
export interface BookedAmount {
  what: 'solving' | 'judging'
  basis: string
  usd: number
  runs: string[]
}

/** A task the judge marked partly by ear, here (`items`) or in the entry this one is set beside (`other_items`). */
export interface HeardTask {
  task_id: string
  occupation: string | null
  items: number
  without_verdict: number
  other_items?: number
  other_without_verdict?: number
}

/** The two ways of counting, this entry's figure beside the other's. */
export interface BothWaysOfCounting {
  /** Over the same tasks on both sides, so it has a difference, taken before rounding. */
  unjudged_as_zero: { this: number; other: number; difference: number }
  judged_only: { this: number; other: number; this_tasks: number; other_tasks: number }
}

/** This entry beside another composed one: the same tasks, judge, prompt and rubric. */
export interface ComposedComparison {
  /** The other entry's experiment_id. */
  with: string
  model: string
  /** First and last start date of the other entry's runs. */
  solved: { first: string; last: string }
  first_attempt: BothWaysOfCounting
  with_retry: BothWaysOfCounting
  /** docs/astra-preregistration.md section 7: this minus the other on the tasks judged for both. */
  judged_for_both: {
    tasks: number
    /** Each side's average on those tasks. */
    this: number
    other: number
    mean_difference: number
    /** One-sided 95%, paired bootstrap. */
    lower_bound: number
    mean_difference_exact: string
    lower_bound_exact: string
    higher: number
    lower: number
    equal: number
    rule: string
    seed: number
    resamples: number
    order: string
    /** Two-sided 95% from the same draws, for a model whose own rules fix it. `rule` is where they do. */
    interval?: { low: number; high: number; low_exact: string; high_exact: string; rule: string }
  }
  /** Runs whose controls records show which model answered, and runs without such records. */
  served_model: { checked: string[]; not_checked: string[] }
  /**
   * The other entry's answers marked again, minus their first marks, where that was measured: judge drift,
   * grading-code changes and judge noise together (docs/astra-preregistration.md section 5).
   */
  judge_drift: { tasks: number; mean: number; record: string } | null
}

export interface ReportComposition {
  schema_version: 'composed-report-v1' | 'composed-report-v2'
  builder: string
  readout: string
  readout_json: string
  inputs: string
  grade_id: string
  overlay: string
  retry_replaces: { task_id: string; replaced_part: string; replaced_cause: string }[]
  per_task_figures: string
  run_totals: string
  first_attempt: CompletionCounts
  with_retry: CompletionCounts
  /** Every attempt row of the parts: the composed rows plus the superseded first attempts. */
  attempt_rows: number
  superseded_attempt_rows: number
  /** Booking basis name → the parts booked on it. Names only; amounts stay in the readout. */
  booking_bases: Record<string, string[]>
  narrative: string
  /** The rest is `composed-report-v2` only: exp042 was published before it, and its readout holds the amounts. */
  judge?: { model: string; reasoning_effort: string }
  booked?: BookedAmount[]
  listening?: { model: string; evidence: string; tasks: HeardTask[] }
  /** The tasks without a score, by outcome class. `grader_side`: the grader gave none, whatever the answer was worth. */
  unscored?: { task_id: string; outcome: string; other_scored?: boolean }[]
  comparison?: ComposedComparison | null
}

/** A first attempt a retry part replaced: kept so its spend is not silently dropped. */
export interface SupersededAttempt {
  part: string
  task_id: string
  sector: string
  occupation: string
  status: 'success' | 'error'
  error_category: string | null
  latency_ms: number | null
  files_count: number
  problem_solving_cost?: CostReceipt | null
}

export interface ReportMeta {
  experiment_id: string
  experiment_name: string
  condition_name: string
  model: string
  execution_mode: string
  date: string
  duration: string
  report_scope: 'self_assessed_pre_grading' | 'graded'
  /**
   * What step6 recorded about step 7, written by `batch-runner/step6_report.py`
   * as exactly one of two strings. `dry_run_no_step7` means the
   * `HyeonSang/<experiment_id>` dataset was never created, so every URL under
   * it — the self-report and every deliverable file — is a 404.
   *
   * Optional because the v1 reports fetched from the hub predate the field.
   * Absent means "this report does not say", which must not be read as "it did
   * not publish".
   */
  publication_plan?: PublicationPlan
  /**
   * The runs a composed report was built from (`publication_plan`
   * `composed_from_parts`). No `HyeonSang/<experiment_id>` dataset exists for
   * such a report: each row's files live in `parts[row.part]` at its revision.
   */
  parts?: ComposedReportPart[]
  composition?: ReportComposition
  narrative_model?: string | null
  narrative_reasoning_effort?: string | null
  narrative_runtime_fingerprint?: string | null
}

export interface ReportSummary {
  total_tasks: number
  success_count: number
  /**
   * Kept non-null on purpose. Its 0 fallback fires only when total_tasks is 0,
   * which is printed right beside it, so a reader can see there was nothing to
   * divide. The six below are the ones a reader cannot check that way.
   */
  success_rate_pct: number
  error_count: number
  retried_count: number
  // null means never measured, not measured at zero. A run whose tasks all
  // errored has no average to report; step 6 writes null and every surface
  // renders an em dash rather than the bottom of the scale.
  avg_qa_score: number | null
  min_qa_score: number | null
  max_qa_score: number | null
  avg_latency_ms: number | null
  max_latency_ms: number | null
  total_latency_ms: number | null
  // v2 manifest fields (optional — v1 self_reports do not include these)
  active_policy?: string | null
  policy_counts?: Record<string, number> | null
  confidence_distribution?: Record<string, number> | null
}

export interface Narrative {
  overview: string
  quality_analysis: string
  failure_patterns: string
  recommendations: string
}

export interface FileGeneration {
  /**
   * File-required tasks in scope — the denominator every rate below is taken
   * over. `null` when `step6_report` could not read `validate_stats.json` and
   * wrote the all-`null` block, and `0` when the run genuinely owed no file.
   * The three states are not interchangeable: only a positive count supports a
   * percentage, which is why `readFileGenerationRate` exists rather than a
   * `> 0 ? … : 0` at each call site.
   */
  needs_files_total: number | null
  files_succeeded: number | null
  files_failed: number | null
  /**
   * File-required tasks the submission carries no row for, so their
   * deliverables were never looked at. Neither a success nor a failure: folding
   * them into either would make that count a count of something nobody checked.
   * Absent on reports written before step5 counted them, where it means no
   * record rather than none — so read it as a number only when it is one.
   */
  files_absent?: number | null
  absent_task_ids?: string[]
  dummy_files_created: number | null
  dummy_task_ids: string[]
  composition?: FileGenerationComposition
}

/**
 * How a composed report's file counts were put together: the first attempt's
 * counts, then the retry part's. The block above is recounted from the rows
 * and must equal the composition.
 */
export interface FileGenerationComposition {
  rule: string
  first_attempt: { needs_files_total: number; files_succeeded: number; files_failed: number }
  retry: { part: string; needs_files_total: number; files_succeeded: number; files_failed: number }
}

/**
 * The same roll-up, reconstructed after the run instead of during it.
 *
 * `batch-run.yml` skips step 5 — the only step that counts files — on an `&&`
 * of four conditions (a dry run, `sample_size <= 3`, a relay handover, and a
 * failed step 2a). Any of them leaves `file_generation` all-`null`, which means
 * *not counted* and never `0%`.
 *
 * Step 4 is not gated on `dry_run`, so the run's artifact still holds the
 * upload-staging parquet, the needs-files manifest and the prepared scope —
 * every input step 5 reads. `batch-runner/recover_file_rollup.py` points step
 * 5's own `validate()` at the unpacked artifact and gets the number back,
 * offline, with nothing spent.
 *
 * It lands here rather than in `file_generation` on purpose: the run goes on
 * recording that it recorded nothing, and a reader can still tell a figure
 * measured during the run from one reconstructed afterwards.
 */
export interface RecoveredFileGeneration extends FileGeneration {
  provenance: {
    recovered_at: string
    /** The GitHub Actions run the artifact came from. */
    source_run_id: string
    /** Which of step 5's four gates fired. */
    step5_skipped_by: string
    step5_skipped_because: string
    tool: string
  }
}

export interface ErrorTask {
  task_id: string
  sector: string
  occupation: string
  /** The whole message. The reports since September 2026 have none, only the type. */
  error: string
  error_type?: string
  /** The word that the run recorded, which the build adds to the index of the reports. */
  error_category?: string
}

export interface ReportData {
  short_id: string
  meta: ReportMeta
  summary: ReportSummary
  sector_breakdown: SectorBreakdown[]
  task_results: TaskResult[]
  error_tasks: ErrorTask[]
  narrative: Narrative
  recovery_stats: RecoveryStats
  file_generation?: FileGeneration
  /**
   * Present only when someone ran the recovery tool against this run's
   * artifact. Read it through `resolveFileGeneration`, which will not let it
   * stand in for a roll-up the run actually measured.
   */
  file_generation_recovered?: RecoveredFileGeneration
  execution_metrics?: ExecutionMetricsSummary
  agentic_metrics?: AgenticMetricsSummary
  /** Composed reports only: the first attempts a retry part replaced. */
  superseded_attempts?: SupersededAttempt[]
  /** task_id → Self-QA score (0–10). Enriched in scripts/aggregate-reports.mjs for Phase 1 calibration. */
  task_qa?: Record<string, number>
  /**
   * Run totals for whichever cost fields this run recorded. Absent, rather
   * than zeroed, on an uninstrumented run.
   */
  cost_summary?: CostSummaries
  /** Pointer to the published per-call audit sidecar, when one exists. */
  cost_ledger?: CostLedgerReference
  /**
   * What this run's recorded tokens price to, worked out after the run.
   *
   * Present only for runs that needed it — the ones whose own dollar column
   * came back empty. Sits outside `cost_summary` on purpose: that field is
   * what the run settled, this is what someone computed later from outside
   * it, and a reader who cannot tell the two apart has been misinformed
   * about which one the run stands behind.
   */
  derived_cost?: DerivedCost
  /**
   * Set by the build when it wrote this report's full payload to
   * `public/generated/reports/<short_id>.json`, which it does only for a run
   * whose report is not on HuggingFace — a dry run skips step 7, so no dataset
   * is ever created for it and the hub answers 404.
   *
   * The detail page picks its fetch URL from this rather than trying the local
   * path and falling back, because a static SPA host answers a missing file
   * with 200 and `text/html`: a probe cannot tell an absent payload from the
   * index page.
   */
  served_locally?: boolean
}

export interface ExperimentEntry {
  short_id: string
  experiment_name: string
  model: string
  execution_mode: string
  condition: string
  success_rate_pct: number
  /** null when the run measured no score at all — see ReportSummary. */
  avg_qa_score: number | null
  total_tasks: number
  success_count: number
  retried_count?: number
  date: string
  duration: string
  report_scope: 'self_assessed_pre_grading' | 'graded'
  /** Present only on a composed report (exp042); see composedEntrySummary in scripts/aggregate-reports.mjs. */
  composed?: ComposedEntrySummary
}

/** How a composed leaderboard row labels its date, duration and cross-run retries. */
export interface ComposedEntrySummary {
  parts: number
  first_date: string | null
  last_date: string | null
  /** `duration` is the sum of the parts' wall times, not one continuous run. */
  duration_is_sum: true
  retry_parts: string[]
  /** First-attempt rows another run solved again (superseded_attempt_rows). */
  retry_rows: number | null
  /** Of those, how many the retry run turned into a success. */
  retry_recovered: number | null
  first_attempt_error_count: number | null
  error_count: number | null
}

export interface SectorMatrix {
  [sector: string]: {
    [short_id: string]: {
      success_rate_pct: number
      /** null when the sector ran but scored nothing. */
      avg_qa_score: number | null
      success: number
      total: number
    }
  }
}

export interface CrossExperimentAnalysis {
  experiments: ExperimentEntry[]
  sector_matrix: SectorMatrix
}

/**
 * Lightweight index entry — task_results excluded (lazy-loaded from HuggingFace on detail page)
 */
export type ReportIndexEntry = Omit<ReportData, 'task_results'>

export interface ReportsIndex {
  reports: ReportIndexEntry[]
  cross_experiment: CrossExperimentAnalysis
  _generated: string
}
