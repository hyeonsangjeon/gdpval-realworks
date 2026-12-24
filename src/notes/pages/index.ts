import type { NoteSlug } from '../../data/journalLinks'
import type { NotePage } from '../article'
import type { ReadyChart } from '../charts/define'

/** The first six notes have their text with the list, in `src/data/journal.ts`. Only their charts are fetched. */
const chartsOnly = ({ default: charts }: { default: readonly ReadyChart[] }): NotePage => ({ charts })

/**
 * What each note's page fetches when it is opened, so that nobody waits for
 * the charts of ten other notes. Both languages come together: the switch keeps
 * the reader's place, and that only works if the other text is there at once.
 * A new note does not compile without a line here.
 */
export const notePages: Record<NoteSlug, () => Promise<NotePage>> = {
  'when-more-prompt-is-less': () => import('../charts/when-more-prompt-is-less').then(chartsOnly),
  '360-minute-experiment': () => import('../charts/360-minute-experiment').then(chartsOnly),
  'honest-pipeline-lower-score': () => import('../charts/honest-pipeline-lower-score').then(chartsOnly),
  'from-audio-to-multimodal-sandbox': () => import('../charts/from-audio-to-multimodal-sandbox').then(chartsOnly),
  'what-does-success-mean': () => import('../charts/what-does-success-mean').then(chartsOnly),
  'why-build-a-sandbox': () => import('../charts/why-build-a-sandbox').then(chartsOnly),
  'how-far-to-trust-an-ai-grade': () => import('./how-far-to-trust-an-ai-grade').then((page) => page.default),
  'what-the-checker-saw': () => import('./what-the-checker-saw').then((page) => page.default),
  'does-more-thinking-help': () => import('./does-more-thinking-help').then((page) => page.default),
  'when-an-ai-never-finishes': () => import('./when-an-ai-never-finishes').then((page) => page.default),
  'is-your-own-gpu-cheaper': () => import('./is-your-own-gpu-cheaper').then((page) => page.default),
}
