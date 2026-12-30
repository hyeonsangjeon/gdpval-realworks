import { inWords, listed, plural } from '../results/readResults'
import { dates, monthName } from '../runs/readRuns'
import { judgesOf, kindOf, type Grading, type Kind, type Mark } from './readJudging'

export const LINK = 'text-dash-accent underline underline-offset-4'

/** `2026-08-31` as `31 August`. */
export const longDay = (date: string) => `${Number(date.slice(8))} ${monthName(date)}`
/** The days of a judging, or a dash where no record has them. */
export const daysOf = (grading: Grading) => (grading.date ? dates(grading) : '–')
export const pageOf = ({ grade }: Pick<Grading, 'grade'>) => `/grades/${encodeURIComponent(grade)}`

/** What to know before reading the average of a row. */
export function markWords(mark: Mark): string {
  if (mark[0] === 'origin') return 'Origin of the answers not verified'
  if (mark[0] === 'picked') return 'Picked tasks: the average says nothing about the model'
  if (mark[0] === 'part') return 'Part of a larger run: we conclude nothing from its average alone'
  if (mark[0] === 'key') return `${plural(mark[1], 'answer holds', 'answers hold')} content of the answer key`
  return `${mark[1]} of ${mark[2]} checklist lines have no mark`
}

const REASONS: Partial<Record<Kind, string>> = { earlier: 'Judged again later', recounts: 'The same marks, counted in another way', tests: 'A test of our own program', examples: 'A made-up example' }
/** Why the public list leaves a grading out. */
export function reasonWords(grading: Grading): string {
  const kind = kindOf(grading)
  return kind === 'parts' && grading.part ? `Part of ${grading.part}` : (kind && REASONS[kind]) || 'Not in the public list'
}

/** The gradings that the public list leaves out, counted by reason: `9 parts of the two results that ..., and 1 made-up example`. */
export function hiddenWords(hidden: readonly Grading[]): string {
  const of = (kind: Kind) => hidden.filter((one) => kindOf(one) === kind)
  const [parts, tests] = [of('parts'), of('tests')]
  const results = new Set(parts.map(({ part }) => part)).size
  const sizes = tests.map(({ tasks }) => tasks)
  const said = (count: number, words: string) => (count ? [words] : [])
  const [earlier, recounts, examples, others] = (['earlier', 'recounts', 'examples', 'others'] as const).map((kind) => of(kind).length)
  return listed([
    ...said(parts.length, `${plural(parts.length, 'part')} of the ${results === 1 ? 'result that was' : `${inWords(results).toLowerCase()} results that were`} put together from several runs`),
    ...said(earlier, `${plural(earlier, 'earlier grading')} of answers that were judged again`),
    ...said(recounts, `${plural(recounts, 'recount')} of the same marks`),
    ...said(tests.length, `${plural(tests.length, 'test')} of our program on ${Math.min(...sizes) < Math.max(...sizes) ? `${Math.min(...sizes)} to ` : ''}${plural(Math.max(...sizes), 'task')}`),
    ...said(examples, plural(examples, 'made-up example')),
    ...said(others, plural(others, 'other')),
  ])
}

/** Who judged, and that a judge can have marked the work of its own model. */
export function judgeWords(gradings: readonly Grading[]): string {
  const { judges, own } = judgesOf(gradings)
  const [{ judge }] = judges
  if (judges.length > 1) return `${listed(judges.map((one, at) => `${at ? one.gradings : plural(one.gradings, 'grading')} ${one.gradings === 1 ? 'has' : 'have'} ${one.judge}${at ? '' : ' as the judge'}`))}.${own ? ` In ${own} of them the judge marked the work of its own model.` : ''}`
  return `The judge of all ${gradings.length} gradings is ${judge}.${own ? ` It is also one of the models that did the tasks, so in ${own} of them it marked its own work.` : ''}`
}
