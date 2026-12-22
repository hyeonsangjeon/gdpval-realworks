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
  type JournalTermKey,
  type NoteSlug,
  type TimelineEvent,
  type TimelineEventId,
} from '../data/journal'
import { relatedNoteLensLabels, relatedNoteTitle } from '../data/relatedNoteLabels'
import type { NoteLanguage } from './language'
import { withWords, type AnyNoteWords, type Wording } from './wording'
import * as koPrompt from './ko/when-more-prompt-is-less'
import * as koRuntime from './ko/360-minute-experiment'
import * as koIntegrity from './ko/honest-pipeline-lower-score'
import * as koPerception from './ko/from-audio-to-multimodal-sandbox'
import * as koSuccess from './ko/what-does-success-mean'
import * as koSandbox from './ko/why-build-a-sandbox'
import * as koShared from './ko/shared'
import * as enPrompt from './en/when-more-prompt-is-less'
import * as enRuntime from './en/360-minute-experiment'
import * as enIntegrity from './en/honest-pipeline-lower-score'
import * as enPerception from './en/from-audio-to-multimodal-sandbox'
import * as enSuccess from './en/what-does-success-mean'
import * as enSandbox from './en/why-build-a-sandbox'
import * as enShared from './en/shared'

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
  articles: JournalArticle[]
  lensLabels: Record<JournalLens, string>
  terms: Record<JournalTermKey, { term: string; meaning: string }>
  cards: Record<NoteSlug, { answer: string; limit: string }>
  groups: ExperimentGroup[]
  events: TimelineEvent[]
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

const englishArticles: Record<NoteSlug, AnyNoteWords> = {
  'when-more-prompt-is-less': enPrompt.article,
  '360-minute-experiment': enRuntime.article,
  'honest-pipeline-lower-score': enIntegrity.article,
  'from-audio-to-multimodal-sandbox': enPerception.article,
  'what-does-success-mean': enSuccess.article,
  'why-build-a-sandbox': enSandbox.article,
}

export const noteText: Record<NoteLanguage, NoteText> = {
  ko: {
    ...korean,
    articles: journalArticles,
    lensLabels,
    terms: journalTerms,
    cards: noteCards,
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
    articles: journalArticles.map((article) => (
      withWords(article, relatedNoteTitle(article.slug), englishArticles[article.slug as NoteSlug])
    )),
    lensLabels: relatedNoteLensLabels,
    terms: enShared.terms,
    cards: enShared.cards,
    groups: experimentGroups.map((group) => ({ ...group, ...enShared.groups[group.id as ExperimentGroupId] })),
    events: timelineEvents.map((event) => ({ ...event, ...enShared.events[event.id as TimelineEventId] })),
  },
}
