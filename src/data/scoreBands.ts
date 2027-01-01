/**
 * The score bands the dashboard prints, and the thresholds they are counted at.
 *
 * `summary.openai_compat.perfect_count` and `zero_count` come from the grading
 * backend, which counts them at **>= 99%** and **<= 1%** — not at 100% and 0%.
 * The field names are kept for compatibility with the OpenAI-shaped fields they
 * mirror; the thresholds are the ones below. PR #371 corrected the backend's
 * wording to say so rather than moving the boundary, because the counts are
 * already published and moving a threshold would change every run on the board.
 * That PR deliberately left the dashboard alone. This module is the dashboard's
 * half of the same correction. The page of a grading writes the numbers out.
 *
 * Two rows on the board today are the reason this is not hypothetical: one task
 * scored 99.77% and one scored 0.9%, and both were published under a label that
 * asserted an exact figure neither of them had.
 *
 * `NEAR_PERFECT_MIN_PCT` / `NEAR_ZERO_MAX_PCT` must stay equal to the constants
 * of the same name in `scripts/aggregate-grades.mjs`, which is what actually
 * sorts the rows into bands. `scripts/__tests__/near-perfect-labels.test.mjs`
 * fails if the two files drift.
 */
export const NEAR_PERFECT_MIN_PCT = 99
export const NEAR_ZERO_MAX_PCT = 1

/**
 * The percentage to print for one task row.
 *
 * `avg_score` is snapped to a flat 1.0/0.0 once a task crosses a band boundary
 * so that the Status badges agree with the summary counts, which means it can
 * no longer state the score it came from. The aggregator carries the unsnapped
 * figure as `pct_exact` on exactly the rows the snap moved, so prefer it when
 * it is there and fall back to `avg_score` — which is the true score — when it
 * is not. One decimal place on a snapped row, none otherwise: the decimal is
 * the whole point of printing it, and adding one everywhere would restyle 218
 * rows that were already correct.
 */
export function formatTaskScorePct(task: {
  avg_score?: number | null
  pct_exact?: number
}): string | null {
  if (typeof task.pct_exact === 'number') return `${task.pct_exact.toFixed(1)}%`
  if (typeof task.avg_score !== 'number') return null
  return `${(task.avg_score * 100).toFixed(0)}%`
}
