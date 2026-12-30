/**
 * The first screen's data, as `scripts/aggregate-results.mjs` writes it, and
 * where its dots and squares go. This file imports nothing, so a test can load
 * it alone and count what a chart draws.
 */

/** Read by the judge, 0 without the judge, or no score at all. */
export type State = 'judged' | 'zero' | 'none'

export interface Reason { id: string; tasks: number; what: { name: string; tasks: number }[] }
export interface Run {
  run: string; grade: string; model: string; judge: string; date: string
  average: number; counted: number; range: number | null; all: number
  judged: number; zero: number; none: number
  marked: string[]; mode: string; thinking: string | null; again: number; why: string; reasons: Reason[]
}
export interface Side { tasks: number; mean: number; range: [number, number] }
export interface ResultsFile {
  schema: string
  sectors: string[]
  /** `zero` where every task of the reason counts as 0. */
  reasons: { id: string; name: string; zero: boolean }[]
  runs: Run[]
  shared: { tasks: number; averages: number[]; sectors: { sector: number; tasks: number; averages: (number | null)[] }[] }
  pair: Side & { runs: [number, number]; higher: number; lower: number; without: Side; spread: { from: number; to: number; tasks: number }[]; marked: string[]; neverSearched: string[] }
  /** The models that the judge has read only on a part of the tasks so far. */
  waiting: string[]
  causes: string[]
  tasks: [string, number, string, (number | null)[], string, string][]
}
/** `why` says for each run why the judge gave this task no score. */
export interface Task { id: string; sector: string; job: string; scores: (number | null)[]; states: State[]; why: (string | null)[] }
export interface Results extends Omit<ResultsFile, 'tasks'> { tasks: Task[] }

const STATES: Record<string, State> = { j: 'judged', z: 'zero', n: 'none' }

export function readResults(file: ResultsFile): Results {
  if (file?.schema !== 'results-v1') throw new Error('the results have a form that this page does not know')
  if (![file.runs, file.tasks, file.sectors, file.reasons].every((list) => list?.length) || !file.shared || !file.pair) throw new Error('a part of the results is missing')
  return { ...file, tasks: file.tasks.map(([id, sector, job, scores, states, causes]) => ({ id, sector: file.sectors[sector], job, scores, states: [...states].map((state) => STATES[state]), why: [...causes].map((cause) => (cause === '-' ? null : file.causes[parseInt(cause, 36)])) })) }
}

/** For every page that names a fault of our grader beside the judge. */
export const OUR_GRADER = 'Our grader is the program that picks the files and hands them to the judge.'

/**
 * How many tasks of the comparison of two runs count as 0 without the judge: for both runs, and for one of them.
 * They have a score, so they stand in the average gap, and a chart of judged tasks leaves them out.
 */
export function unreadInPair({ tasks, pair }: Pick<Results, 'tasks' | 'pair'>): { both: number; one: number } {
  const zeros = tasks
    .filter(({ id, scores }) => pair.runs.every((run) => scores[run] !== null) && !pair.marked.includes(id))
    .map(({ states }) => pair.runs.filter((run) => states[run] === 'zero').length)
  return { both: zeros.filter((count) => count === 2).length, one: zeros.filter((count) => count === 1).length }
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
export const inWords = (count: number) => WORDS[count] ?? String(count)
export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** `2026-12-24` as `Dec 2026`. */
export const monthOf = (date: string) => `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`

/** A number with a real minus sign, and a plus where `signed`. */
export function points(value: number, digits = 1, signed = false) {
  const text = Math.abs(value).toFixed(digits)
  if (Number(text) === 0) return text
  return value < 0 ? `−${text}` : signed ? `+${text}` : text
}

/** `a`, `a and b`, `a, b and c`. */
export const listed = (names: readonly string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`)

/** A gap in words: `1.3 points lower`. */
export const way = (gap: number) => `${points(Math.abs(gap))} points ${gap < 0 ? 'lower' : 'higher'}`

/** A range of gaps in words: `0.1 to 2.7 points lower`, or `between 1.0 points lower and 0.4 points higher`. */
export const span = ([from, to]: readonly [number, number]) => (from * to > 0
  ? `${points(Math.min(Math.abs(from), Math.abs(to)))} to ${way(Math.abs(from) > Math.abs(to) ? from : to)}`
  : `between ${way(from)} and ${way(to)}`)

export interface Place { index: number; x: number; y: number }

/**
 * One dot for each score on a line from 0 to 100. Dots of nearly the same score
 * stand above and below each other. The dots are as large as they can be with the
 * tallest pile still inside `height`, and never larger than `largest`.
 */
export function swarm(scores: readonly number[], width: number, height: number, largest = 3.2): { radius: number; dots: Place[] } {
  const order = scores.map((score, index) => ({ score, index })).sort((a, b) => a.score - b.score || a.index - b.index)
  let radius = largest
  for (; radius > 0.8; radius -= 0.1) {
    const piles = new Map<number, number>()
    for (const { score } of order) { const pile = column(score, width, radius); piles.set(pile, (piles.get(pile) ?? 0) + 1) }
    // A pile grows from the middle, first down, then up: its lower half decides.
    if (2 * (Math.floor(Math.max(0, ...piles.values()) / 2) * pitch(radius) + radius) <= height) break
  }
  const piles = new Map<number, number>()
  const dots = order.map(({ score, index }) => {
    const pile = column(score, width, radius)
    const at = piles.get(pile) ?? 0
    piles.set(pile, at + 1)
    const side = at % 2 ? 1 : -1
    return { index, x: radius + pile * pitch(radius), y: height / 2 + side * Math.ceil(at / 2) * pitch(radius) }
  })
  return { radius, dots }
}
const pitch = (radius: number) => radius * 2 + 0.5
const column = (score: number, width: number, radius: number) => Math.round(((score / 100) * (width - 2 * radius)) / pitch(radius))

/** The step of the shade for an average, from 0 to 5. All averages below 50 share the palest. */
export const shade = (score: number) => Math.max(0, Math.min(5, Math.floor((score - 50) / 7.5)))

/** Which of two runs did better on a task, with everything within 5 points as no difference. */
export const better = (one: number, other: number): 'one' | 'other' | 'same' => (Math.abs(other - one) <= 5 + 1e-9 ? 'same' : other > one ? 'other' : 'one')
