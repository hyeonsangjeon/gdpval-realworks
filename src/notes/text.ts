import {
  experimentGroups,
  journalArticles,
  journalTerms,
  lensLabels,
  noteCards,
  timelineEvents,
  type ExperimentGroup,
  type ExperimentGroupId,
  type JournalArticle,
  type JournalLens,
  type JournalSlug,
  type JournalTermKey,
  type NoteSlug,
  type OwnSlug,
  type TimelineEvent,
  type TimelineEventId,
} from '../data/journal'
import { journalCatalog, type JournalLink, type NoteTopic } from '../data/journalLinks'
import type { RepositoryId } from '../data/repositories'
import { relatedNoteLensLabels, relatedNoteTitle } from '../data/relatedNoteLabels'
import type { KoreanNoteCard, NoteCard } from './article'
import type { NoteLanguage } from './language'
import { withWords, type AnyNoteWords, type Wording } from './wording'
import * as koPrompt from './ko/when-more-prompt-is-less'
import * as koRuntime from './ko/360-minute-experiment'
import * as koIntegrity from './ko/honest-pipeline-lower-score'
import * as koPerception from './ko/from-audio-to-multimodal-sandbox'
import * as koSuccess from './ko/what-does-success-mean'
import * as koSandbox from './ko/why-build-a-sandbox'
import * as koShared from './ko/shared'
import { card as koJudge } from './ko/cards/how-far-to-trust-an-ai-grade'
import { card as koSeen } from './ko/cards/what-the-checker-saw'
import { card as koEffort } from './ko/cards/does-more-thinking-help'
import { card as koAgent } from './ko/cards/when-an-ai-never-finishes'
import { card as koServing } from './ko/cards/is-your-own-gpu-cheaper'
import * as enPrompt from './en/when-more-prompt-is-less'
import * as enRuntime from './en/360-minute-experiment'
import * as enIntegrity from './en/honest-pipeline-lower-score'
import * as enPerception from './en/from-audio-to-multimodal-sandbox'
import * as enSuccess from './en/what-does-success-mean'
import * as enSandbox from './en/why-build-a-sandbox'
import * as enShared from './en/shared'
import { card as enJudge } from './en/cards/how-far-to-trust-an-ai-grade'
import { card as enSeen } from './en/cards/what-the-checker-saw'
import { card as enEffort } from './en/cards/does-more-thinking-help'
import { card as enAgent } from './en/cards/when-an-ai-never-finishes'
import { card as enServing } from './en/cards/is-your-own-gpu-cheaper'

/**
 * Everything the Field Notes say, once per language.
 *
 * The Korean articles, cards, questions and events are in `src/data/journal.ts`
 * together with their links, citations and numbers. The rest of the Korean is
 * in `./ko`, and the English is in `./en`, one file per note and one for what
 * the pages share. `./en` is typed from the Korean, so a string that is missing
 * there does not compile, and the pages hold no words of their own.
 */
interface NoteContents {
  /** The six notes whose text comes with the pages. The others fetch theirs: `src/notes/pages`. */
  articles: JournalArticle[]
  /** Every note as the list shows it, in the order of the catalog. */
  entries: NoteEntry[]
  lensLabels: Record<JournalLens, string>
  terms: Record<JournalTermKey, { term: string; meaning: string }>
  groups: ExperimentGroup[]
  events: TimelineEvent[]
}

/** A note on the list page, and under "read next". */
export interface NoteEntry {
  slug: NoteSlug
  title: string
  lens: JournalLens
  topic: NoteTopic
  relatedExperiments: readonly string[]
  repositories: readonly RepositoryId[]
  readNext?: readonly string[]
  period: string
  readingMinutes: number
  featured?: boolean
  answer: string
  limit: string
}

/** The cards of the notes that have files of their own. A new note does not compile without a line in each. */
const koreanCards: Record<OwnSlug, KoreanNoteCard> = {
  'how-far-to-trust-an-ai-grade': koJudge,
  'what-the-checker-saw': koSeen,
  'does-more-thinking-help': koEffort,
  'when-an-ai-never-finishes': koAgent,
  'is-your-own-gpu-cheaper': koServing,
}
const englishCards: Record<OwnSlug, NoteCard> = {
  'how-far-to-trust-an-ai-grade': enJudge,
  'what-the-checker-saw': enSeen,
  'does-more-thinking-help': enEffort,
  'when-an-ai-never-finishes': enAgent,
  'is-your-own-gpu-cheaper': enServing,
}
/** By any slug: undefined for the first six. */
type Cards<Card> = Partial<Record<NoteSlug, Card>>

function entriesOf(articles: readonly JournalArticle[], cards: Record<JournalSlug, { answer: string; limit: string }>, own: Cards<NoteCard>, titleOf: (slug: NoteSlug) => string): NoteEntry[] {
  return (Object.keys(journalCatalog) as NoteSlug[]).map((slug) => {
    const { lens, topic, relatedExperiments, repositories = [], readNext }: JournalLink = journalCatalog[slug]
    const about = { slug, title: titleOf(slug), lens, topic, relatedExperiments, repositories, readNext }
    const card = own[slug]
    const facts = (koreanCards as Cards<KoreanNoteCard>)[slug] ?? articles.find((one) => one.slug === slug)
    if (!facts) throw new Error(`${slug} has no text`)
    const { period, readingMinutes } = facts
    if (card) return { ...about, readingMinutes, ...card }
    const { featured } = facts as JournalArticle
    return { ...about, period, readingMinutes, featured, ...cards[slug as JournalSlug] }
  })
}

const korean = {
  page: koShared.page,
  list: koShared.list,
  prompt: koPrompt,
  runtime: koRuntime,
  integrity: koIntegrity,
  perception: koPerception,
  success: koSuccess,
  sandbox: koSandbox,
}

export type NoteText = Wording<typeof korean> & NoteContents

const englishWords: Record<JournalSlug, AnyNoteWords> = {
  'when-more-prompt-is-less': enPrompt.article,
  '360-minute-experiment': enRuntime.article,
  'honest-pipeline-lower-score': enIntegrity.article,
  'from-audio-to-multimodal-sandbox': enPerception.article,
  'what-does-success-mean': enSuccess.article,
  'why-build-a-sandbox': enSandbox.article,
}

const englishArticles = journalArticles.map((article) => (
  withWords(article, relatedNoteTitle(article.slug), englishWords[article.slug as JournalSlug])
))

export const noteText: Record<NoteLanguage, NoteText> = {
  ko: {
    ...korean,
    articles: journalArticles,
    entries: entriesOf(journalArticles, noteCards, koreanCards, (slug) => journalCatalog[slug].title),
    lensLabels,
    terms: journalTerms,
    groups: experimentGroups,
    events: timelineEvents,
  },
  en: {
    page: enShared.page,
    list: enShared.list,
    prompt: enPrompt,
    runtime: enRuntime,
    integrity: enIntegrity,
    perception: enPerception,
    success: enSuccess,
    sandbox: enSandbox,
    articles: englishArticles,
    entries: entriesOf(englishArticles, enShared.cards, englishCards, relatedNoteTitle),
    lensLabels: relatedNoteLensLabels,
    terms: enShared.terms,
    groups: experimentGroups.map((group) => ({ ...group, ...enShared.groups[group.id as ExperimentGroupId] })),
    events: timelineEvents.map((event) => ({ ...event, ...enShared.events[event.id as TimelineEventId] })),
  },
}
