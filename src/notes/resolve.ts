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
  chart?: { readonly description: string; readonly data: readonly string[]; readonly caveat?: string }
  sections: Readonly<Record<string, { readonly heading?: string; readonly paragraphs: readonly string[] }>>
}

/**
 * A note with its data in it. The words come in one language, and `bars` are
 * the chart's values, which are the same in both: one pair for each label.
 */
function withData(article: JournalArticle, words: WordsFromData, bars: { primary: number; secondary: number }[] = []) {
  const { chart } = words
  return {
    metrics: words.metrics ?? article.metrics,
    hero: article.hero ? { ...article.hero, ...words.hero } : undefined,
    chart: article.comparisonChart && chart ? {
      ...article.comparisonChart,
      ...chart,
      data: bars.map((bar, index) => ({ label: chart.data[index], ...bar })),
    } : undefined,
    sections: article.sections.map((section) => {
      const fromData = section.benchmarkNarrative && words.sections[section.benchmarkNarrative]
      return fromData ? { ...section, ...fromData, paragraphs: [...fromData.paragraphs] } : section
    }),
  }
}

export function resolvePromptComplexityArticle(article: JournalArticle, benchmark: ReadyPromptBenchmark, text: NoteText) {
  return withData(article, text.prompt.resolved(benchmark), benchmark.rows.map((row) => (
    { primary: row.otherErrorCount, secondary: row.instructionErrorCount }
  )))
}

export function resolveRuntimeArticle(article: JournalArticle, benchmark: ReadyRuntimeBenchmark, text: NoteText) {
  const { exp025, exp026 } = benchmark
  return withData(article, text.runtime.resolved(benchmark), [
    { primary: exp025.successCount, secondary: exp025.totalTasks - exp025.successCount },
    { primary: exp026.successCount, secondary: exp026.totalTasks - exp026.successCount },
  ])
}

export function resolveIntegrityArticle(article: JournalArticle, benchmark: ReadyIntegrityBenchmark, text: NoteText) {
  return withData(article, text.integrity.resolved(benchmark))
}

/** No chart: its two measures are the ones already printed on the three cards of the picture. */
export function resolvePerceptionArticle(article: JournalArticle, benchmark: ReadyPerceptionBenchmark, text: NoteText) {
  return withData(article, text.perception.resolved(benchmark))
}

export function resolveSuccessArticle(article: JournalArticle, benchmark: SuccessBenchmarkReady, text: NoteText) {
  const { passingScore, byScore } = benchmark.selfCheck
  return withData(article, text.success.resolved(benchmark), byScore.map(({ score, tasks }) => ({
    primary: score < passingScore ? 0 : tasks,
    secondary: score < passingScore ? tasks : 0,
  })))
}
