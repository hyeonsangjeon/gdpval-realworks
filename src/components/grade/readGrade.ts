/**
 * What the page of one grading draws, worked out from the rows of the published
 * grade. This file imports nothing, so a test can load it alone.
 */

/** Read by the judge, 0 without the judge, or no score at all. */
export type State = 'judged' | 'zero' | 'none'

interface GradedTask { task_id: string; avg_score: number | null; pct_exact?: number; error: boolean; reached_judge?: boolean; outcome?: string; qa_score?: number | null }
/** What the first page's file knows about a task: its job, and how the full runs did on it. */
interface KnownTask { id: string; sector: string; job: string; scores: readonly (number | null)[]; states: readonly State[]; why: readonly (string | null)[] }

export interface Row {
  id: string
  job: string | null
  sector: string | null
  score: number | null
  state: State
  /** Why there is no judged score. */
  why: string | null
  /** The score of the other run on this task, where the judge read both and neither answer holds content of the answer key. */
  other: number | null
  /** One of the two answers holds content of the answer key. */
  marked: boolean
  /** The score the model gave its own work, 0 to 10. */
  own: number | null
}

/** Why a task has no judged score, for a grading without a record of its own that says more. */
const WHY: Record<string, string> = {
  no_deliverable: 'No file was left',
  inference_failed: "The model's program broke off",
  format_unmet: 'Our grader found no file of the type that it looked for',
  not_selected: 'Our grader could not choose the file',
  grading_error: 'The grading ended with an error',
  score_not_recorded: 'No score was recorded',
}
export const whyNoScore = (outcome: string | undefined) => WHY[outcome ?? ''] ?? 'No reason was recorded'

/** The exact score of a row in percent. `avg_score` is snapped near 0 and 100, and `pct_exact` stands beside it there. */
export const exactScore = (task: GradedTask) => (task.error || task.avg_score === null ? null : task.pct_exact ?? task.avg_score * 100)

/**
 * The rows of the page. `run` is the place of this grading among the full runs,
 * or -1, and `other` the place of the run beside it. A task is compared only
 * where the judge read both answers and neither holds content of the answer key.
 */
export function rowsOf(tasks: readonly GradedTask[], known: readonly KnownTask[], run: number, other: number | null, marked: ReadonlySet<string>): Row[] {
  const of = new Map(known.map((task) => [task.id, task]))
  return tasks.map((task) => {
    const id = task.task_id.slice(0, 8)
    const about = of.get(id)
    const score = exactScore(task)
    // The rule of isUnreadZero in src/lib/scoreBasis.js.
    const state: State = score === null ? 'none' : task.reached_judge === false && task.outcome !== 'unclassified' ? 'zero' : 'judged'
    const beside = other === null || !about || state !== 'judged' || about.states[other] !== 'judged' ? null : about.scores[other]
    return {
      id,
      job: about?.job ?? null,
      sector: about?.sector ?? null,
      score,
      state,
      why: state === 'judged' ? null : (run >= 0 ? about?.why[run] : null) ?? whyNoScore(task.outcome),
      other: marked.has(id) ? null : beside,
      marked: marked.has(id) && beside !== null,
      own: task.qa_score ?? null,
    }
  })
}

/** On how many tasks a second model listened to the sound for the judge. The bill of a task names every model that was asked. */
export const heardBy = (tasks: readonly { grading_cost?: unknown }[], listener: string): number => tasks.filter(({ grading_cost: bill }) => ((bill as { components?: { deployment?: string | null }[] } | null | undefined)?.components ?? []).some(({ deployment }) => deployment === listener)).length

const mean = (values: readonly number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null)

/** How many judged tasks lie in each step of ten points. 100 belongs to the last one. */
export function steps(rows: readonly Row[]): number[] {
  const counts = Array<number>(10).fill(0)
  for (const { state, score } of rows) if (state === 'judged') counts[Math.min(9, Math.max(0, Math.floor((score as number) / 10)))] += 1
  return counts
}

/** The middle score of the judged tasks. */
export function median(rows: readonly Row[]): number | null {
  const scores = rows.flatMap(({ state, score }) => (state === 'judged' ? [score as number] : [])).sort((a, b) => a - b)
  if (!scores.length) return null
  const half = scores.length >> 1
  return scores.length % 2 ? scores[half] : (scores[half - 1] + scores[half]) / 2
}

/**
 * How many points two sectors can lie apart by chance alone (95%), or, with a run beside this one, the two models
 * within a sector. Worked out from the spread of the tasks inside the sectors.
 */
export function chanceGap(rows: readonly Row[], compare: boolean): number | null {
  const groups = new Map<string, number[]>()
  for (const { sector, state, score, other } of rows) if (sector && state === 'judged' && (!compare || other !== null)) groups.set(sector, [...(groups.get(sector) ?? []), (score as number) - (compare ? (other as number) : 0)])
  const all = [...groups.values()]
  const free = all.reduce((sum, some) => sum + some.length - 1, 0)
  if (free < 1) return null
  const spread = Math.sqrt(all.reduce((sum, some) => { const middle = mean(some) as number; return sum + some.reduce((more, value) => more + (value - middle) ** 2, 0) }, 0) / free)
  const size = all.length / all.reduce((sum, some) => sum + 1 / some.length, 0)
  return 1.96 * spread * Math.sqrt((compare ? 1 : 2) / size)
}

/** A score as a whole number. One just under 100 or just over 0 is not rounded to the end that it did not reach. */
export const whole = (value: number) => ((value < 100 && value >= 99.5) || (value > 0 && value < 0.5) ? value.toFixed(1) : value.toFixed(0))

export interface Sector { name: string; tasks: number; own: number; other: number | null }

/** The average of every sector, best first. With a run beside it both averages stand on the same tasks. */
export function sectorsOf(rows: readonly Row[], compare: boolean): Sector[] {
  const names = [...new Set(rows.flatMap(({ sector }) => (sector ? [sector] : [])))]
  return names.flatMap((name) => {
    const some = rows.filter((row) => row.sector === name && row.state === 'judged' && (!compare || row.other !== null))
    const own = mean(some.map((row) => row.score as number))
    return own === null ? [] : [{ name, tasks: some.length, own, other: compare ? mean(some.map((row) => row.other as number)) : null }]
  }).sort((a, b) => b.own - a.own || a.name.localeCompare(b.name, 'en'))
}

/** The judged tasks with the lowest scores. */
export const lowest = (rows: readonly Row[], count: number) => rows.filter(({ state }) => state === 'judged').sort((a, b) => (a.score as number) - (b.score as number) || a.id.localeCompare(b.id, 'en')).slice(0, count)

/** The tasks without a judged score, by reason, those that count as 0 apart from those that were left out. The largest group first. */
export function lost(rows: readonly Row[]): { why: string; zero: boolean; rows: Row[] }[] {
  const groups = new Map<string, { why: string; zero: boolean; rows: Row[] }>()
  for (const row of rows) {
    if (row.state === 'judged') continue
    const zero = row.state === 'zero'
    const key = `${zero} ${row.why}`
    if (!groups.has(key)) groups.set(key, { why: row.why as string, zero, rows: [] })
    groups.get(key)?.rows.push(row)
  }
  return [...groups.values()].sort((a, b) => Number(a.zero) - Number(b.zero) || b.rows.length - a.rows.length || a.why.localeCompare(b.why, 'en'))
}

/** For every score that the model gave its own work, the scores of the judge. */
export function ownScores(rows: readonly Row[]): { own: number; judged: number[]; average: number }[] {
  const groups = new Map<number, number[]>()
  for (const { own, state, score } of rows) if (own !== null && state === 'judged') groups.set(own, [...(groups.get(own) ?? []), score as number])
  return [...groups].map(([own, judged]) => ({ own, judged, average: mean(judged) as number })).sort((a, b) => b.own - a.own)
}

export type Sort = 'job' | 'sector' | 'score' | 'gap' | 'own' | 'id'
export type Band = 'all' | 'none' | 'low' | 'middle' | 'high'
export const BANDS: readonly { id: Band; name: string }[] = [
  { id: 'all', name: 'All scores' },
  { id: 'high', name: '90 to 100' },
  { id: 'middle', name: '50 to 90' },
  { id: 'low', name: 'Below 50' },
  { id: 'none', name: 'No judged score' },
]
export const bandOf = ({ state, score }: Row): Band => (state !== 'judged' ? 'none' : (score as number) >= 90 ? 'high' : (score as number) >= 50 ? 'middle' : 'low')
export const gapOf = (row: Row) => (row.other === null ? null : (row.score as number) - row.other)

export interface Choice { sort: Sort; down: boolean; sector: string; band: Band; words: string }

/** The rows a reader asked for, in the order they asked for. A row without the value that it is sorted by always comes last. */
export function arrange<T extends Row & { task?: { part?: string } }>(rows: readonly T[], { sort, down, sector, band, words }: Choice): T[] {
  // A row holds the first 8 characters of its id: a whole id that somebody pastes is cut to them.
  const asked = words.trim().toLowerCase().split(/\s+/).filter(Boolean).map((word) => (/^[0-9a-f]{8}-/.test(word) ? word.slice(0, 8) : word))
  const value = (row: T) => (sort === 'gap' ? gapOf(row) : row[sort])
  return rows
    .filter((row) => (!sector || row.sector === sector) && (band === 'all' || bandOf(row) === band))
    .filter((row) => { const text = `${row.job ?? ''} ${row.sector ?? ''} ${row.id} ${row.why ?? ''} ${row.task?.part ?? ''}`.toLowerCase(); return asked.every((word) => text.includes(word)) })
    .sort((a, b) => {
      const [one, two] = [value(a), value(b)]
      if (one === null || two === null) return one === two ? a.id.localeCompare(b.id, 'en') : one === null ? 1 : -1
      const order = typeof one === 'number' ? one - (two as number) : one.localeCompare(two as string, 'en')
      return (down ? -order : order) || a.id.localeCompare(b.id, 'en')
    })
}

export interface Label { x: number; width: number }

/** Where labels go that are centred on a line: each on the first row where it does not touch another, and never past the ends. */
export function settle(labels: readonly Label[], width: number, apart = 10): { left: number; row: number }[] {
  const ends: number[] = []
  const places = labels.map(() => ({ left: 0, row: 0 }))
  for (const { label, index } of labels.map((label, index) => ({ label, index })).sort((a, b) => a.label.x - b.label.x)) {
    const left = Math.max(0, Math.min(width - label.width, label.x - label.width / 2))
    let row = ends.findIndex((end) => end + apart <= left)
    if (row < 0) row = ends.length
    ends[row] = left + label.width
    places[index] = { left, row }
  }
  return places
}
