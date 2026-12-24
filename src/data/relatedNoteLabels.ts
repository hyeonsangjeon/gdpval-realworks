import type { JournalLens, journalCatalog } from './journalLinks'

/**
 * The notes' titles and category names in English: for the Related Notes card
 * on an experiment page, which is English for everyone, and for the notes
 * themselves when they are read in English. The Korean ones are in
 * `journalLinks.ts`. Keyed by that catalog, so a note added there without an
 * English title here fails `tsc`.
 */
export const relatedNoteLensLabels: Record<JournalLens, string> = {
  experiment: 'Looking back',
  engineering: 'How we built it',
  task: 'Opening the results',
  domain: 'One field of work',
}

const relatedNoteTitles: Record<keyof typeof journalCatalog, string> = {
  'when-more-prompt-is-less': 'Does a more detailed prompt do better on real work?',
  '360-minute-experiment': 'Getting through 220 work tasks under a time limit',
  'honest-pipeline-lower-score': 'Recorded as a success, but was it really one?',
  'from-audio-to-multimodal-sandbox': 'When the AI could not hear the audio files',
  'what-does-success-mean': 'Does a 90.9% success rate mean the work got done?',
  'why-build-a-sandbox': 'Why we built our own workspace for the AI',
  'how-far-to-trust-an-ai-grade': 'How far can you trust a grade from an AI?',
  'what-the-checker-saw': 'The AI gave full marks. How much had it seen?',
  'does-more-thinking-help': 'Is it worth paying an AI to think longer?',
  'when-an-ai-never-finishes': 'The cost of AI jobs that never finish',
  'is-your-own-gpu-cheaper': 'Is it cheaper to run a small model yourself?',
}

/** The English title for a catalog slug. An unknown slug shows as the slug, never as the Korean title. */
export function relatedNoteTitle(slug: string): string {
  return (relatedNoteTitles as Record<string, string>)[slug] ?? slug
}
