/**
 * The range beside an average score: `ci_pct`, half of a 95% interval worked out
 * as 1.96 x standard deviation / square root of the number of scored tasks.
 *
 * That formula needs many tasks. On exp057's 2 scored tasks it gave +/-1.26, the
 * narrowest range on the site, where the usual small-sample formula gives 11.6.
 * So below `MIN_TASKS_FOR_RANGE` the page says how few tasks there are instead.
 *
 * Import-free, so the tests can load it with esbuild.
 */
export const MIN_TASKS_FOR_RANGE = 20

export interface ScoreRange {
  /** What to print under the average. */
  text: string
  /** True when `text` is a range, false when it says why there is none. */
  isRange: boolean
}

export function scoreRange(summary: {
  avg_score_pct: number | null
  ci_pct?: number | null
  graded_tasks: number
}): ScoreRange | null {
  if (summary.avg_score_pct == null) return null
  const n = summary.graded_tasks
  if (n < MIN_TASKS_FOR_RANGE) {
    return { text: `Only ${n} task${n === 1 ? '' : 's'}: too few for a ± range`, isRange: false }
  }
  if (!summary.ci_pct) return null
  return { text: `± ${summary.ci_pct}`, isRange: true }
}
