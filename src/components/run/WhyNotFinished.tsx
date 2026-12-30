import ResultCard from '../results/ResultCard'
import { Square } from '../errors/Reasons'
import { NO_REASON, reasonsOfRun, type RunRow } from './readRun'
import { CONTENT_FILTERED_NOTE, NO_REASON_RECORDED, REASON_IS_VERBATIM_NOTE, isBenchmarkOutcome } from '../../lib/failureReason'
import { REASONS } from '../../lib/whyNotFinished.js'

const [SIZE, STEP, ACROSS] = [11, 14, 10]
/** So many tasks are named here one by one. For more there is the list below. */
const NAMED = 12
/** Whether the card names its tasks. Then it needs the whole width of the page. */
export const namesTasks = (lost: number) => lost > 0 && lost <= NAMED

interface Props {
  rows: readonly RunRow[]
  /** We read the reasons out of the record of the run ourselves. */
  read: boolean
  onShow: (reason: string) => void
  onOpen: (row: RunRow) => void
}

type Words = readonly { word: string; tasks: number }[]
/** How often a word stands there, unless it is the one word for all tasks of the reason. The space keeps the count on the line of its word. */
const times = (words: Words, tasks: number, index: number) => (words.length > 1 || words[index].tasks < tasks ? `\u00a0(${words[index].tasks})` : '')
const listed = (words: Words, tasks: number) => words.map(({ word }, index) => word + times(words, tasks, index)).join(', ') || '–'
const colourOf = (name: string) => REASONS.find((reason) => reason.name === name)?.id ?? 'other'

/** Every task that did not finish as one square, by reason, in the colours of the page of the errors. The number leads to the tasks in the list. */
export default function WhyNotFinished({ rows, read, onShow, onOpen }: Props) {
  const groups = reasonsOfRun(rows)
  const lost = groups.reduce((sum, group) => sum + group.rows.length, 0)
  if (!lost) return null
  const words = groups.some(({ recorded }) => recorded.length > 0)
  const named = namesTasks(lost)
  const jobs = rows.filter(({ reason }) => reason).map(({ job }) => job)
  const twice = (job: string) => jobs.indexOf(job) !== jobs.lastIndexOf(job)
  return (
    <ResultCard
      close
      title="Why did tasks not finish?"
      lead={lost === 1 ? 'One square for the one task that ended without an answer.' : `One square for each of the ${lost} tasks that ended without an answer.`}
      note={`${read ? 'We read the reasons out of the record of the run ourselves. ' : ''}${words ? 'Words in typewriter letters are what the run itself wrote down. ' : ''}A reason says how a task ended, not whose fault it was.`}
      table={{ head: ['Reason', 'Tasks', 'In more detail', 'As recorded'], words: [2, 3], rows: groups.map(({ name, rows: some, said, recorded }) => [name, some.length, listed(said, some.length), listed(recorded, some.length)]) }}
    >
      <ul data-testid="failure-breakdown" data-failed={lost} className="divide-y divide-dash-border-subtle text-sm">
        {groups.map(({ name, rows: some, said, recorded }) => (
          <li key={name} data-why={name} data-failure-uncategorised={name === NO_REASON ? some.length : undefined} className={`py-2.5 ${named ? 'lg:grid lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:gap-x-12' : ''}`}>
            <div className={`grid grid-cols-[minmax(0,1fr)_auto] content-start items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,1fr)_140px_auto] ${named ? 'lg:grid-cols-[minmax(0,1fr)_auto]' : ''}`}>
              <span className="text-dash-text">
                {name}
                <span className="block text-xs/[1.5] text-dash-text-muted">
                  {said.map(({ word }, index) => <span key={word}>{index > 0 && ', '}<span data-closer={word}>{word}</span>{times(said, some.length, index)}</span>)}
                  {recorded.map(({ word, tasks }, index) => <span key={word}>{index + said.length > 0 && ', '}<span className="font-mono" data-failure-category={word} data-failure-count={tasks} title={isBenchmarkOutcome(word) ? CONTENT_FILTERED_NOTE : REASON_IS_VERBATIM_NOTE}>{word}</span>{times(recorded, some.length, index)}</span>)}
                  {name === NO_REASON && NO_REASON_RECORDED}
                </span>
              </span>
              <svg aria-hidden="true" width="100%" viewBox={`0 0 ${ACROSS * STEP} ${Math.ceil(some.length / ACROSS) * STEP}`} preserveAspectRatio="xMinYMid meet" style={{ maxWidth: ACROSS * STEP }} className={`order-3 col-span-2 sm:order-2 sm:col-span-1 ${named ? 'lg:order-3 lg:col-span-2' : ''}`}>
                {some.map((row, index) => <Square key={row.id} x={(index % ACROSS) * STEP} y={Math.floor(index / ACROSS) * STEP + 1} w={SIZE} reason={colourOf(name)} />)}
              </svg>
              <button type="button" onClick={() => onShow(name)} aria-label={`${some.length === 1 ? '1 task' : `${some.length} tasks`}: ${name}. Show ${some.length === 1 ? 'it' : 'them'}`} className="order-2 -my-1 min-h-9 min-w-9 rounded-md text-right font-semibold tabular-nums text-dash-accent underline underline-offset-4">{some.length}</button>
            </div>
            {named && (
              <ul className="mt-1.5 grid content-start gap-x-10 text-[13px]/[1.45] text-dash-text-secondary sm:mt-1 lg:mt-0 lg:grid-cols-2">
                {some.map((row) => (
                  <li key={row.id} className="flex items-start justify-between gap-x-4">
                    <button type="button" onClick={() => onOpen(row)} title={`Task ${row.id}`} className="min-h-7 min-w-0 py-1 text-left underline decoration-dash-border-active underline-offset-4 hover:text-dash-heading hover:decoration-dash-accent">{row.job}{twice(row.job) && <> <span className="whitespace-nowrap font-mono text-xs">{row.id}</span></>}</button>
                    <span className="hidden shrink-0 py-1 text-dash-text-muted sm:inline">{row.sector}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </ResultCard>
  )
}
