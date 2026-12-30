/**
 * The tasks that ended without an answer, as `scripts/aggregate-errors.mjs` writes
 * them, and every count that the page draws from them. This file imports nothing,
 * so a test can load it alone.
 */

export interface WithoutReport { runs: number; lost: number; tasks: number }
export interface Again { tasks: number; finished: number; where?: string[]; before?: number }
export interface ErrorsFile {
  schema: string
  /** The number of tasks in a full run. */
  full: number
  sectors: [name: string, tasks: number][]
  reasons: { id: string; name: string }[]
  words: [said: string, reason: number][]
  tasks: [id: string, sector: number, job: string][]
  /** The public runs that have a grading and no report on this site, and how many of them left how many tasks without an answer. */
  withoutReport: WithoutReport
  runs: { run: string; model: string; date: string; tasks: number; mode: string; hidden?: boolean; own: number; again: Again | null; analysis: boolean; read?: boolean; failed: [task: number, word: number][] }[]
}
export interface Reason { id: string; name: string }
/** A task that ended without an answer in one run. `reason` is the colour it gets, and `word` says it in more detail. */
export interface Failure { id: string; sector: string; job: string; reason: string; word: string }
/** `own` counts the answers that the model's own check refused in the end, where a run stored that. `again` is null where the tries were not counted. `read` says that we read the causes out of the record of the run ourselves. */
export interface Run { run: string; model: string; date: string; tasks: number; mode: string; hidden: boolean; own: number; again: Again | null; analysis: boolean; read: boolean; failed: Failure[] }
export interface Errors { full: number; sectors: { name: string; tasks: number }[]; reasons: Reason[]; runs: Run[]; withoutReport: WithoutReport }

export function readErrors(file: ErrorsFile): Errors {
  if (file?.schema !== 'errors-v1') throw new Error('the file has a form that this page does not know')
  if (![file.sectors, file.reasons, file.words, file.tasks, file.runs].every((list) => list?.length)) throw new Error('a part of the file is missing')
  const place = new Map(file.reasons.map(({ id }, index) => [id, index]))
  return {
    full: file.full,
    sectors: file.sectors.map(([name, tasks]) => ({ name, tasks })),
    reasons: file.reasons,
    withoutReport: file.withoutReport,
    runs: file.runs.map((run) => ({
      ...run,
      hidden: run.hidden === true,
      read: run.read === true,
      failed: run.failed.map(([task, word]) => {
        const [id, sector, job] = file.tasks[task]
        const [said, reason] = file.words[word]
        return { id, sector: file.sectors[sector][0], job, reason: file.reasons[reason].id, word: said }
      }).sort((a, b) => place.get(a.reason)! - place.get(b.reason)! || a.word.localeCompare(b.word, 'en') || a.job.localeCompare(b.job, 'en')),
    })),
  }
}

/** All runs that the page shows, the full ones among them, and the small tests. Newest first, as the file has them. `debug` also shows the runs that the site leaves out. */
export function runsOf({ runs, full }: Errors, debug = false): { seen: Run[]; all: Run[]; tests: Run[] } {
  const seen = runs.filter((run) => debug || !run.hidden)
  return { seen, all: seen.filter((run) => run.tasks === full), tests: seen.filter((run) => run.tasks !== full) }
}

/** The runs of the Codex tool work with commands. In all others the model wrote a Python program that was then run. */
export const usesCommands = (run: Run) => run.mode === 'codex_foundry'

/** How often each value stands in a list, in the order of `known` and then as they come. */
function counted(values: readonly string[], known: readonly string[] = []) {
  const found = new Map<string, number>()
  for (const value of values) found.set(value, (found.get(value) ?? 0) + 1)
  return [...known.filter((value) => found.has(value)), ...[...found.keys()].filter((value) => !known.includes(value))].map((value) => ({ value, tasks: found.get(value)! }))
}

/** How many tasks of a run ended for each reason, in the order of the reasons. */
export const reasonsOf = (failed: readonly Failure[], reasons: readonly Reason[]) => counted(failed.map(({ reason }) => reason), reasons.map(({ id }) => id)).map(({ value, tasks }) => ({ id: value, name: reasons.find(({ id }) => id === value)!.name, tasks }))

/** Keeps a short text on one line in a narrow column: no break at a space or after a hyphen. */
export const together = (text: string) => text.replace(/ /g, '\u00a0').replace(/-/g, '-\u2060')

/** The reasons in more detail, the most frequent first: `KeyError (6), SyntaxError (2), TypeError (1)`. One word for all tasks needs no count. */
export const wordsOf = (failed: readonly Failure[]) => counted(failed.map(({ word }) => word)).sort((a, b) => b.tasks - a.tasks || a.value.localeCompare(b.value, 'en')).map(({ value, tasks }) => together(tasks < failed.length ? `${value} (${tasks})` : value)).join(', ')

/** The most frequent reason of a run in words, or all of them where several are equally frequent. Null where every task finished. */
export function mostFrequent(failed: readonly Failure[], reasons: readonly Reason[]): string | null {
  const found = reasonsOf(failed, reasons)
  const most = Math.max(0, ...found.map(({ tasks }) => tasks))
  const names = found.filter(({ tasks }) => tasks === most).map(({ name }, index) => (index && !name.startsWith('Python') ? name[0].toLowerCase() + name.slice(1) : name))
  if (names.length < 2) return names.length ? `${names[0]}, ${together(`${most} of ${failed.length}`)}` : null
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}, ${together(`${most} each`)}`
}

export interface Outcome { atOnce: number; after: number; own: number; lost: number }
/**
 * What became of the tasks of a run: finished at the first try, after another try,
 * finished with an answer that the model's own check refused, or not finished.
 * Without a count of the tries every finished task stands under `atOnce`.
 */
export function outcomeOf({ tasks, again, own, failed }: Run): Outcome {
  const after = again?.finished ?? 0
  return { atOnce: tasks - after - own - failed.length, after, own, lost: failed.length }
}

/** How many tasks the full runs lost, as the page starts with it. Nothing where there is no full run. */
export function lostInFullRuns(lost: readonly number[]): string {
  if (!lost.length) return ''
  if (lost.length === 1) return `In the one full run, ${lost[0]} of them ended without an answer. `
  return `In each of the ${lost.length} full runs, ${Math.min(...lost)} to ${Math.max(...lost)} of them ended without an answer. `
}

/** Which runs a reader does not find on the page, and why. Null where every run has a report. */
export function notHere({ runs, lost, tasks }: WithoutReport): string | null {
  if (!runs) return null
  const one = runs === 1
  const who = lost === 0 ? 'None of them' : lost === runs ? 'All of them' : `${lost} of them`
  return `${runs} ${one ? 'run is' : 'runs are'} not on this page, because this site has ${one ? 'its scores but no report of it' : 'their scores but no report of them'}. ${one ? 'It' : who} left ${!one && !tasks ? 'a task' : `${tasks || 'no'} ${tasks === 1 ? 'task' : 'tasks'}`} without an answer.`
}

/** What another run did with the tasks that a run had lost at first, and how many of them it left alone. Null where no other run tried any. */
export function triedElsewhere({ run, again, failed }: Run): string | null {
  if (!again?.where?.length) return null
  const { tasks, finished, where, before = failed.length + finished } = again
  const others = before - tasks
  return [
    `${run}: ${before} tasks did not finish at first.`,
    `${tasks} of them ${tasks === 1 ? 'was' : 'were'} tried again in another run, ${where.join(' and ')}, and ${finished < tasks || tasks === 1 ? finished : `all ${finished}`} finished.`,
    ...(others > 0 ? [others === 1 ? 'The other one was not tried again.' : `The other ${others} were not tried again.`] : []),
  ].join(' ')
}

/** How many of the tasks that a run did not finish were never tried again. Null where all of them were, and where another run tried them: `triedElsewhere` tells that. */
export function neverTriedAgain({ run, again, own, failed }: Run): string | null {
  const left = again && !again.where?.length ? failed.length + own - (again.tasks - again.finished) : 0
  return left > 0 ? `${run}: ${left} of the ${failed.length} tasks that did not finish ${left === 1 ? 'was' : 'were'} not tried again.` : null
}

/** Where the parts of a bar stand, side by side from 0 to `width`. A part that would be thinner than `least` gets that much, and the widest part gives it. */
export function sideBySide(counts: readonly number[], width: number, least: number): { from: number; to: number }[] {
  const all = counts.reduce((sum, count) => sum + count, 0)
  const wide = counts.map((count) => (count ? Math.max(least, (count / all) * width) : 0))
  wide[wide.indexOf(Math.max(...wide))] -= wide.reduce((sum, one) => sum + one, 0) - width
  let to = 0
  return wide.map((one) => { const from = to; to += one; return { from, to } })
}

export interface Repeated { id: string; job: string; sector: string; times: number; runs: (Failure | null)[] }
/** Every task that ended without an answer in at least one of the runs, the one with the most first, with one place for each run. */
export function repeated(runs: readonly Run[]): Repeated[] {
  const found = new Map<string, Repeated>()
  runs.forEach((run, index) => run.failed.forEach((one) => {
    const task = found.get(one.id) ?? { id: one.id, job: one.job, sector: one.sector, times: 0, runs: runs.map(() => null) }
    task.times += 1
    task.runs[index] = one
    found.set(one.id, task)
  }))
  return [...found.values()].sort((a, b) => b.times - a.times || a.job.localeCompare(b.job, 'en') || a.id.localeCompare(b.id, 'en'))
}

export interface SectorCount { name: string; base: number; failed: Failure[] }
/** The tasks without an answer in each sector, out of the tasks of that sector in all of the runs, the largest share first. Only for full runs, which hold every task of a sector. */
export function bySector({ sectors }: Errors, runs: readonly Run[]): SectorCount[] {
  const lost = runs.flatMap(({ failed }) => failed)
  return sectors
    .map(({ name, tasks }) => ({ name, base: tasks * runs.length, failed: lost.filter(({ sector }) => sector === name) }))
    .sort((a, b) => b.failed.length / b.base - a.failed.length / a.base || a.name.localeCompare(b.name, 'en'))
}

/** The models of the runs with the number of their runs, in the order of their first run. */
export const modelsOf = (runs: readonly Run[]) => counted([...runs].reverse().map(({ model }) => model)).map(({ value, tasks }) => ({ model: value, runs: tasks }))

/** A share as it stands beside a bar. Small shares keep a decimal, so that 1 of 220 is not 0%. */
export const percent = (tasks: number, of: number) => { const share = (100 * tasks) / of; return `${share > 0 && share < 10 ? share.toFixed(1) : share.toFixed(0)}%` }

export interface Cell { x: number; y: number }
/** Places for a number of squares, in lines from left to right that are as wide as there is room. */
export function squares(count: number, width: number, pitch: number): { lines: number; cells: Cell[] } {
  const inLine = Math.max(1, Math.floor(width / pitch))
  return { lines: Math.max(1, Math.ceil(count / inLine)), cells: Array.from({ length: count }, (_, index) => ({ x: (index % inLine) * pitch, y: Math.floor(index / inLine) * pitch })) }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const month = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1]
/** `2026-12-24` as `24 Dec 2026`. */
export const day = (date: string) => `${Number(date.slice(8, 10))} ${month(date)} ${date.slice(0, 4)}`
