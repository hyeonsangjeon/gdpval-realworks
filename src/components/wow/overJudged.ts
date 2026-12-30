/**
 * The figures about the lines of the checklists, counted again over the tasks that the judge read. It only counts, with
 * the number of lines beside every share: `rateReading.ts` decides what the page may say of them. This file imports
 * nothing, so a test can load it alone.
 */

interface Line { max_score: number; verdict: string; decided_by: string; score_excluded?: boolean; model_did_right?: boolean | null; routing_modality?: string | null }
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

/** The record of how the lines were read, over the same tasks. The published one also counts lines of tasks that no judge read. */
export function routesOverJudged<T extends { items?: Record<string, number> | null }>(record: T | null | undefined, tasks: readonly LinesOfTask[]): T | null | undefined {
  const read = tasks.filter((task) => !task.error && task.reached_judge !== false)
  const lines = read.flatMap(({ items }) => items)
  if (!record || !lines.length) return record
  const marked = lines.filter((line) => !line.score_excluded && line.verdict !== 'judge_error')
  const open = lines.filter((line) => !line.routing_modality)
  const points = (some: readonly Line[]) => some.reduce((sum, line) => sum + Math.max(0, line.max_score), 0)
  const each = (count: (way: string) => number) => Object.fromEntries(Object.keys(record.items ?? {}).map((way) => [way, count(way)]))
  const by = (some: readonly Line[], way: string) => some.filter((line) => line.routing_modality === way)
  return {
    ...record,
    items: each((way) => by(lines, way).length),
    scored_items: each((way) => by(marked, way).length),
    scored_max_score: each((way) => points(by(marked, way))),
    scored_max_score_total: points(marked.filter((line) => line.routing_modality)),
    tasks: each((way) => read.filter(({ items }) => by(items, way).length > 0).length),
    total_items: lines.length,
    unrecorded_items: open.length,
    unrecorded_failing_items: open.filter(({ verdict }) => verdict === 'fail' || verdict === 'judge_error').length,
  }
}
