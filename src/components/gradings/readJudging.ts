/**
 * How the answers were judged, as `scripts/aggregate-judging.mjs` writes it, and
 * every rule by which the page counts, sorts or picks. It needs no browser, so a
 * test can load it alone and count what a chart draws.
 */
import { mean, middle, sum } from '../../lib/numbers.js'

export { mean, middle }

/** The place of the list. The head of the page and the page of a grading lead to it. */
export const LIST = 'all-gradings'

/** Why the public list leaves a grading out, by the rules of `src/lib/officialFilter.ts`. */
export type Why = 'demo' | 'smoke' | 'diagnostic' | 'superseded' | 'composed_part' | 'partial' | 'derived' | 'legacy'
/** What to know before reading an average. `key` has the number of answers, `same` the number of tasks and how many other gradings have the same ones, and `open` the lines without a mark and all lines. */
export type Mark = ['origin'] | ['picked'] | ['part'] | ['key', number] | ['same', number, number] | ['open', number, number]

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
  /** The run over all tasks in which another model did the same tasks, and that model. */
  also?: [string, string]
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
  /** Tasks that are not drawn: 0 in the last grading because the judge read no answer, not in all gradings, and set aside before anything was counted. */
  left: { notRead: number; gap: number; aside: number }
  /** The answers among the first of these whose files fitted the task, and what the judge gave them before our program put them aside. */
  fitted?: { answers: number; days: string[]; least: number; most: number }
  /** `with` are the models that marked beside the judge. */
  gradings: { grade: string; day: string; judge: string; with?: string; changed: string; average: number; middle: number; moved: number | null }[]
  answers: { id: string; scores: number[] }[]
}
/** Two gradings of the same answers. `days` are the first and the last day of the first one and of the second one. `average` is how far the average went, `middle` and `largest` how far one score did, and `near` how many scores went no further than 2, 5 and 10 points. No record has the lines of the second judge. */
export interface Change { pair: string; days: [string, string][]; answers: number; average: number; middle: number; largest: number; near: [number, number, number]; lines?: number; changed?: number }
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
  /** One model did the same tasks twice, and the same judge marked both answers. `far` is how many scores were more than 10 points apart. */
  redone: { model: string; tasks: number; middle: number; far: number }
  /** Answers in which the judge called a file missing that our program had put aside, of all answers that were searched for it. */
  setAside: { files: number; answers: number; from: string; to: string }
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

/** Tasks that count as 0 although the judge read no answer. An old average over all tasks also counts those without any score as 0: `unscored` is how many. */
export function zerosOf({ read, zero, none, base }: Pick<Grading, 'read' | 'zero' | 'none' | 'base'>) {
  const unscored = base > read + zero ? none : 0
  return { zeros: zero + unscored, unscored }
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

/** By how many whole points an average moved. The first of a row has nothing before it. */
export function stepOf(average: number, before: number | undefined) {
  if (before === undefined) return 'on average'
  const by = Math.round(average - before)
  return by === 0 ? 'the same' : `${Math.abs(by)} ${Math.abs(by) === 1 ? 'point' : 'points'} ${by > 0 ? 'more' : 'less'}`
}

/** Lines of 100 that got another mark, or null where no record has the lines. */
export const ofHundred = ({ changed, lines }: Pick<Change, 'changed' | 'lines'>) => (lines === undefined || changed === undefined ? null : (100 * changed) / lines)

/** The parts of a bar: how far a score moved, from nearly nothing to more than 10 points. */
export const MOVES = ['2 points or less', '2 to 5 points', '5 to 10 points', 'more than 10 points']
/** How many scores are in each of the four parts. */
export const partsOf = ({ near: [two, five, ten], answers }: Pick<Change, 'near' | 'answers'>) => [two, five - two, ten - five, answers - ten]

/** The bars of "How far does one score move?", by what was different the second time. `whose` says how many answers were compared, and of whom. */
export const PAIRS: { name: string; pairs: { pair: string; name: string; whose: (answers: number) => string }[] }[] = [
  { name: 'The same judge again, gpt-5.6-sol', pairs: [
    { pair: 'same-day', name: 'Nothing had changed', whose: (answers) => `${answers} answers of experts` },
    { pair: 'four-days', name: 'After small repairs to our program', whose: (answers) => `${answers} answers of gpt-5.2-chat` },
    { pair: 'weeks', name: 'Some weeks later, after small changes', whose: (answers) => `${answers} answers of gpt-5.6-sol` },
  ] },
  { name: 'The same judge, a changed program', pairs: [
    { pair: 'repaired', name: 'gpt-5.6-sol, with a repaired reading tool', whose: (answers) => `${answers} answers of experts` },
    { pair: 'program-changed', name: 'gpt-5.6-sol, after several changes', whose: (answers) => `${answers} answers of experts` },
    { pair: 'excerpt-files', name: 'gpt-5.4-mini, picked files, new instructions', whose: (answers) => `${answers} answers of gpt-5.2-chat` },
  ] },
  { name: 'Another judge', pairs: [
    { pair: 'mini-larger', name: 'gpt-5.4-mini, then gpt-5.4', whose: (answers) => `${answers} answers of gpt-5.2-chat` },
    { pair: 'larger-sol', name: 'gpt-5.4, then gpt-5.6-sol', whose: (answers) => `${answers} answers of gpt-5.2-chat, and a changed program` },
    { pair: 'second-judge', name: 'gpt-5.6-sol, then gpt-6.3-astra', whose: (answers) => `${answers} answers of gpt-5.6-sol and gpt-6-astra` },
  ] },
]

/** What the pairs come to: how steady a score is with the same judge, and how far it went with anything else. */
export function steadiness(changes: readonly Change[]) {
  const group = (at: number) => PAIRS[at].pairs.flatMap(({ pair }) => changes.filter((one) => one.pair === pair))
  const most = (some: readonly Change[]) => ({ average: Math.max(...some.map(({ average }) => Math.abs(average))), one: Math.max(...some.map(({ largest }) => largest)) })
  const again = group(0)
  return {
    near: Math.round((100 * sum(again, ({ near }) => near[0])) / sum(again, ({ answers }) => answers)),
    again: most(again),
    other: most([...group(1), ...group(2)]),
  }
}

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
