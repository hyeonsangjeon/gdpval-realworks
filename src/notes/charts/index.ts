import type { NoteSlug } from '../../data/journal'
import type { ReadyChart } from './define'
import prompt from './when-more-prompt-is-less'
import runtime from './360-minute-experiment'
import integrity from './honest-pipeline-lower-score'
import perception from './from-audio-to-multimodal-sandbox'
import success from './what-does-success-mean'
import sandbox from './why-build-a-sandbox'

/** The charts of every note. A new note does not compile without an entry here. */
export const chartSets: Record<NoteSlug, readonly ReadyChart[]> = {
  'when-more-prompt-is-less': prompt,
  '360-minute-experiment': runtime,
  'honest-pipeline-lower-score': integrity,
  'from-audio-to-multimodal-sandbox': perception,
  'what-does-success-mean': success,
  'why-build-a-sandbox': sandbox,
}
