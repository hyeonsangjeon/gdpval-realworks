import tasks from '../../generated/note-charts/tasks.json'
import type { ChartView } from '../../components/notes/charts/view'
import type { KoreanNote, NoteSlug } from '../../data/journal'
import type { NoteLanguage } from '../language'
import { chartText, type ChartText } from './text'
import { fillWords, type ChartFile, type ChartWords } from './words'

/** '1' | '2' | … : the sections of a note, numbered as the page prints them. */
type SectionNumber<Slug extends NoteSlug> = KoreanNote<Slug>['sections'] extends infer Sections
  ? { [Index in keyof Sections]: Index extends `${infer Number extends number}` ? Next<Number> : never }[number & keyof Sections]
  : never
type Next<Number extends number> = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10][Number]

/**
 * After which paragraph of which section, both counted from 1 like the page
 * does. 'top' is under the three numbers, where the one chart of a note stood
 * before: a chart placed there takes the old one's place.
 */
export type Place<Slug extends NoteSlug = NoteSlug> = 'top' | { readonly section: SectionNumber<Slug>; readonly after: number }

/** What a chart gets besides its own numbers and words. */
export interface Common {
  readonly text: ChartText
  readonly language: NoteLanguage
  /** 'A task for registered nurses (Health & social care)' */
  readonly taskName: (task: number) => string
  readonly sector: (code: string) => string
}

export interface ReadyChart {
  readonly id: string
  readonly at?: 'top' | { readonly section: number; readonly after: number }
  readonly sources: readonly string[]
  readonly words: Readonly<Record<NoteLanguage, ChartWords>>
  readonly view: (language: NoteLanguage) => ChartView
}

type Named = Readonly<Record<string, string>>
const common = (language: NoteLanguage): Common => {
  const text = chartText[language]
  const sector = (code: string) => (text.sectors as Named)[code]
  return { text, language, sector, taskName: (task) => text.task_of((text.jobs as Named)[tasks.occupations[task]], sector(tasks.sectors[task])) }
}

type Loose<Words> = Words extends string ? string : { readonly [Key in keyof Words]: Loose<Words[Key]> }
type Spec<File extends ChartFile, Words> = (data: File['data'], words: Loose<Words>, common: Common) => ChartView

function ready<Files extends { [Id in keyof Files]: ChartFile }, Korean extends { [Id in keyof Files]: ChartWords }>(
  files: Files,
  korean: Korean,
  english: { [Id in keyof Files]: ChartWords },
  charts: { [Id in keyof Files]: { at?: ReadyChart['at']; view: Spec<Files[Id], Korean[Id]> } },
): ReadyChart[] {
  return (Object.keys(files) as (keyof Files & string)[]).map((id) => {
    const { numbers, data, sources } = files[id]
    const words = { ko: fillWords(korean[id] as ChartWords, numbers, 'ko'), en: fillWords(english[id], numbers, 'en') }
    return { id, at: charts[id].at, sources, words, view: (language) => charts[id].view(data, words[language] as Loose<Korean[typeof id]>, common(language)) }
  })
}

/** The charts of one note. For each chart of its file the compiler asks for both languages, a place and a drawing. */
export const noteCharts = <Slug extends NoteSlug>() => <Files extends { [Id in keyof Files]: ChartFile }, Korean extends { [Id in keyof Files]: ChartWords }>(
  files: Files,
  korean: Korean,
  english: { [Id in keyof Files]: ChartWords },
  charts: { [Id in keyof Files]: { at: Place<Slug>; view: Spec<Files[Id], Korean[Id]> } },
): ReadyChart[] => ready(files, korean, english, charts)

/** The charts of the list page, which places them itself. */
export const listCharts = ready

/** The charts that hang after one paragraph, or under the three numbers of the note. */
export const chartsAt = (charts: readonly ReadyChart[], section: number | 'top', after = 0) => charts.filter(({ at }) => (
  section === 'top' ? at === 'top' : typeof at === 'object' && at.section === section && at.after === after
))
