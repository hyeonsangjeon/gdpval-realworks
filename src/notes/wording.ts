import type { JournalArticle, KoreanNote, NoteSlug } from '../data/journal'

/**
 * The same thing said in other words. Every string is free, and everything else
 * has to match: a list keeps its length, a record its keys, a function its
 * arguments. So a string that is missing from a translation does not compile.
 */
export type Wording<T> = T extends string
  ? string
  : T extends (...args: infer Args) => infer Result
    ? (...args: Args) => Wording<Result>
    : { readonly [Key in keyof T]: Wording<T[Key]> }

/** What one part of a note ('hero', 'chart') already gets from the text that carries the data. */
type FromData<Data, Part extends string> = Data extends { [Name in Part]: infer Words } ? Words : unknown

/** The words the data does not bring. A part with nothing left is not asked for at all. */
type Rest<Part extends string, Words, Data> = keyof Omit<Words, keyof FromData<Data, Part>> extends never
  ? unknown
  : { readonly [Name in Part]: Omit<Words, keyof FromData<Data, Part>> }

type HeroWords<Note> = Note extends { hero: infer Hero } ? Wording<Pick<Hero, Extract<keyof Hero, 'alt' | 'caption'>>> : unknown

/** One label for each bar. */
type Labels<Bars> = { readonly [Index in keyof Bars]: string }

type ChartWords<Note> = Note extends { comparisonChart: infer Chart }
  ? {
      readonly [Key in keyof Chart as Key extends 'kind' ? never : Key]: Chart[Key] extends string
        ? string
        : Chart[Key] extends { label: string; unit: string }
          ? { readonly label: string; readonly unit: string }
          : Labels<Chart[Key]>
    }
  : unknown

type SectionFromData<Section, Data> = Section extends { benchmarkNarrative: infer Narrative }
  ? Data extends { sections: infer Sections }
    ? Narrative extends keyof Sections ? Sections[Narrative] : unknown
    : unknown
  : unknown

type SectionWords<Section, Data> = Wording<Omit<
  Pick<Section, Extract<keyof Section, 'label' | 'heading' | 'paragraphs' | 'points' | 'callout'>>,
  keyof SectionFromData<Section, Data>
>>

type SectionList<Sections, Data> = { readonly [Index in keyof Sections]: SectionWords<Sections[Index], Data> }

/**
 * The words of one note that `src/data/journal.ts` holds in Korean, in another
 * language. `Data` is what the note's `resolved` returns: whatever that brings
 * replaces the text here before a reader sees it, so it is not asked for twice.
 * Links, citations, dates, experiment lists and chart values are never here.
 * They come from the Korean note, so they cannot differ.
 */
export type NoteWords<Slug extends NoteSlug, Data = unknown> = {
  readonly dek: string
  readonly background: Wording<KoreanNote<Slug>['background']['paragraphs']>
  readonly thesis: string
  /** When the experiments ran, as the line above the title says it. */
  readonly period: string
  readonly sections: SectionList<KoreanNote<Slug>['sections'], Data>
  readonly evidence: {
    readonly [Source in KoreanNote<Slug>['evidence'][number] as Source['id']]: { readonly label: string; readonly detail: string }
  }
}
  & Rest<'hero', HeroWords<KoreanNote<Slug>>, Data>
  & Rest<'chart', ChartWords<KoreanNote<Slug>>, Data>

/** {@link NoteWords} of any note, for the code that lays them over the Korean one. */
export interface AnyNoteWords {
  readonly dek: string
  readonly background: readonly string[]
  readonly thesis: string
  readonly period: string
  readonly hero?: { readonly alt?: string; readonly caption?: string }
  readonly chart?: {
    readonly title: string
    readonly description?: string
    readonly caveat?: string
    readonly primary: { readonly label: string; readonly unit: string }
    readonly secondary?: { readonly label: string; readonly unit: string }
    readonly data?: readonly string[]
  }
  readonly sections: readonly {
    readonly label?: string
    readonly heading?: string
    readonly paragraphs?: readonly string[]
    readonly points?: readonly string[]
    readonly callout?: string
  }[]
  readonly evidence: Readonly<Record<string, { readonly label: string; readonly detail: string }>>
}

const NOT_SHOWN = ''

/**
 * A Korean note with its words replaced. A string the translation does not give
 * is one the data replaces before the page shows it; it is emptied here, so
 * that Korean can never stand in for a missing translation.
 */
export function withWords(article: JournalArticle, title: string, words: AnyNoteWords): JournalArticle {
  const { hero, comparisonChart: chart } = article
  return {
    ...article,
    title,
    dek: words.dek,
    thesis: words.thesis,
    period: words.period,
    background: article.background && { ...article.background, paragraphs: [...words.background] },
    hero: hero && { ...hero, alt: words.hero?.alt ?? NOT_SHOWN, caption: words.hero?.caption ?? NOT_SHOWN },
    comparisonChart: chart && {
      ...chart,
      title: words.chart?.title ?? NOT_SHOWN,
      description: words.chart?.description ?? NOT_SHOWN,
      caveat: words.chart?.caveat,
      primary: { ...chart.primary, ...words.chart?.primary },
      secondary: chart.secondary && { ...chart.secondary, ...words.chart?.secondary },
      data: chart.data.map((datum, index) => ({ ...datum, label: words.chart?.data?.[index] ?? NOT_SHOWN })),
    },
    sections: article.sections.map((section, index) => {
      const { label, heading, paragraphs, points, callout } = words.sections[index]
      return {
        ...section,
        label,
        heading: heading ?? NOT_SHOWN,
        paragraphs: [...(paragraphs ?? [])],
        points: points && [...points],
        callout,
      }
    }),
    evidence: article.evidence.map((source) => ({ ...source, ...words.evidence[source.id ?? ''] })),
  }
}
