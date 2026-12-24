import type { JournalArticle, JournalTermKey } from '../data/journal'
import { journalCatalog, type NoteSlug } from '../data/journalLinks'
import { relatedNoteTitle } from '../data/relatedNoteLabels'
import type { ReadyChart } from './charts/define'
import type { NoteLanguage } from './language'
import { withWords, type AnyNoteWords } from './wording'

/** What the list page says about a note that has files of its own, and what the note's page repeats. Fetched with the list, so it stays small. */
export interface NoteCard {
  /** When the runs were made, as the line above the title says it. */
  readonly period: string
  /** The answer in one or two sentences. */
  readonly answer: string
  /** Its most important limit, in one sentence. */
  readonly limit: string
}
/** The Korean card also has what is no word and the same in every language. */
export interface KoreanNoteCard extends NoteCard {
  readonly publishedAt: string
  readonly revisedAt?: string
  readonly readingMinutes: number
}

/** A note in Korean, with its exact shape in its type: `../en/<slug>` is checked against it. The catalog and the card bring the rest. */
export type KoreanArticle = Pick<JournalArticle, 'dek' | 'thesis' | 'thesisCitations' | 'origin' | 'sections' | 'evidence'> & {
  readonly background: { paragraphs: string[]; terms: JournalTermKey[] }
}
export const koreanNote = <const Article extends KoreanArticle>(article: Article) => article

/** What the page of a note fetches when it is opened. The first six notes have their text in `src/data/journal.ts` and fetch only their charts. */
export interface NotePage {
  readonly charts: readonly ReadyChart[]
  readonly articles?: Readonly<Record<NoteLanguage, JournalArticle>>
}

/** A note with files of its own, whole in both languages. */
export function notePage(slug: NoteSlug, parts: { charts: readonly ReadyChart[]; korean: KoreanArticle; card: KoreanNoteCard; english: AnyNoteWords; englishCard: NoteCard }): NotePage {
  const { charts, korean, card, english, englishCard } = parts
  const { period, publishedAt, revisedAt, readingMinutes } = card
  const ko: JournalArticle = { ...(journalCatalog[slug] as Pick<JournalArticle, 'slug' | 'title' | 'lens' | 'relatedExperiments'>), ...korean, period, publishedAt, revisedAt, readingMinutes, metrics: [], readingStyle: 'reflective' }
  return { charts, articles: { ko, en: withWords(ko, relatedNoteTitle(slug), { ...english, period: englishCard.period }) } }
}
