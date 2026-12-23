import type { JournalArticle, JournalMetric } from '../data/journal'
import type { ReadyIntegrityBenchmark } from '../lib/integrityNoteBenchmark'
import type { ReadyPerceptionBenchmark } from '../lib/perceptionNoteBenchmark'
import type { ReadyPromptBenchmark } from '../lib/promptComplexityBenchmark'
import type { ReadyRuntimeBenchmark } from '../lib/runtimeNoteBenchmark'
import type { SuccessBenchmarkReady } from '../lib/successNoteBenchmark'
import type { NoteText } from './text'

/** What a note says once its data is there. Whatever stands here replaces the note's own text. */
interface WordsFromData {
  metrics?: readonly JournalMetric[]
  hero: { readonly alt: string; readonly caption?: string }
  sections: Readonly<Record<string, { readonly heading?: string; readonly paragraphs: readonly string[] }>>
}

/** A note with its data in it, in the one language the words come in. */
function withData(article: JournalArticle, words: WordsFromData) {
  return {
    metrics: words.metrics ?? article.metrics,
    hero: article.hero ? { ...article.hero, ...words.hero } : undefined,
    sections: article.sections.map((section) => {
      const fromData = section.benchmarkNarrative && words.sections[section.benchmarkNarrative]
      return fromData ? { ...section, ...fromData, paragraphs: [...fromData.paragraphs] } : section
    }),
  }
}

export function resolvePromptComplexityArticle(article: JournalArticle, benchmark: ReadyPromptBenchmark, text: NoteText) {
  return withData(article, text.prompt.resolved(benchmark))
}

export function resolveRuntimeArticle(article: JournalArticle, benchmark: ReadyRuntimeBenchmark, text: NoteText) {
  return withData(article, text.runtime.resolved(benchmark))
}

export function resolveIntegrityArticle(article: JournalArticle, benchmark: ReadyIntegrityBenchmark, text: NoteText) {
  return withData(article, text.integrity.resolved(benchmark))
}

export function resolvePerceptionArticle(article: JournalArticle, benchmark: ReadyPerceptionBenchmark, text: NoteText) {
  return withData(article, text.perception.resolved(benchmark))
}

export function resolveSuccessArticle(article: JournalArticle, benchmark: SuccessBenchmarkReady, text: NoteText) {
  return withData(article, text.success.resolved(benchmark))
}
