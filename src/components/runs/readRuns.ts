/**
 * The list of runs, as `scripts/aggregate-runs.mjs` writes it: what a reader can
 * ask of it, and where the dots of its charts go. This file imports nothing, so a
 * test can load it alone and count what a chart draws.
 */

export interface Run {
  run: string
  model: string
  /** The first and the last day. A run that was put together from several has more than one. */
  from: string
  date: string
  seconds: number | null
  /** Of how many runs it was put together. */
  runs: number | null
  /** The run that tried the failed tasks again, with how many tasks, and how many of them finished there. */
  again: [string, number, number] | null
  tasks: number
  finished: number
  /** The average score from 0 to 10 that the model gave its own answers. */
  own: number | null
  /** For each sector: tasks, how many finished, and the model's own score there. */
  sectors: [number, number, number | null][]
  page: boolean
  hidden: boolean
  grade: string | null
  judge: string | null
  score: number | null
  /** How many tasks stand in the average, and how many of them the judge read. The others count as 0. */
  counted: number | null
  read: number | null
  different: string
}
export interface Repeat { runs: string[]; tasks: { id: string; job: string; scores: (number | null)[] }[] }
export interface RunsFile { schema: string; generated: string; all: number; sectors: string[]; runs: Run[]; repeat: Repeat | null }

export function readRuns(file: RunsFile): RunsFile {
  if (file?.schema !== 'runs-v1') throw new Error('the list of runs has a form that this page does not know')
  if (!file.runs?.length || !file.sectors?.length || !file.all) throw new Error('a part of the list of runs is missing')
  return file
}

export type Sort = 'model' | 'date' | 'tasks' | 'finished' | 'score' | 'own' | 'time'
/** What the reader asked for. `down` puts the largest, or the newest, on top. */
export interface Choice { sort: Sort; down: boolean; model: string; judged: boolean; full: boolean; words: string }

export const START: Choice = { sort: 'date', down: true, model: '', judged: false, full: false, words: '' }
const SORTS: readonly Sort[] = ['model', 'date', 'tasks', 'finished', 'score', 'own', 'time']
/** The first click on a name puts the letter A or the largest value on top. */
export const firstDown = (sort: Sort) => sort !== 'model'

/** The choice in an address: `?tab=runs&model=gpt-5.4&judged=1&full=1&sort=-score&q=audio`. A minus puts the largest on top. */
export function choiceIn(search: URLSearchParams): Choice {
  const asked = search.get('sort') ?? ''
  const sort = SORTS.find((name) => name === asked.replace('-', ''))
  return {
    sort: sort ?? START.sort,
    down: sort ? asked.startsWith('-') : START.down,
    model: search.get('model') ?? '',
    judged: search.get('judged') === '1',
    full: search.get('full') === '1',
    words: search.get('q') ?? '',
  }
}

/** The same address with another choice. What the list starts with is left out, and what is not its own stays. */
export function addressOf(search: URLSearchParams, { sort, down, model, judged, full, words }: Choice): URLSearchParams {
  const next = new URLSearchParams(search)
  const put = (name: string, value: string) => (value ? next.set(name, value) : next.delete(name))
  put('model', model)
  put('judged', judged ? '1' : '')
  put('full', full ? '1' : '')
  put('sort', sort === START.sort && down === START.down ? '' : `${down ? '-' : ''}${sort}`)
  put('q', words)
  return next
}

/** The part of its tasks that a run finished, from 0 to 1. */
export const share = ({ finished, tasks }: Pick<Run, 'finished' | 'tasks'>) => finished / tasks

const valueOf = (run: Run, sort: Sort): string | number | null => (sort === 'finished' ? share(run) : sort === 'time' ? run.seconds : run[sort])

const newest = (a: Run, b: Run) => b.date.localeCompare(a.date, 'en') || b.run.localeCompare(a.run, 'en')
/** Some runs from the first to the latest. */
export const byDate = <T extends Run>(runs: readonly T[]) => [...runs].sort((a, b) => newest(b, a))

/** The runs a reader asked for, in the order they asked for. A run without the value comes last both ways, and equal ones stand newest first. */
export function arrange(runs: readonly Run[], { sort, down, model, judged, full, words }: Choice, all: number): Run[] {
  const asked = words.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return runs
    .filter((run) => (!model || run.model === model) && (!judged || run.score !== null) && (!full || run.tasks === all))
    .filter((run) => { const text = `${run.model} ${run.run} ${run.different} ${run.again?.[0] ?? ''} ${days(run)}`.toLowerCase(); return asked.every((word) => text.includes(word)) })
    .sort((a, b) => {
      const [one, two] = [valueOf(a, sort), valueOf(b, sort)]
      if (one === null || two === null) return one === two ? newest(a, b) : one === null ? 1 : -1
      const order = typeof one === 'number' ? one - (two as number) : one.localeCompare(two as string, 'en')
      return (down ? -order : order) || newest(a, b)
    })
}

/** The models in the order of their first run. */
export const modelsOf = (runs: readonly Run[]) => [...new Set([...runs].sort((a, b) => a.from.localeCompare(b.from, 'en') || a.run.localeCompare(b.run, 'en')).map(({ model }) => model))]

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const parts = (date: string) => { const [year, month, day] = date.split('-').map(Number); return { year, month, day } }
/** `2026-12-24` as `24 Dec`. */
export const dayOf = (date: string) => { const { month, day } = parts(date); return `${day} ${MONTHS[month - 1].slice(0, 3)}` }
/** The days of a run without the year: `24 Dec`, `5 to 7 Dec` or `30 Nov to 2 Dec`. */
export const dates = ({ from, date }: Pick<Run, 'from' | 'date'>) => (from === date ? dayOf(date) : `${from.slice(0, 7) === date.slice(0, 7) ? parts(from).day : dayOf(from)} to ${dayOf(date)}`)
export const days = (run: Pick<Run, 'from' | 'date'>) => `${dates(run)} ${run.date.slice(0, 4)}`
/** The last day with its year, in one piece, for a narrow column. */
export const lastDay = ({ date }: Pick<Run, 'date'>) => days({ from: date, date }).replace(/ /g, '\u00a0')
export const monthName = (date: string) => MONTHS[parts(date).month - 1]

const DAY = 86_400_000
export const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY
const dateAt = (day: number) => new Date(day * DAY).toISOString().slice(0, 10)

/** The last day of the month of a date, where an axis can end. */
export const monthEnd = (date: string) => { const { year, month } = parts(date); return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) }

/** A stretch of days on the date axis, with where it starts and how wide it is drawn. */
export interface Panel { from: number; to: number; x: number; width: number }

/**
 * A date axis in stretches: weeks with many runs get more room than months with
 * few. Inside a stretch a day always has the same width. `rooms` says which part of
 * the whole width each of them gets.
 */
export function panels(stretches: readonly (readonly [string, string])[], rooms: readonly number[], left: number, right: number, gap: number): Panel[] {
  const free = right - left - gap * (stretches.length - 1)
  let x = left
  return stretches.map(([from, to], index) => {
    const panel = { from: dayNumber(from), to: dayNumber(to), x, width: free * rooms[index] }
    x += panel.width + gap
    return panel
  })
}
/** Where a day stands. A day between two stretches belongs to none, and that is a mistake of the chart. */
export function placeOf(date: string, axis: readonly Panel[]): number {
  const day = dayNumber(date)
  const panel = axis.find(({ from, to }) => day >= from && day <= to)
  if (!panel) throw new Error(`the axis has no place for ${date}`)
  return panel.x + ((day - panel.from) / (panel.to - panel.from)) * panel.width
}
/** The first day of every month in a stretch. */
export function monthsIn({ from, to }: Panel): string[] {
  const first: string[] = []
  for (let { year, month } = parts(dateAt(from)); ; month += 1) {
    if (month > 12) { month = 1; year += 1 }
    const date = `${year}-${String(month).padStart(2, '0')}-01`
    if (dayNumber(date) > to) return first
    if (dayNumber(date) >= from) first.push(date)
  }
}

export interface Dot { x: number; y: number; r: number }

/**
 * Moves dots that would lie on each other apart, so that each can be seen and hit.
 * A dot keeps its value: it moves sideways, to stand a few days beside its date, or
 * with `upright` up and down inside its row. Largest first, each as little as it takes.
 */
export function apart(dots: readonly Dot[], upright = false): Dot[] {
  const placed: Dot[] = []
  const out = [...dots]
  const order = dots.map((dot, index) => ({ dot, index })).sort((a, b) => b.dot.r - a.dot.r || a.dot.x - b.dot.x || a.index - b.index)
  for (const { dot, index } of order) {
    const moved = (by: number) => (upright ? { ...dot, y: dot.y + by } : { ...dot, x: dot.x + by })
    const free = (one: Dot) => placed.every((other) => Math.hypot(other.x - one.x, other.y - one.y) >= other.r + one.r + 1)
    let by = 0
    while (!free(moved(by)) && Math.abs(by) < 60) by = by > 0 ? -by : -by + 0.5
    out[index] = moved(by)
    placed.push(out[index])
  }
  return out
}

export interface Box { left: number; top: number; width: number; height: number }

const between = (least: number, value: number, most: number) => Math.max(least, Math.min(value, most))

/**
 * Where the words of a dot go: below it, above it, right or left of it, whichever is
 * first free of other dots and other words. `frame` is the box that they stay in.
 */
export function besideDot(dot: Dot, { width, height }: { width: number; height: number }, dots: readonly Dot[], words: readonly Box[], frame: Box): Box {
  const away = dot.r + 3
  const middle = between(frame.left, dot.x - width / 2, frame.left + frame.width - width)
  const places = [
    { left: middle, top: dot.y + away },
    { left: middle, top: dot.y - away - height },
    { left: dot.x + away, top: dot.y - height / 2 },
    { left: dot.x - away - width, top: dot.y - height / 2 },
  ].map((place) => ({ ...place, width, height }))
  const meets = (one: Box, two: Box) => one.left < two.left + two.width && two.left < one.left + one.width && one.top < two.top + two.height && two.top < one.top + one.height
  const boxes = [...words, ...dots.filter((other) => other !== dot).map(({ x, y, r }) => ({ left: x - r, top: y - r, width: 2 * r, height: 2 * r }))]
  const outside = ({ left, top }: Box) => left < frame.left || top < frame.top || left + width > frame.left + frame.width || top + height > frame.top + frame.height
  const cost = (place: Box) => boxes.filter((box) => meets(place, box)).length + (outside(place) ? 100 : 0)
  return places.reduce((best, place) => (cost(place) < cost(best) ? place : best))
}

/** The smallest and the largest of some runs by a value, the older one where two are equal. */
export function ends(runs: readonly Run[], value: (run: Run) => number): [Run, Run] {
  const order = [...runs].sort((a, b) => value(a) - value(b) || newest(b, a))
  return [order[0], order.filter((run) => value(run) === value(order[order.length - 1]))[0]]
}

const mean = (values: readonly number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null)
/** The average of each run over the repeated tasks that have a score, with or without one of them. */
export const averages = ({ runs, tasks }: Repeat, without?: string) => runs.map((_, run) => mean(tasks.flatMap(({ id, scores }) => (id === without || scores[run] === null ? [] : [scores[run] as number]))))
/** The task whose scores lie furthest apart. */
export function widest({ tasks }: Repeat) {
  const range = ({ scores }: Repeat['tasks'][number]) => { const some = scores.filter((score): score is number => score !== null); return some.length ? Math.max(...some) - Math.min(...some) : 0 }
  return tasks.reduce((best, task) => (range(task) > range(best) ? task : best))
}

export type Shown = 'finished' | 'own'
/** How strongly a field stands out for the part of its tasks that is missing: from 0, none, to 5, more than two in five. */
const MISSING = [0, 0.05, 0.12, 0.2, 0.4]
export const shadeMissing = (part: number) => { const step = MISSING.findIndex((most) => part <= most + 1e-9); return step < 0 ? 5 : step }
/** The step of the shade, from 0 to 5, for a score that a model gave itself. */
export const shadeOwn = (score: number) => Math.max(0, Math.min(5, Math.floor((score - 4.5) / 0.5)))
