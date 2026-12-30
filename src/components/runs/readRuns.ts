/**
 * The list of runs, as `scripts/aggregate-runs.mjs` writes it: what a reader can
 * ask of it, and where the dots of its charts go. This file imports nothing, so a
 * test can load it alone and count what a chart draws.
 */

export interface Run {
  run: string
  model: string
  /** The day it started. Where it has several parts, `from` is the start of the first and `date` the start of the last one. */
  from: string
  date: string
  /** Set where no record says when the run ran. Then both days are the day on which it was judged. */
  dayOfJudging?: true
  /** null where the run did not record its time. */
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
  /** The average of the judge. A run can have been judged without any score. */
  score: number | null
  /** How many tasks stand in the average, and how many of them the judge read. The others count as 0. */
  counted: number | null
  read: number | null
  different: string
}
/** The same few tasks, done by several runs. `noFile` says that a score is missing only where a run left no file. */
export interface Repeat { runs: string[]; noFile: boolean; tasks: { id: string; job: string; scores: (number | null)[] }[] }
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

/** The choice in an address: `?tab=runs&model=gpt-5.4&judged=1&full=1&sort=-score&q=sound`. A minus puts the largest on top. */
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
export const modelsOf = (runs: readonly Pick<Run, 'model' | 'run' | 'from'>[]) => [...new Set([...runs].sort((a, b) => a.from.localeCompare(b.from, 'en') || a.run.localeCompare(b.run, 'en')).map(({ model }) => model))]

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const parts = (date: string) => { const [year, month, day] = date.split('-').map(Number); return { year, month, day } }
/** `2026-12-24` as `24 Dec`. */
export const dayOf = (date: string) => { const { month, day } = parts(date); return `${day} ${MONTHS[month - 1].slice(0, 3)}` }
/** The days of a run without the year of the last one: `24 Dec`, `5 to 7 Dec`, `30 Nov to 2 Dec` or `24 Dec 2026 to 4 Jan`. */
export const dates = ({ from, date }: Pick<Run, 'from' | 'date'>) => (from === date ? dayOf(date) : `${from.slice(0, 7) === date.slice(0, 7) ? parts(from).day : dayOf(from)}${from.slice(0, 4) === date.slice(0, 4) ? '' : ` ${from.slice(0, 4)}`} to ${dayOf(date)}`)
export const days = (run: Pick<Run, 'from' | 'date'>) => `${dates(run)} ${run.date.slice(0, 4)}`
/** The day at which the dot of a run stands, with its year and in one piece, for a narrow column. */
export const dotDay = ({ date }: Pick<Run, 'date'>) => days({ from: date, date }).replace(/ /g, '\u00a0')
export const monthName = (date: string) => MONTHS[parts(date).month - 1]

const between = (least: number, value: number, most: number) => Math.max(least, Math.min(value, most))

const DAY = 86_400_000
export const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY
const dateAt = (day: number) => new Date(day * DAY).toISOString().slice(0, 10)

/** The last day of the month of a date, where an axis can end. */
export const monthEnd = (date: string) => { const { year, month } = parts(date); return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) }

/** A date some days later. */
export const later = (date: string, by: number) => dateAt(dayNumber(date) + by)

/** A stretch of days on the date axis, with where its frame starts and how wide it is drawn. `room` lies between the frame and the first or the last day. */
export interface Panel { from: number; to: number; x: number; width: number; room: number }

/**
 * A date axis in stretches: weeks with many runs get more room than months with
 * few. Inside a stretch a day always has the same width. `shares` says which part of
 * the whole width each of them gets, and `room` is as wide as the largest dot, so
 * that a dot of the first or the last day stands inside the frame.
 */
export function panels(stretches: readonly (readonly [string, string])[], shares: readonly number[], left: number, right: number, gap: number, room = 0): Panel[] {
  const free = right - left - gap * (stretches.length - 1)
  let x = left
  return stretches.map(([from, to], index) => {
    const panel = { from: dayNumber(from), to: dayNumber(to), x, width: free * shares[index], room }
    x += panel.width + gap
    return panel
  })
}
/** Where a day stands. A day outside of all stretches stands at the nearest end of one. */
export function placeOf(date: string, axis: readonly Panel[]): number {
  const day = dayNumber(date)
  const away = ({ from, to }: Panel) => Math.max(from - day, day - to, 0)
  const { from, to, x, width, room } = axis.reduce((best, panel) => (away(panel) < away(best) ? panel : best))
  return x + room + ((between(from, day, to) - from) / Math.max(1, to - from)) * (width - 2 * room)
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

/** Dots of one row that would lie on each other move up and down, each as little as it takes, so that each can be seen and hit. */
export function apart(dots: readonly Dot[]): Dot[] {
  const placed: Dot[] = []
  for (const dot of dots) {
    const free = (y: number) => placed.every((other) => Math.hypot(other.x - dot.x, other.y - y) >= other.r + dot.r + 1)
    let by = 0
    while (!free(dot.y + by)) by = by > 0 ? -by : -by + 0.5
    placed.push({ ...dot, y: dot.y + by })
  }
  return placed
}

/**
 * Dots by date, the first one first. Those that would lie on each other move to
 * both sides, so that each can be seen and hit. A dot keeps its value, it stays in
 * the frame of its stretch, and no run ever stands left of an earlier one.
 */
export function sideBySide(dots: readonly Dot[], axis: readonly Panel[]): Dot[] {
  const home = dots.map(({ x }) => axis.find((panel) => x <= panel.x + panel.width) ?? axis[axis.length - 1])
  // How far right of a dot a later one has to stand. Dots of two stretches are apart anyway.
  const gap = (one: number, two: number) => (home[one] === home[two] ? Math.sqrt(Math.max(0, (dots[one].r + dots[two].r + 1) ** 2 - (dots[one].y - dots[two].y) ** 2)) : -Infinity)
  const toRight = (places: readonly number[]) => {
    const done: number[] = []
    places.forEach((x, at) => done.push(Math.max(x, home[at].x + dots[at].r, ...done.map((before, index) => before + gap(index, at)))))
    return done
  }
  const toLeft = (places: readonly number[]) => {
    const done = [...places]
    for (let at = done.length - 1; at >= 0; at -= 1) done[at] = Math.min(done[at], home[at].x + home[at].width - dots[at].r, ...done.slice(at + 1).map((after, index) => after - gap(at, at + 1 + index)))
    return done
  }
  // Moved only to the right, or only to the left, the dots keep these gaps. So they do halfway between.
  const own = dots.map(({ x }) => x)
  const [right, left] = [toRight(own), toLeft(own)]
  const places = toLeft(toRight(own.map((_, at) => (right[at] + left[at]) / 2)))
  return dots.map((dot, at) => ({ ...dot, x: places[at] }))
}

export interface Box { left: number; top: number; width: number; height: number }

/** The words of a dot: how much room they take, the box that they stay in, and whether they stand rather above the dot than below it. */
export interface Words { dot: Dot; width: number; height: number; frame: Box; above?: boolean }

/** The first free place for the words of a dot, below it, above it, right or left of it, or null where all of them are taken by other words. */
function besideDot({ dot, width, height, frame, above }: Words, dots: readonly Dot[], taken: readonly Box[]): Box | null {
  const away = dot.r + 3
  const middle = between(frame.left, dot.x - width / 2, frame.left + frame.width - width)
  const upright = [{ left: middle, top: dot.y + away }, { left: middle, top: dot.y - away - height }]
  const places = [
    ...(above ? upright.reverse() : upright),
    { left: dot.x + away, top: dot.y - height / 2 },
    { left: dot.x - away - width, top: dot.y - height / 2 },
  ].map((place) => ({ ...place, width, height }))
  const meets = (one: Box, two: Box, gap = 0) => one.left < two.left + two.width + gap && two.left < one.left + one.width + gap && one.top < two.top + two.height + gap && two.top < one.top + one.height + gap
  const inside = ({ left, top }: Box) => left >= frame.left && top >= frame.top && left + width <= frame.left + frame.width && top + height <= frame.top + frame.height
  const others = dots.filter((other) => other !== dot).map(({ x, y, r }) => ({ left: x - r, top: y - r, width: 2 * r, height: 2 * r }))
  const covers = (place: Box) => others.filter((other) => meets(place, other)).length
  return places
    .filter((place) => inside(place) && !taken.some((other) => meets(place, other, 3)))
    .reduce<Box | null>((best, place) => (best && covers(best) <= covers(place) ? best : place), null)
}

/**
 * Where the words of some dots go, from the first run to the latest. They stay in
 * their frames and never lie on each other, and on another dot only where nothing
 * else is free. Where many runs stand close together, some get no words (null).
 * Then the latest one chooses first, so that it is an older run that goes without.
 */
export function besideDots(some: readonly Words[], dots: readonly Dot[]): (Box | null)[] {
  const choose = (order: readonly Words[]) => {
    const taken: Box[] = []
    const places = new Map(order.map((words) => {
      const place = besideDot(words, dots, taken)
      if (place) taken.push(place)
      return [words, place]
    }))
    return some.map((words) => places.get(words) ?? null)
  }
  const places = choose(some)
  return places.includes(null) ? choose([...some].reverse()) : places
}

/** The smallest and the largest of some runs by a value, the older one where two are equal. None of no runs. */
export function ends<T extends Run>(runs: readonly T[], value: (run: T) => number): [T, T] | null {
  if (!runs.length) return null
  const order = [...runs].sort((a, b) => value(a) - value(b) || newest(b, a))
  return [order[0], order.filter((run) => value(run) === value(order[order.length - 1]))[0]]
}

/** How many tasks of a run had failed before another run tried some of them again. */
export const failedAtFirst = ({ tasks, finished, again }: Pick<Run, 'tasks' | 'finished' | 'again'>) => tasks - finished + (again?.[2] ?? 0)

/** Tasks that stand in the average as 0 although the judge did not read them. */
export const unread = ({ counted, read }: Pick<Run, 'counted' | 'read'>) => (counted ?? 0) - (read ?? 0)
/** The run that has more of them than all others together, if there is one. */
export function mostUnread(runs: readonly Run[]): Run | null {
  const all = runs.reduce((sum, run) => sum + unread(run), 0)
  return runs.find((run) => unread(run) * 2 > all) ?? null
}

const mean = (values: readonly number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null)
/** The same tasks without the scores that nobody should compare: `left` says which answer of which run is left out. */
export const withoutAnswers = (repeat: Repeat, left: (run: string, task: string) => boolean): Repeat => ({ ...repeat, tasks: repeat.tasks.map((task) => ({ ...task, scores: task.scores.map((score, at) => (left(repeat.runs[at], task.id) ? null : score)) })) })
/** The average of each run over the repeated tasks that have a score, with or without one of them. */
export const averages = ({ runs, tasks }: Repeat, without?: string) => runs.map((_, run) => mean(tasks.flatMap(({ id, scores }) => (id === without || scores[run] === null ? [] : [scores[run] as number]))))
/** Over how many tasks these averages go, with or without one task. */
export const bases = ({ runs, tasks }: Repeat, without?: string) => runs.map((_, run) => tasks.filter(({ id, scores }) => id !== without && scores[run] !== null).length)
/** Do these averages all cover the same tasks? */
export const sameBase = ({ tasks }: Repeat) => tasks.every(({ scores }) => scores.every((score) => (score === null) === (scores[0] === null)))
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
