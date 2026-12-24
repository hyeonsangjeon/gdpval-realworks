import type { JournalArticle, KoreanNote, NoteSlug, OwnSlug } from '../data/journal'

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

/** What the picture's words already get from the text that carries the data. */
type HeroFromData<Data> = Data extends { hero: infer Words } ? Words : unknown

/** The words of the picture the data does not bring. With nothing left the part is not asked for at all. */
type HeroRest<Words, Data> = keyof Omit<Words, keyof HeroFromData<Data>> extends never
  ? unknown
  : { readonly hero: Omit<Words, keyof HeroFromData<Data>> }

type HeroWords<Note> = Note extends { hero: infer Hero } ? Wording<Pick<Hero, Extract<keyof Hero, 'alt' | 'caption'>>> : unknown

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
 * Links, citations, dates and experiment lists are never here. They come from
 * the Korean note, so they cannot differ. The charts have files of their own.
 */
export type NoteWords<Slug extends NoteSlug, Data = unknown> = {
  readonly dek: string
  readonly background: Wording<KoreanNote<Slug>['background']['paragraphs']>
  readonly thesis: string
  readonly sections: SectionList<KoreanNote<Slug>['sections'], Data>
  readonly evidence: {
    readonly [Source in KoreanNote<Slug>['evidence'][number] as Source['id']]: { readonly label: string; readonly detail: string }
  }
}
  & HeroRest<HeroWords<KoreanNote<Slug>>, Data>
  /** When the experiments ran, as the line above the title says it. A note with files of its own says it on its card. */
  & (Slug extends OwnSlug ? unknown : { readonly period: string })
  /** The titles of the columns the note grew out of, in the same order. */
  & (KoreanNote<Slug> extends { origin: infer Columns } ? { readonly origin: { readonly [Index in keyof Columns]: string } } : unknown)

/** {@link NoteWords} of any note, for the code that lays them over the Korean one. */
export interface AnyNoteWords {
  readonly dek: string
  readonly background: readonly string[]
  readonly thesis: string
  readonly period?: string
  readonly origin?: readonly string[]
  readonly hero?: { readonly alt?: string; readonly caption?: string }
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
  const { hero } = article
  return {
    ...article,
    title,
    dek: words.dek,
    thesis: words.thesis,
    period: words.period ?? NOT_SHOWN,
    origin: article.origin?.map((column, index) => ({ ...column, title: words.origin?.[index] ?? NOT_SHOWN })),
    background: article.background && { ...article.background, paragraphs: [...words.background] },
    hero: hero && { ...hero, alt: words.hero?.alt ?? NOT_SHOWN, caption: words.hero?.caption ?? NOT_SHOWN },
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
