/**
 * How the answers were judged, as `scripts/aggregate-judging.mjs` writes it, and
 * every rule by which the page counts, sorts or picks. This file imports nothing,
 * so a test can load it alone and count what a chart draws.
 */

/** Why the public list leaves a grading out, by the rules of `src/lib/officialFilter.ts`. */
export type Why = 'demo' | 'smoke' | 'diagnostic' | 'superseded' | 'composed_part' | 'partial' | 'derived' | 'legacy'
/** What to know before reading an average. `key` has the number of answers, `open` the lines without a mark and all lines. */
export type Mark = ['origin'] | ['picked'] | ['part'] | ['key', number] | ['open', number, number]

export interface Grading {
  grade: string
  run: string
  model: string
  judge: string
  /** The first and the last day of the judging. Empty where no record says when it was. */
  from: string
  date: string
  tasks: number
  /** Read by the judge, 0 without the judge, and without a score. */
  read: number
  zero: number
  none: number
  average: number | null
  /** Over how many tasks the average goes. */
  base: number
  /** A grading of the public list has these three. */
  different?: string
  marks?: Mark[]
  /** The average with every line that has no mark as not met, where that is a tenth of the lines or more. */
  unmarkedAsZero?: number
  /** Any other grading has the reason, and `part` names the result that it is a part of. */
  why?: Why
  part?: string
}
export interface Checklist { id: string; sector: number; job: string; lines: number; points: number; taking: number }
export interface Again {
  run: string; model: string; done: string
  /** Lines that count, of all lines of these answers that give points. */
  lines: [number, number]
  /** Tasks that are not drawn: without a file of the right type, not in all gradings, and set aside before anything was counted. */
  left: { noFile: number; gap: number; aside: number }
  gradings: { grade: string; day: string; judge: string; changed: string; average: number; middle: number; moved: number | null }[]
  answers: { id: string; scores: number[] }[]
}
/** Two gradings of the same answers. `moved` is how far the average went, `middle` and `largest` how far one score did. */
export interface Change { pair: string; answers: number; lines: number; changed: number; average: number; middle: number; largest: number }
export interface Example { run: string; task: string; grade: string; model: string; job: string; score: number; lines: [number, number][] }

export interface JudgingFile {
  schema: string
  all: number
  sectors: string[]
  oneChecklist: boolean
  checklists: [string, number, string, number, number, number][]
  /** The marks of all lines, over the answers that the judge read in the gradings of the list. */
  marks: { lines: number; met: number; partly: number; not: number; open: number; taking: number }
  example: Example | null
  again: Omit<Again, 'answers'> & { answers: [string, ...number[]][] }
  changes: Change[]
  experts: { day: string; scores: [string, number][] }
  second: { judge: string; own: { answers: number; less: number }; other: { answers: number; less: number } }
  setAside: [number, number]
  gradings: Grading[]
}
export interface Judging extends Omit<JudgingFile, 'checklists' | 'again'> { checklists: Checklist[]; again: Again }

export function readJudging(file: JudgingFile): Judging {
  if (file?.schema !== 'judging-v1') throw new Error('the gradings have a form that this page does not know')
  if (![file.gradings, file.checklists, file.sectors, file.changes, file.again?.answers, file.experts?.scores].every((list) => list?.length)) throw new Error('a part of the gradings is missing')
  return {
    ...file,
    checklists: file.checklists.map(([id, sector, job, lines, points, taking]) => ({ id, sector, job, lines, points, taking })),
    again: { ...file.again, answers: file.again.answers.map(([id, ...scores]) => ({ id, scores })) },
  }
}

const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0)
export const mean = (values: readonly number[]) => sum(values) / values.length
export function middle(values: readonly number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const half = sorted.length >> 1
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2
}
/** The least, the middle and the most of some values. */
export const ends = (values: readonly number[]) => ({ least: Math.min(...values), middle: middle(values), most: Math.max(...values) })
/** At most one digit after the point, and none where it says nothing: `41.5`, `47`, `13.4`. */
export const plain = (value: number) => String(Number(value.toFixed(1)))

// ── The list ──

/** What the public list shows, and with `debug` everything that was ever judged. */
export const inList = (gradings: readonly Grading[], debug = false) => (debug ? gradings : gradings.filter(({ why }) => !why))

/** Who judged how many gradings, the most first, and in how many of them the judge marked the work of its own model. */
export function judgesOf(gradings: readonly Grading[]) {
  const names = [...new Set(gradings.map(({ judge }) => judge))]
  return {
    judges: names.map((judge) => ({ judge, gradings: gradings.filter((one) => one.judge === judge).length })).sort((a, b) => b.gradings - a.gradings),
    own: gradings.filter(({ judge, model }) => judge === model).length,
  }
}

/** All tasks of some gradings together, and the grading with the most tasks that count as 0 without the judge. */
export function totalsOf(gradings: readonly Grading[]) {
  const of = (key: 'tasks' | 'read' | 'zero' | 'none') => sum(gradings.map((one) => one[key]))
  const most = gradings.reduce<Grading | null>((best, one) => (one.zero > (best?.zero ?? 0) ? one : best), null)
  return { tasks: of('tasks'), read: of('read'), zero: of('zero'), none: of('none'), most }
}

/** The kinds of gradings that the public list leaves out. A reason that has no kind here is one of the `others`. */
export type Kind = 'parts' | 'earlier' | 'recounts' | 'tests' | 'examples' | 'others'
const KINDS: Record<Why, Kind> = { composed_part: 'parts', superseded: 'earlier', legacy: 'earlier', derived: 'recounts', partial: 'tests', smoke: 'tests', diagnostic: 'tests', demo: 'examples' }
export const kindOf = ({ why }: Pick<Grading, 'why'>): Kind | null => (why ? KINDS[why] ?? 'others' : null)

/** What the reader asked for. */
export interface Choice { model: string; words: string }
/** The choice in an address: `?tab=grading&model=gpt-5.4&q=copilot`. */
export const choiceIn = (search: URLSearchParams): Choice => ({ model: search.get('model') ?? '', words: search.get('q') ?? '' })
/** The same address with another choice. What is not its own stays. */
export function addressOf(search: URLSearchParams, { model, words }: Choice): URLSearchParams {
  const next = new URLSearchParams(search)
  for (const [name, value] of [['model', model], ['q', words]]) { if (value) next.set(name, value); else next.delete(name) }
  return next
}
/** The gradings that fit. `textOf` gives everything that the row of a grading says. */
export function arrange(gradings: readonly Grading[], { model, words }: Choice, textOf: (grading: Grading) => string): Grading[] {
  const asked = words.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return gradings.filter((one) => { const text = textOf(one).toLowerCase(); return (!model || one.model === model) && asked.every((word) => text.includes(word)) })
}

// ── The charts ──

/** Of 100 lines that give points and have a mark, how many were met and how many partly. */
export function shareOfMarks({ met, partly, not }: JudgingFile['marks']) {
  const all = met + partly + not
  return { met: Math.round((100 * met) / all), partly: Math.round((100 * partly) / all) }
}

/** The lines of one checklist by their mark. Within a mark the lines that are worth the most come first. */
export function byMark(lines: Example['lines']) {
  const group = (name: string, fits: (worth: number, given: number) => boolean) => {
    const some = lines.filter(([worth, given]) => fits(worth, given)).sort((a, b) => b[0] - a[0] || b[1] - a[1])
    return { name, lines: some, worth: sum(some.map(([worth]) => worth)), given: sum(some.map(([, given]) => given)) }
  }
  return [group('Met', (worth, given) => given === worth), group('Partly met', (worth, given) => given > 0 && given < worth), group('Not met', (_, given) => given === 0)]
}

/** By how many whole points an average moved, in one or two words. The first of a row has nothing before it. */
export function stepOf(average: number, before: number | undefined) {
  if (before === undefined) return 'on average'
  const by = Math.round(average - before)
  return by === 0 ? 'the same' : `${Math.abs(by)} ${by > 0 ? 'more' : 'less'}`
}

/** Lines of 100 that got another mark. */
export const ofHundred = ({ changed, lines }: Pick<Change, 'changed' | 'lines'>) => (100 * changed) / lines

/** The bars of "How often does a line get another mark?", by what was different the second time. The small line under a name says how many answers were compared, and whose. */
export const PAIRS: { name: string; pairs: { pair: string; name: string; of: (answers: number) => string }[] }[] = [
  { name: 'The same judge again', pairs: [
    { pair: 'same-day', name: 'The same day, nothing changed', of: (answers) => `${answers} answers of experts` },
    { pair: 'four-days', name: '3 to 4 days later, small repairs', of: (answers) => `${answers} answers of gpt-5.2-chat` },
    { pair: 'weeks', name: '3 to 5 weeks later, small changes', of: (answers) => `${answers} answers of gpt-5.6-sol` },
  ] },
  { name: 'Another judge', pairs: [
    { pair: 'mini-larger', name: 'gpt-5.4-mini, then gpt-5.4', of: (answers) => `the same ${answers} answers` },
    { pair: 'larger-sol', name: 'gpt-5.4, then gpt-5.6-sol', of: (answers) => `the same ${answers}, and a changed program` },
  ] },
  { name: 'The same judge, now with whole files', pairs: [
    { pair: 'excerpt-files', name: 'gpt-5.4-mini in May and in June', of: (answers) => `the same ${answers}, and new instructions` },
  ] },
]

/** A text in lines of at most so many letters, for a drawing, which does not break lines on its own. */
export function wrapped(text: string, letters: number): string[] {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1]
    if (last !== undefined && last.length + 1 + word.length <= letters) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}
