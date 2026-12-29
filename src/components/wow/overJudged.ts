/**
 * The figures about the lines of the checklists, counted again over the tasks that the judge read. It only counts, with
 * the number of lines beside every share: `rateReading.ts` decides what the page may say of them. This file imports
 * nothing, so a test can load it alone.
 */

interface Line { max_score: number; verdict: string; decided_by: string; score_excluded?: boolean; model_did_right?: boolean | null }
interface LinesOfTask { sector: string; error: string | null; reached_judge?: boolean; items: readonly Line[] }

/** The figures about the lines, over the tasks that the judge read. The published ones count every line of a task without a score as not met. */
export function overJudged<T extends { by_sector?: Record<string, object> }>(wow: T, tasks: readonly LinesOfTask[]): T {
  const all = tasks.filter((task) => !task.error && task.reached_judge !== false).flatMap(({ sector, items }) => items.map((line) => ({ ...line, sector })))
  const lines = all.filter((line) => !line.score_excluded && line.verdict !== 'judge_error')
  if (!lines.length || lines.some((line) => typeof line.model_did_right !== 'boolean')) return wow
  const met = (some: typeof lines) => (some.length ? some.filter((line) => line.model_did_right).length / some.length : 0)
  const rates = (some: typeof lines) => {
    const [high, fixed, judge] = [some.filter((line) => Math.abs(line.max_score) >= 4), some.filter((line) => line.decided_by === 'precheck'), some.filter((line) => line.decided_by === 'judge')]
    return { rubric_item_coverage_avg: met(some), critical_item_pass_rate: met(high), precheck_pass_rate: met(fixed), judge_pass_rate: met(judge), item_counts: { rubric_items: some.length, critical_items: high.length, precheck_items: fixed.length, judge_items: judge.length } }
  }
  return {
    ...wow,
    ...rates(lines),
    judge_error_rate: 1 - lines.length / all.length,
    by_sector: Object.fromEntries(Object.entries(wow.by_sector ?? {}).map(([name, one]) => [name, { ...one, ...rates(lines.filter((line) => line.sector === name)) }])),
    rubric_severity_curve: [...new Set(lines.map((line) => line.max_score))].sort((a, b) => a - b).map((weight) => { const some = lines.filter((line) => line.max_score === weight); return { weight, n_items: some.length, pass_rate: met(some) } }),
  }
}
