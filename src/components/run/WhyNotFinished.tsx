import ResultCard from '../results/ResultCard'
import { Lost } from '../results/ScoreDots'
import { NO_REASON, reasonsOfRun, type RunRow } from './readRun'
import { CONTENT_FILTERED_NOTE, NO_REASON_RECORDED, REASON_IS_VERBATIM_NOTE, isBenchmarkOutcome } from '../../lib/failureReason'

const [SIZE, STEP, ACROSS] = [11, 14, 10]
/** So many tasks are named here one by one. For more there is the list below. */
const NAMED = 12

interface Props {
  rows: readonly RunRow[]
  /** We read the reasons out of the record of the run ourselves. */
  read: boolean
  onShow: (reason: string) => void
  onOpen: (row: RunRow) => void
}

const listed = (words: readonly { word: string; tasks: number }[]) => words.map(({ word, tasks }) => (words.length > 1 ? `${word} (${tasks})` : word)).join(', ') || '–'

/** Every task that did not finish as one square, by reason. The number leads to the tasks in the list. */
export default function WhyNotFinished({ rows, read, onShow, onOpen }: Props) {
  const groups = reasonsOfRun(rows)
  const lost = groups.reduce((sum, group) => sum + group.rows.length, 0)
  if (!lost) return null
  const words = groups.some(({ recorded }) => recorded.length > 0)
  return (
    <ResultCard
      close
      title="Why did tasks not finish?"
      lead={lost === 1 ? 'One square for the one task that ended without an answer.' : `One square for each of the ${lost} tasks that ended without an answer.`}
      note={`${read ? 'We read the reasons out of the record of the run ourselves. ' : ''}${words ? 'Words in typewriter letters are what the run itself wrote down. ' : ''}A reason says how a task ended, not whose fault it was.`}
      table={{ head: ['Reason', 'Tasks', 'In more detail', 'As recorded'], words: [2, 3], rows: groups.map(({ name, rows: some, said, recorded }) => [name, some.length, listed(said), listed(recorded)]) }}
    >
      <ul data-testid="failure-breakdown" data-failed={lost} className="divide-y divide-dash-border-subtle text-sm">
        {groups.map(({ name, rows: some, said, recorded }) => (
          <li key={name} data-why={name} data-failure-uncategorised={name === NO_REASON ? some.length : undefined} className="py-2.5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,1fr)_140px_auto]">
              <span className="text-dash-text">
                {name}
                <span className="block text-xs/[1.5] text-dash-text-muted">
                  {said.map(({ word, tasks }, index) => <span key={word}>{index > 0 && ', '}<span data-closer={word}>{word}</span>{said.length + recorded.length > 1 && some.length > 1 && ` ${tasks}`}</span>)}
                  {recorded.map(({ word, tasks }, index) => <span key={word}>{index + said.length > 0 && ', '}<span className="font-mono" data-failure-category={word} data-failure-count={tasks} title={isBenchmarkOutcome(word) ? CONTENT_FILTERED_NOTE : REASON_IS_VERBATIM_NOTE}>{word}</span>{recorded.length > 1 && ` ${tasks}`}</span>)}
                  {name === NO_REASON && NO_REASON_RECORDED}
                </span>
              </span>
              <svg aria-hidden="true" width="100%" viewBox={`0 0 ${ACROSS * STEP} ${Math.ceil(some.length / ACROSS) * STEP}`} preserveAspectRatio="xMinYMid meet" style={{ maxWidth: ACROSS * STEP }} className="order-3 col-span-2 sm:order-2 sm:col-span-1">
                {some.map((row, index) => <Lost key={row.id} x={(index % ACROSS) * STEP} y={Math.floor(index / ACROSS) * STEP + 1} size={SIZE} zero />)}
              </svg>
              <button type="button" onClick={() => onShow(name)} aria-label={`Show the tasks: ${name}`} className="order-2 -my-1 min-h-9 min-w-9 rounded-md text-right font-semibold tabular-nums text-dash-accent underline underline-offset-4">{some.length}</button>
            </div>
            {lost <= NAMED && (
              <ul className="mt-1.5 space-y-1 text-[13px]/[1.45] text-dash-text-secondary">
                {some.map((row) => (
                  <li key={row.id} className="flex justify-between gap-x-4">
                    <button type="button" onClick={() => onOpen(row)} title={`Task ${row.id}`} className="min-w-0 text-left underline decoration-dash-border-active underline-offset-4 hover:text-dash-heading hover:decoration-dash-accent">{row.job}</button>
                    {recorded.length > 1 ? <span className="font-mono text-xs/[1.6] text-dash-text-muted">{row.reason?.recorded}</span> : said.length > 1 ? <span className="text-xs/[1.6] text-dash-text-muted">{row.reason?.said}</span> : <span className="hidden shrink-0 text-dash-text-muted sm:inline">{row.sector}</span>}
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
