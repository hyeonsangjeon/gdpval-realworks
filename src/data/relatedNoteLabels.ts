import type { JournalLens, journalCatalog } from './journalLinks'

/**
 * English for the Related Notes card on an experiment page.
 *
 * The Notes articles stay Korean until multi-language support, and
 * `journalLinks.ts` is their catalog: its `lensLabels` and titles are what
 * `/notes` and `/notes/:slug` print, so they are not edited here. The
 * experiment page is English and reads these instead. Keyed by the catalog,
 * so a note added there without an English title here fails `tsc`.
 */
export const relatedNoteLensLabels: Record<JournalLens, string> = {
  experiment: 'Experiment retrospective',
  engineering: 'Engineering note',
  task: 'Task anatomy',
  domain: 'Domain observation',
}

const relatedNoteTitles: Record<keyof typeof journalCatalog, string> = {
  'when-more-prompt-is-less': 'Does a more complex prompt do better on real work?',
  '360-minute-experiment': 'Getting through 220 work tasks under a time limit',
  'honest-pipeline-lower-score': 'Recorded as a success, but was it really one?',
  'from-audio-to-multimodal-sandbox': 'When the AI could not hear the audio files',
  'what-does-success-mean': 'Does a 90.9% success rate mean the real work succeeded?',
  'why-build-a-sandbox': 'subprocess alone was not enough: why we built a sandbox',
}

/** The English title for a catalog slug. An unknown slug shows as the slug, never as the Korean title. */
export function relatedNoteTitle(slug: string): string {
  return (relatedNoteTitles as Record<string, string>)[slug] ?? slug
}
