import type { TaskResult } from '../types/report'

/**
 * Why a task did not finish, as the run itself recorded it.
 *
 * The pipeline has always written this down. `core/execution_errors.py` maps a
 * provider's own words to a fixed category, the backends attach it at
 * `observability.error_category`, and `core/run_record.py` keeps it beside the
 * pipeline's error for a stated reason:
 *
 *   "A model that was stopped for content and a run place that could not reach
 *    the deployment both leave a task unfinished, and only the first is a
 *    benchmark result."
 *
 * exp034's eight failed tasks show why the page has to say it: five are
 * `rate_limited` and three `content_filtered`. One word says the deployment
 * refused a turn for rate, the other that the model was asked a real question
 * and what it produced was refused.
 *
 * The first of those is a refusal, not a turn that went nowhere. exp034's five
 * `rate_limited` tasks hold 20 ledger rows, 19 of them settled against
 * `gpt-5.4` with 898,085 input and 46,693 output tokens. The refusal ends a
 * task that the model had already been answering, which is why
 * `test_a_refusal_is_not_an_unreached_call.py` files a refusal as an answer and
 * `test_a_rate_refusal_arrived_after_the_work_not_before.py` refutes the
 * arrives-before-anything mechanism on a second run. A reader who takes the
 * refusal for an unreached deployment concludes the failed turns were free.
 *
 * ## Why this names one category and buckets nothing
 *
 * The obvious next move is a table sorting every category into "the model's
 * doing" and "the run place's doing". `run_record.py` says why that cannot be
 * written:
 *
 *   "Only these four are named because only these four are enumerable: what a
 *    started turn reports comes from `classify_execution_error`, whose
 *    vocabulary is open, so the complement cannot be written down."
 *
 * A closed table over an open vocabulary would quietly file every category
 * added later under whichever side was the default. So this module makes
 * exactly one claim — the one the pipeline states in its own source — and
 * otherwise repeats the recorded word without interpreting it.
 */

/**
 * The single category the pipeline declares a benchmark result.
 *
 * `_CONTENT_FILTER_MARKERS` in `core/execution_errors.py`: "This is a benchmark
 * result, not a fault of the run: the model was asked a real question and what
 * it produced was refused. It must not read as an infrastructure failure, and
 * it must not be retried -- retrying it until something gets through is how a
 * filtered task turns into a scored one."
 */
export const CONTENT_FILTERED = 'content_filtered'

/** Shown beside a `content_filtered` task: what happened, and not whose fault it was. */
export const CONTENT_FILTERED_NOTE =
  "The provider blocked the model's answer because of its content, so the task counts as not finished."

/**
 * Shown when a failed task carries no category.
 *
 * Not "unknown error": the difference between "the run looked and found this"
 * and "the run never wrote anything down" is the difference between a result
 * and a recording gap, and only the second is something to go fix.
 */
export const NO_REASON_RECORDED = 'This run did not record a failure reason'

/** Reminds the reader that the word below is the run's, not this page's. */
export const REASON_IS_VERBATIM_NOTE = 'Exactly as the run recorded it'

/**
 * The category this task recorded, or `null` if it recorded none.
 *
 * `observability` is indexed as `unknown`, and a report fetched at read time is
 * whatever the hub returns, so the type is checked rather than asserted. A
 * blank string is treated as absent — it is a field that exists and says
 * nothing, which is the same state for a reader.
 */
export function readFailureCategory(task: TaskResult): string | null {
  const category = task.observability?.error_category
  if (typeof category !== 'string') return null
  const trimmed = category.trim()
  return trimmed ? trimmed : null
}

/** Whether this failure is a benchmark outcome rather than a run defect. */
export function isBenchmarkOutcome(category: string | null): boolean {
  return category === CONTENT_FILTERED
}

/** The failure a `rate_limit_kind` accompanies. Read from nothing else. */
export const RATE_LIMITED = 'rate_limited'

/**
 * The only three words `rate_limit_kind` may hold.
 *
 * Mirrors `RATE_LIMIT_KINDS` in `core/codex_runner.py`. Closed on the Python
 * side for a reason that applies here too: the word is read out of a provider
 * sentence that names the deployment, and membership of a fixed set is what
 * stops that sentence following it into an artifact. Re-checking it on read
 * costs nothing and means a value that somehow got past the writer does not
 * get rendered.
 */
export const RATE_LIMIT_KINDS = ['token', 'request', 'unattributed'] as const

export type RateLimitKind = (typeof RATE_LIMIT_KINDS)[number]

/**
 * What each kind means, and what it implies about the fix.
 *
 * `core/codex_runner.py` states why the distinction is worth carrying: "Azure
 * returns the same `429` for both and separates them in one word of prose --
 * yet they have opposite fixes. A token refusal is answered by asking for less
 * in a turn; a call refusal by asking less often. Acting on the wrong one costs
 * a run and changes nothing."
 *
 * `unattributed` is not a gap in the record. It says the run *was* refused for
 * rate and the refusal was worded in a way the markers do not cover — which is
 * a finding about the markers, not about the deployment.
 */
export const RATE_LIMIT_KIND_LABELS: Record<RateLimitKind, string> = {
  token: 'One call reserved more tokens than the limit allows (ask for fewer tokens per call)',
  request: 'Calls arrived too often (call less often)',
  unattributed: 'Refused for exceeding a limit, but which limit could not be read from the response wording',
}

/**
 * Which of the provider's two rate refusals this was, or `null`.
 *
 * `null` covers two different states and deliberately does not distinguish
 * them here: a failure that was not a rate refusal at all, and a rate refusal
 * from a run that predates the field. exp034 is the second — its five
 * `rate_limited` tasks were recorded before `rate_limit_kind` existed, through
 * a message-free error identity, so the sentence that would have settled it did
 * not survive. Neither state has a word to show, and inventing one for either
 * would be a claim the record does not support.
 */
export function readRateLimitKind(task: TaskResult): RateLimitKind | null {
  // `observability` is an index signature of `unknown`, so `codex` is whatever
  // the hub returned. Narrow it rather than assert it.
  const codex = task.observability?.codex
  if (typeof codex !== 'object' || codex === null) return null
  const kind = (codex as Record<string, unknown>).rate_limit_kind
  if (typeof kind !== 'string') return null
  return (RATE_LIMIT_KINDS as readonly string[]).includes(kind)
    ? (kind as RateLimitKind)
    : null
}
