/**
 * Checked by `tsc` and part of no page: what an English file may not leave out.
 * Every line under `@ts-expect-error` has one string too few. Should the types
 * ever let one of them through, that comment itself becomes the error.
 */
import type { ExperimentGroupId, TimelineEventId } from '../data/journal'
import type * as ko from './ko/360-minute-experiment'
import type * as shared from './ko/shared'
import type { NoteWords, Wording } from './wording'

type Runtime = NoteWords<'360-minute-experiment', ReturnType<typeof ko.resolved>>
type Sandbox = NoteWords<'why-build-a-sandbox'>
type Resolved = ReturnType<Wording<typeof ko.resolved>>
type Page = Wording<typeof shared.page>

declare const written: string
declare const source: { label: string; detail: string }
declare const sandbox: Sandbox
declare const page: Page

const { dek, ...withoutDek } = sandbox
const { citedIn, ...withoutCitedIn } = page
export const taken = [dek, citedIn]

export const incomplete = {
  // @ts-expect-error the opening text is missing
  dek: withoutDek satisfies Sandbox,
  // @ts-expect-error the third paragraph of the background is missing
  background: [written, written] satisfies Sandbox['background'],
  // @ts-expect-error the third paragraph of a section is missing
  paragraph: { label: written, heading: written, paragraphs: [written, written] } satisfies Sandbox['sections'][0],
  // @ts-expect-error the heading of a section is missing
  heading: { label: written, paragraphs: [written, written, written] } satisfies Sandbox['sections'][0],
  // @ts-expect-error the last section is missing
  section: [sandbox.sections[0], sandbox.sections[1], sandbox.sections[2], sandbox.sections[3], sandbox.sections[4]] satisfies Sandbox['sections'],
  // @ts-expect-error every source but one is missing
  source: { 'paired-analysis': source } satisfies Sandbox['evidence'],
  // @ts-expect-error the label of the second bar is missing
  bar: [written] satisfies Sandbox['chart']['data'],
  // @ts-expect-error the fourth paragraph with data is missing
  fromData: { paragraphs: [written, written, written] } satisfies Resolved['sections']['runtime-results'],
  // @ts-expect-error a button of the pages is missing
  button: withoutCitedIn satisfies Page,
  // @ts-expect-error every event but one is missing
  event: { 'run-cut-off': written } satisfies Record<TimelineEventId, string>,
  // @ts-expect-error every question but one is missing
  question: { 'reasoning-effort': written } satisfies Record<ExperimentGroupId, string>,
}

/** What the data brings is not asked for a second time. */
type Asks<Words, Key extends string> = Key extends keyof Words ? true : false
export const asks: [
  Asks<Runtime, 'hero'>,
  Asks<Runtime['chart'], 'description'>,
  Asks<Runtime['sections'][0], 'paragraphs'>,
  Asks<Runtime['sections'][3], 'paragraphs'>,
  Asks<Sandbox, 'hero'>,
] = [false, false, false, true, true]
