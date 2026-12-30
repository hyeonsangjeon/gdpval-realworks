import { answerKeyNote } from '../../lib/scoreBasis.js'
import type { Run } from './readRuns'

/** The tasks of a judged run whose answers hold content of the answer key, by the first eight characters of their ids, and the link to the evidence. */
export function answerKeyOf({ grade }: Pick<Run, 'grade'>): { tasks: readonly string[]; link?: { label: string; href: string } } {
  return answerKeyNote(grade?.split('__')[0]) ?? { tasks: [] }
}
