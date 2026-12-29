/**
 * What the page of one run counts and draws, worked out from the rows of its
 * report. This file imports nothing, so a test can load it alone.
 */

/** Finished at the first try, finished after another one, or not finished. */
export type Outcome = 'once' | 'again' | 'lost'

interface ReportedTask {
  task_id: string; sector: string; occupation: string; status: string; retried?: boolean
  files_count: number; qa_score?: number | null; latency_ms?: number | null; error?: string; error_type?: string; part?: string
  observability?: { error_category?: unknown; [key: string]: unknown }
}
/** A task as the page of a grading reads it. */
interface JudgedTask { id: string; score: number | null; state: 'judged' | 'zero' | 'none'; why: string | null }

export interface Reason { name: string; recorded: string | null }

export interface RunRow {
  id: string
  job: string
  sector: string
  outcome: Outcome
  /** The model's own check refused the answer in the end, so the run did not count it as a success. */
  unchecked: boolean
  /** Why it did not finish. */
  reason: Reason | null
  files: number
  /** The time of the try whose answer was kept. */
  ms: number | null
  /** The score that the model gave its own answer, 0 to 10. */
  own: number | null
  score: number | null
  /** Null where no judge was asked about this task. */
  state: 'judged' | 'zero' | 'none' | null
  /** Why there is no judged score, or, in a run that no judge read, why the task did not finish. */
  why: string | null
  part: string | null
}

const EXCEPTION = /(?:^|\n)\s*(?:[\w.]+\.)?(\w*(?:Error|Exception|Interrupt|Exit))\b(?=[:\s]|$)/g
/** What a program says last before it stops: the name of the exception. */
const lastException = (error: string) => { let name: string | null = null; for (const found of error.matchAll(EXCEPTION)) name = found[1]; return name }

const PROGRAM = 'The program raised an error'
/** The words of batch-runner/core that say one thing for certain. A run may write another one at any time. */
const CATEGORIES: Record<string, string> = {
  content_filtered: 'Stopped by the content filter',
  rate_limited: 'Too many requests',
  transport_error: 'The connection broke',
  timeout: 'A time limit',
  out_of_memory: 'The memory ran out',
  turn_failed: 'The turn of the model ended with an error',
  no_code: 'The reply held no program',
  ...Object.fromEntries(['execution_error', 'syntax_error', 'binary_decode_error', 'schema_error', 'api_compatibility', 'import_error', 'permission_error', 'file_not_found', 'type_error', 'value_error'].map((word) => [word, PROGRAM])),
}
/** For a word that is new. It stands below this name as the run wrote it. */
export const OTHER = 'Another reason'
/** The type that stands on every task that did not finish. It says nothing more. */
const NO_TYPE = 'TaskExecutionError'
export const NO_REASON = 'No reason was recorded'

/** Why a task did not finish, in plain words, and the word that the run itself wrote down. */
export function reasonOf({ observability, error = '', error_type: type }: Pick<ReportedTask, 'observability' | 'error' | 'error_type'>): Reason {
  const category = typeof observability?.error_category === 'string' ? observability.error_category.trim() : ''
  if (category) return { name: CATEGORIES[category] ?? OTHER, recorded: category }
  if (/no deliverable files produced/.test(error)) return { name: 'No file was left', recorded: null }
  if (/No Python code found/.test(error)) return { name: 'The reply held no program', recorded: null }
  const exception = lastException(error)
  if (/memory_error/.test(error) || exception === 'MemoryError') return { name: 'The memory ran out', recorded: exception ?? 'memory_error' }
  if (/timed? ?out/i.test(error) && !exception) return { name: 'A time limit', recorded: null }
  if (error.trim()) return { name: PROGRAM, recorded: exception }
  if (type && type !== NO_TYPE) return { name: PROGRAM, recorded: type }
  return { name: NO_REASON, recorded: null }
}

/**
 * The rows of the page. `judged` are the rows of the run's grading, or null for
 * a run that no judge read. `elsewhere` are the tasks that another run of a
 * composed entry solved again. `ours` says that `why` in the grading was sorted
 * by our own rules, which know more than the word that the run wrote down.
 */
export function rowsOfRun(tasks: readonly ReportedTask[], judged: readonly JudgedTask[] | null, elsewhere: ReadonlySet<string>, ours: boolean, inShort: (sector: string) => string = (sector) => sector): RunRow[] {
  const of = new Map((judged ?? []).map((row) => [row.id, row]))
  return tasks.map((task) => {
    const id = task.task_id.slice(0, 8)
    const read = of.get(id)
    const lost = task.status === 'error'
    const recorded = lost ? reasonOf(task) : null
    const reason = recorded && ours && read?.why ? { ...recorded, name: read.why } : recorded
    return {
      id, job: task.occupation, sector: inShort(task.sector), reason,
      outcome: lost ? 'lost' : task.retried || elsewhere.has(task.task_id) ? 'again' : 'once',
      unchecked: task.status === 'qa_failed',
      files: task.files_count, ms: task.latency_ms || null, own: task.qa_score ?? null,
      score: read?.score ?? null, state: read?.state ?? null,
      why: read?.state === 'judged' ? null : reason?.name ?? read?.why ?? null,
      part: task.part ?? null,
    }
  })
}

/** How many answers a run did not count as a success because they did not pass the model's own check. Only a few runs had that rule. */
export const refusedByCheck = (summary: { total_tasks: number; success_count: number; error_count: number }) => summary.total_tasks - summary.error_count - summary.success_count

const mean = (values: readonly number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null)
const known = (values: readonly (number | null)[]) => values.filter((value): value is number => value !== null)

export interface SectorRow { name: string; rows: RunRow[]; once: number; again: number; lost: number; own: number | null; ms: number | null }

const ORDER: Record<Outcome, number> = { once: 0, again: 1, lost: 2 }

/** The sectors by name, each with its tasks: finished at once, then after another try, then the ones that did not finish. */
export function sectorsOfRun(rows: readonly RunRow[]): SectorRow[] {
  const names = [...new Set(rows.map(({ sector }) => sector))].sort((a, b) => a.localeCompare(b, 'en'))
  return names.map((name) => {
    const some = rows.filter(({ sector }) => sector === name).sort((a, b) => ORDER[a.outcome] - ORDER[b.outcome] || a.job.localeCompare(b.job, 'en'))
    const count = (outcome: Outcome) => some.filter((row) => row.outcome === outcome).length
    return { name, rows: some, once: count('once'), again: count('again'), lost: count('lost'), own: mean(known(some.map(({ own }) => own))), ms: mean(known(some.map(({ ms }) => ms))) }
  })
}

/** The tasks that did not finish by reason, the largest group first and "no reason" last. */
export function reasonsOfRun(rows: readonly RunRow[]): { name: string; rows: RunRow[]; recorded: { word: string; tasks: number }[] }[] {
  const groups = new Map<string, RunRow[]>()
  for (const row of rows) if (row.reason) groups.set(row.reason.name, [...(groups.get(row.reason.name) ?? []), row])
  return [...groups].map(([name, some]) => {
    const words = new Map<string, number>()
    for (const { reason } of some) if (reason?.recorded) words.set(reason.recorded, (words.get(reason.recorded) ?? 0) + 1)
    return { name, rows: some, recorded: [...words].map(([word, tasks]) => ({ word, tasks })).sort((a, b) => b.tasks - a.tasks || a.word.localeCompare(b.word, 'en')) }
  }).sort((a, b) => Number(a.name === NO_REASON) - Number(b.name === NO_REASON) || b.rows.length - a.rows.length || a.name.localeCompare(b.name, 'en'))
}

const SECOND = 1000
const WIDTHS = [5, 10, 20, 30, 60, 120, 180, 300, 600, 900, 1800, 3600]
/** So many steps at most before the last one, which takes every longer time. */
const STEPS = 10

/** The times in even steps. The few longest tasks share the last step, or they would press all the others into the first one. */
export function timeSteps(rows: readonly RunRow[]): { from: number; to: number | null; tasks: number }[] {
  const times = known(rows.map(({ ms }) => ms)).sort((a, b) => a - b)
  if (!times.length) return []
  const far = times[Math.floor(0.95 * (times.length - 1))] / SECOND
  const width = WIDTHS.find((one) => far / one < STEPS) ?? WIDTHS[WIDTHS.length - 1]
  const count = Math.min(STEPS, Math.floor(far / width) + 1)
  const steps = Array.from({ length: count }, (_, index) => ({ from: index * width, to: (index + 1) * width as number | null, tasks: times.filter((ms) => ms >= index * width * SECOND && ms < (index + 1) * width * SECOND).length }))
  const longer = times.filter((ms) => ms >= count * width * SECOND).length
  return longer ? [...steps, { from: count * width, to: null, tasks: longer }] : steps
}

export function middle(values: readonly (number | null)[]): number | null {
  const sorted = known(values).sort((a, b) => a - b)
  if (!sorted.length) return null
  const half = sorted.length >> 1
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2
}

export interface Third { tasks: number; from: number; to: number; average: number }

/** Fewer judged tasks than this say nothing about time and score. */
const JUDGED = 20
/** The tasks that the judge read, the quickest third and the slowest third, each with its average score. */
export function thirds(rows: readonly RunRow[]): [Third, Third] | null {
  const some = rows.filter(({ state, ms }) => state === 'judged' && ms !== null).sort((a, b) => (a.ms as number) - (b.ms as number) || a.id.localeCompare(b.id, 'en'))
  if (some.length < JUDGED) return null
  const size = Math.floor(some.length / 3)
  const third = (part: readonly RunRow[]): Third => ({ tasks: part.length, from: part[0].ms as number, to: part[part.length - 1].ms as number, average: mean(part.map(({ score }) => score as number)) as number })
  return [third(some.slice(0, size)), third(some.slice(-size))]
}

/** Where the scale of time ends: at the longest time that is not more than three times as long as 98 of 100. A longer one would press all others together, so it stands beside the scale. `times` go from short to long. */
export function endOfScale(times: readonly number[]): number {
  const near = times[Math.floor(0.98 * (times.length - 1))]
  return times.reduce((end, time) => (time <= 3 * near ? time : end))
}

/** How many tasks the model gave each score from 0 to 10. */
export function ownScoresOf(rows: readonly RunRow[]): number[] {
  const counts = Array<number>(11).fill(0)
  for (const { own } of rows) if (own !== null) counts[Math.max(0, Math.min(10, Math.round(own)))] += 1
  return counts
}

const unit = (count: number, one: string) => `${count} ${one}`

/** A time as a person says it: `8.2 s`, `45 s`, `8 min 2 s`, `35 h 1 min`. */
export function inTime(ms: number): string {
  if (ms < 10 * SECOND) return unit(Number((ms / SECOND).toFixed(1)), 's')
  const seconds = Math.round(ms / SECOND)
  if (seconds < 60) return unit(seconds, 's')
  if (seconds < 3600) return [unit(Math.floor(seconds / 60), 'min'), ...(seconds % 60 ? [unit(seconds % 60, 's')] : [])].join(' ')
  const minutes = Math.round(seconds / 60)
  return [unit(Math.floor(minutes / 60), 'h'), ...(minutes % 60 ? [unit(minutes % 60, 'min')] : [])].join(' ')
}

/** `2100m 36s`, as a report writes the time from start to end, in milliseconds. */
export function clock(duration: string | null | undefined): number | null {
  const found = /^(?:(\d+)m\s*)?(?:(\d+)s)?$/.exec((duration ?? '').trim())
  return found && (found[1] || found[2]) ? (Number(found[1] ?? 0) * 60 + Number(found[2] ?? 0)) * SECOND : null
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** `2026-12-24` as `24 Dec 2026`, and two dates as `16 to 24 Dec 2026` or `30 Nov to 24 Dec 2026`. */
export function onDays(first: string, last = first): string {
  const [from, to] = [first, last].map((date) => date.split('-').map(Number))
  const end = `${to[2]} ${MONTHS[to[1] - 1]} ${to[0]}`
  if (first === last) return end
  if (from[0] !== to[0]) return `${from[2]} ${MONTHS[from[1] - 1]} ${from[0]} to ${end}`
  return `${from[2]}${from[1] === to[1] ? '' : ` ${MONTHS[from[1] - 1]}`} to ${end}`
}

const nameOf = (path: string) => { const name = path.replace(/^<|>$/g, '').split('/').pop() ?? ''; try { return decodeURIComponent(name) } catch { return name } }

/** A text without the folders of the machine that the run worked on. Of a path there only the name of the file stays, and of a library's file its place in the library. An address on the web stays whole. */
export const withoutFolders = (text: string) => text.replace(/(^|[^\w./-])\/(?:home|tmp|mnt|private|var|Users|workspace|root|opt|usr|work|io)\/([^\s`'")>\],;]+)/g, (_, before: string, path: string) => {
  const end = /[.:]+$/.exec(path)?.[0] ?? ''
  const file = path.slice(0, path.length - end.length)
  return before + (file.includes('/site-packages/') ? file.split('/site-packages/').pop() : nameOf(file)) + end
})

/** What a model wrote about its answer, without the marks of its formatting and without the folders of the machine that it worked on. */
export function plainText(text: string): string {
  return withoutFolders(text.replace(/\[([^\]\n]+)\]\((?:<[^>\n]*>?|[^()\s]*(?:\([^()\s]*\)[^()\s]*)*)\)?/g, '$1'))
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/(^|[\s(])\*([^*\s][^*\n]*)\*(?=[\s).,;:]|$)/g, '$1$2')
    .replace(/`([^`\n]*)`/g, '$1')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .replace(/^([ \t]*)[-*][ \t]+/gm, '$1• ')
    .replace(/\*\*|`{1,3}/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export type Sort = 'job' | 'sector' | 'outcome' | 'score' | 'own' | 'files' | 'ms' | 'solving' | 'grading' | 'id'
export interface Choice { sort: Sort; down: boolean; sector: string; view: string; words: string }

const BANDS = [
  { id: 'high', name: '90 to 100', test: (score: number) => score >= 90 },
  { id: 'middle', name: '50 to 90', test: (score: number) => score >= 50 && score < 90 },
  { id: 'low', name: 'Below 50', test: (score: number) => score < 50 },
]
const LOW_OWN = 5
export const REFUSED = "Did not pass the model's own check"

export interface View { id: string; name: string; tasks: number; test: (row: RunRow) => boolean }
export const becauseOf = (reason: string) => `why:${reason}`

/** What the list of tasks can be narrowed down to, in groups, each with its number of tasks. Nothing that would leave an empty table. */
export function viewsOf(rows: readonly RunRow[]): { group: string; views: View[] }[] {
  const some = (id: string, name: string, test: View['test']): View => ({ id, name, test, tasks: rows.filter(test).length })
  const judged = rows.some(({ state }) => state === 'judged')
  return [
    { group: '', views: [some('all', 'All tasks', () => true)] },
    { group: 'What became of it', views: [some('once', 'Finished at once', ({ outcome }) => outcome === 'once'), some('again', 'Finished after another try', ({ outcome }) => outcome === 'again'), some('lost', 'Not finished', ({ outcome }) => outcome === 'lost'), some('unchecked', REFUSED, ({ unchecked }) => unchecked)] },
    { group: 'Not finished, why', views: reasonsOfRun(rows).map(({ name }) => some(becauseOf(name), name, ({ reason }) => reason?.name === name)) },
    { group: "Judge's score", views: judged ? [...BANDS.map(({ id, name, test }) => some(id, name, ({ state, score }) => state === 'judged' && test(score as number))), some('none', 'No judged score', ({ state }) => state !== 'judged')] : [] },
    { group: 'Own score', views: [some('own', `${LOW_OWN} of 10 or less`, ({ own }) => own !== null && own <= LOW_OWN)] },
  ].map(({ group, views }) => ({ group, views: views.filter(({ tasks }) => tasks > 0) })).filter(({ views }) => views.length)
}

/** The rows a reader asked for, in the order they asked for. A row without the value that it is sorted by comes last. */
export function arrange<Row extends RunRow & { solving?: number | null; grading?: number | null; task?: { task_id: string; sector: string } }>(rows: readonly Row[], { sort, down, sector, view, words }: Choice): Row[] {
  const asked = words.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const test = viewsOf(rows).flatMap(({ views }) => views).find(({ id }) => id === view)?.test ?? (() => true)
  const value = (row: Row) => (sort === 'outcome' ? ORDER[row.outcome] : row[sort] ?? null)
  return rows
    .filter((row) => (!sector || row.sector === sector) && test(row))
    .filter((row) => { const text = `${row.job} ${row.sector} ${row.task?.sector ?? ''} ${row.task?.task_id ?? row.id} ${row.why ?? ''} ${row.reason?.recorded ?? ''}`.toLowerCase(); return asked.every((word) => text.includes(word)) })
    .sort((a, b) => {
      const [one, two] = [value(a), value(b)]
      if (one === null || two === null) return one === two ? a.id.localeCompare(b.id, 'en') : one === null ? 1 : -1
      const order = typeof one === 'number' ? one - (two as number) : one.localeCompare(two as string, 'en')
      return (down ? -order : order) || a.id.localeCompare(b.id, 'en')
    })
}
