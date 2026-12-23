import tasks from '../../generated/note-charts/tasks.json'
import type { ChartView, Control } from '../../components/notes/charts/view'
import type { KoreanNote, NoteSlug } from '../../data/journal'
import type { NoteLanguage } from '../language'
import { chartText, type ChartText } from './text'
import { fillWords, show, type ChartFile, type ChartWords } from './words'

/** '1' | '2' | … : the sections of a note, numbered as the page prints them. */
type SectionNumber<Slug extends NoteSlug> = KoreanNote<Slug>['sections'] extends infer Sections
  ? { [Index in keyof Sections]: Index extends `${infer Number extends number}` ? Next<Number> : never }[number & keyof Sections]
  : never
type Next<Number extends number> = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10][Number]

/** After which paragraph of which section, both counted from 1 like the page does. No chart comes before a section's first paragraph. */
export type Place<Slug extends NoteSlug = NoteSlug> = { readonly section: SectionNumber<Slug>; readonly after: number }

/**
 * Where a chart can stand on the list page. In the questions view, from top to
 * bottom: under the six note cards, between the four reading notes and the
 * first question, after the last question, and at the very end, under the
 * blocks. In the timeline view there is one place, under its intro. A chart may
 * name several places, one for each view.
 */
export const LIST_PLACES = ['after-notes', 'before-questions', 'after-questions', 'end', 'timeline'] as const
export type ListPlace = typeof LIST_PLACES[number]

/** An industry with its jobs and tasks. */
export interface Industry {
  readonly code: string
  readonly name: string
  readonly short: string
  /** The places of its tasks in the task list. */
  readonly tasks: readonly number[]
  readonly jobs: readonly { readonly code: string; readonly name: string; readonly short: string; readonly tasks: readonly number[] }[]
}

type StateCode = 'success' | 'failed' | 'error' | 'none'

/** What a chart gets besides its own numbers and words. */
export interface Common {
  readonly text: ChartText
  readonly language: NoteLanguage
  /** 'A task for registered nurses (Health & social care)' */
  readonly taskName: (task: number) => string
  /** The industries and their jobs in the one order every chart has. */
  readonly industries: readonly Industry[]
  readonly sector: (code: string, short?: boolean) => string
  /** The name of a job at the head of a row: 'Registered nurses' */
  readonly job: (code: string, short?: boolean) => string
  /** Why a task stopped, by the code the build gives. */
  readonly cause: (code: string, short?: boolean) => string
  /**
   * The states a legend or a table names, with their colours: `states('success',
   * 'failed', 'error')`. Where the chart called a low score of an early run
   * 'failed', the name is "own score below 5" and not "failed the self-check":
   * before May 17 such a task was written down as a success.
   */
  readonly states: <Code extends StateCode>(...codes: readonly Code[]) => { role: Code; name: string }[]
  /** A number, a date ('2026-05-17'), a month ('--05') or a model ('gpt-5.4') as this language writes it. */
  readonly show: (value: number | string) => string
}

export interface ReadyChart {
  readonly id: string
  readonly at?: { readonly section: number; readonly after: number } | ListPlace | readonly ListPlace[]
  readonly sources: readonly string[]
  readonly words: Readonly<Record<NoteLanguage, ChartWords>>
  /** The chart as it is with one choice of its control; without a control there is no choice. */
  readonly view: (language: NoteLanguage, choice?: number) => ChartView
  readonly control?: (language: NoteLanguage) => Control
}

type Named = Readonly<Record<string, string>>
const named = (names: object, code: string) => {
  const name = (names as Named)[code]
  if (!name) throw new Error(`no name for ${code}`)
  return name
}
const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1)

const commons = new Map<string, Common>()
/** The same for every chart of a language, so it is made once. */
export function commonOf(language: NoteLanguage, ownScoreOnly: boolean): Common {
  const key = `${language}${ownScoreOnly}`
  const made = commons.get(key)
  if (made) return made
  const text = chartText[language]
  const sector = (code: string, short = false) => named(short ? text.sectorsShort : text.sectors, code)
  const jobInSentence = (code: string) => named(text.jobs, code)
  const job = (code: string, short = false) => capital(short ? named(text.jobsShort, code) : jobInSentence(code))
  const placesOf = (codes: readonly string[], wanted: string) => codes.flatMap((code, task) => (code === wanted ? [task] : []))
  const common: Common = {
    text, language, sector, job,
    taskName: (task) => text.task_of(jobInSentence(tasks.occupations[task]), sector(tasks.sectors[task])),
    industries: tasks.industries.map(({ code, jobs }) => ({
      code, name: sector(code), short: sector(code, true), tasks: placesOf(tasks.sectors, code),
      jobs: jobs.map((one) => ({ code: one, name: job(one), short: job(one, true), tasks: placesOf(tasks.occupations, one) })),
    })),
    cause: (code, short = false) => named(short ? text.causesShort : text.causes, code),
    states: (...codes) => codes.map((role) => ({ role, name: text.states[role === 'failed' && ownScoreOnly ? 'low' : role] })),
    show: (value) => show(value, language),
  }
  commons.set(key, common)
  return common
}

type Loose<Words> = Words extends string ? string : { readonly [Key in keyof Words]: Loose<Words[Key]> }
/** What a note writes for one chart: how it is drawn and, if the reader can change something, what. `choice` is the number the control stands at. */
interface Spec<File extends ChartFile, Words> {
  view: (data: File['data'], words: Loose<Words>, common: Common, choice: number) => ChartView
  control?: (data: File['data'], words: Loose<Words>, common: Common) => Control
}
type Specs<Files extends { [Id in keyof Files]: ChartFile }, Korean, At> = { [Id in keyof Files]: Spec<Files[Id], Id extends keyof Korean ? Korean[Id] : never> & At }

function ready<Files extends { [Id in keyof Files]: ChartFile }, Korean extends { [Id in keyof Files]: ChartWords }>(
  files: Files,
  korean: Korean,
  english: { [Id in keyof Files]: ChartWords },
  charts: Specs<Files, Korean, { at?: ReadyChart['at'] }>,
): ReadyChart[] {
  return (Object.keys(files) as (keyof Files & string)[]).map((id) => {
    const { numbers, data, sources, below } = files[id]
    const words = { ko: fillWords(korean[id] as ChartWords, numbers, 'ko'), en: fillWords(english[id], numbers, 'en') }
    const { at, view, control } = charts[id]
    const given = (language: NoteLanguage) => [data, words[language] as Loose<Korean[typeof id]>, commonOf(language, below === 'own-score')] as Parameters<NonNullable<typeof control>>
    const controlOf = control && ((language: NoteLanguage) => control(...given(language)))
    return { id, at, sources, words, control: controlOf, view: (language, choice = controlOf?.(language).start ?? 0) => view(...given(language), choice) }
  })
}

/** The charts of one note. For each chart of its file the compiler asks for both languages, a place and a drawing. */
export const noteCharts = <Slug extends NoteSlug>() => <Files extends { [Id in keyof Files]: ChartFile }, Korean extends { [Id in keyof Files]: ChartWords }>(
  files: Files,
  korean: Korean,
  english: { [Id in keyof Files]: ChartWords },
  charts: Specs<Files, Korean, { at: Place<Slug> }>,
): ReadyChart[] => ready(files, korean, english, charts)

/** The charts of the list page: the same, with the places of that page. */
export const listCharts = <Files extends { [Id in keyof Files]: ChartFile }, Korean extends { [Id in keyof Files]: ChartWords }>(
  files: Files,
  korean: Korean,
  english: { [Id in keyof Files]: ChartWords },
  charts: Specs<Files, Korean, { at: ListPlace | readonly ListPlace[] }>,
): ReadyChart[] => ready(files, korean, english, charts)

/** The charts that hang after one paragraph of a note. */
export const chartsAt = (charts: readonly ReadyChart[], section: number, after: number) => charts.filter(({ at }) => typeof at === 'object' && 'section' in at && at.section === section && at.after === after)
/** The charts that hang in one place of the list page. */
export const chartsIn = (charts: readonly ReadyChart[], place: ListPlace) => charts.filter(({ at }) => at === place || (Array.isArray(at) && at.includes(place)))
