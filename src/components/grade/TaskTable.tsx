import { useMemo, useState, type ReactNode } from 'react'
import { AnswerKeyMark } from '../AnswerKeyNote'
import type { TaskGrade } from '../../hooks/useGrades'
import { shortPartId } from '../../lib/composedReport'
import { formatTrialScore, trialScoreTitle } from '../../lib/trialScore.js'
import { points } from '../results/readResults'
import { BANDS, arrange, bandOf, gapOf, type Band, type Choice, type Row, type Sort } from './readGrade'

export interface TaskRow extends Row { task: TaskGrade }

/** So many rows at first. All of them are one click away. */
const FIRST = 25
const FIELD = 'h-9 rounded-md border border-dash-border-active bg-dash-card px-2.5 text-sm text-dash-text'

/** Every task of the run in one table: to sort, to narrow down, and to search by job or by the id of the task. */
export default function TaskTable({ rows, colour, beside, experimentId }: { rows: readonly TaskRow[]; colour: string; beside: string | null; experimentId: string }) {
  const [choice, setChoice] = useState<Choice>({ sort: 'score', down: false, sector: '', band: 'all', words: '' })
  const [open, setOpen] = useState(false)
  const set = (change: Partial<Choice>) => setChoice((now) => ({ ...now, ...change }))
  const shown = useMemo(() => arrange(rows, choice), [rows, choice])
  const sectors = useMemo(() => [...new Set(rows.flatMap(({ sector }) => (sector ? [sector] : [])))].sort(), [rows])
  const bands = useMemo(() => BANDS.map((band) => ({ ...band, tasks: band.id === 'all' ? rows.length : rows.filter((row) => bandOf(row) === band.id).length })).filter(({ tasks }) => tasks > 0), [rows])
  const own = rows.some((row) => row.own !== null)
  const several = rows.some(({ task }) => task.scores.length > 1)
  const known = sectors.length > 0
  const two = rows.filter(({ task }) => task.score_exclusion).length
  const head = { choice, set }
  return (
    <section aria-labelledby="all-tasks" className="rounded-md border border-dash-border bg-dash-card px-4 pb-4 pt-4 md:px-6 md:pt-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="all-tasks" className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading">{rows.length === 1 ? 'The task' : `All ${rows.length} tasks`}</h2>
          <p role="status" className="mt-1 text-sm text-dash-text-secondary">{shown.length === rows.length ? 'Click a column name to sort by it.' : `${shown.length} of ${rows.length} tasks shown.`}</p>
        </div>
        {rows.length > 12 && (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <input type="search" aria-label="Search by job or task id" placeholder="Search a job" value={choice.words} onChange={(event) => set({ words: event.target.value })} className={`${FIELD} w-full placeholder:text-dash-text-muted sm:w-44`} />
            {known && (
              <select aria-label="Sector" value={choice.sector} onChange={(event) => set({ sector: event.target.value })} className={`${FIELD} min-w-0 flex-1 sm:flex-none`}>
                <option value="">All sectors</option>
                {sectors.map((name) => <option key={name}>{name}</option>)}
              </select>
            )}
            <select aria-label="Score" value={choice.band} onChange={(event) => set({ band: event.target.value as Band })} className={`${FIELD} min-w-0 flex-1 sm:flex-none`}>
              {bands.map(({ id, name, tasks }) => <option key={id} value={id}>{name} ({tasks})</option>)}
            </select>
          </div>
        )}
      </div>
      {two > 0 && <p className="mt-3 text-sm text-dash-text-muted">Two numbers for one score ({two} {two === 1 ? 'task' : 'tasks'}): the judge could not read some lines of the checklist. The first number is out of the lines that it read and is the published one, the second is out of the whole checklist.</p>}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="text-[13px] text-dash-text-secondary">
              <Head {...head} by="job">{known ? 'Job' : 'Task'}</Head>
              {known && <Head {...head} by="sector" className="hidden md:table-cell">Sector</Head>}
              <Head {...head} by="score" className="w-[92px] sm:w-[38%] md:w-[26%]">Score</Head>
              {beside && <Head {...head} by="gap" right><span className="hidden sm:inline">Against {beside.replace('gpt-', '')}</span><span aria-hidden="true" className="sm:hidden">vs {beside.replace('gpt-', '')}</span></Head>}
              {own && <Head {...head} by="own" right>Own score</Head>}
              {several && <th scope="col" className="border-b border-dash-border-active py-2 pr-4 font-semibold">Scores</th>}
              <Head {...head} by="id" className="hidden md:table-cell">Task</Head>
            </tr>
          </thead>
          <tbody>
            {(open ? shown : shown.slice(0, FIRST)).map((row) => (
              <tr key={row.id} data-task={row.id} data-task-part={row.task.part} className="border-b border-dash-border-subtle last:border-0 hover:bg-dash-card-hover">
                <th scope="row" className="py-2.5 pr-4 font-normal">
                  <span className="font-semibold text-dash-heading">{row.job ?? row.id}</span>
                  <AnswerKeyMark experimentId={experimentId} taskId={row.id} />
                  {known && <span className="mt-0.5 block text-[13px] text-dash-text-muted md:hidden">{row.sector} <span className="ml-1 font-mono text-xs">{row.id}</span></span>}
                  {row.why && <span className="mt-0.5 block text-[13px] text-dash-text-secondary sm:hidden">{row.why}</span>}
                </th>
                {known && <td className="hidden whitespace-nowrap py-2.5 pr-4 text-dash-text md:table-cell">{row.sector ?? '–'}</td>}
                <td data-testid="task-score" className="py-2.5 pr-4"><Score row={row} colour={colour} /></td>
                {beside && <td className="whitespace-nowrap py-2.5 pr-4 text-right tabular-nums text-dash-text">{row.marked ? <span className="text-dash-text-muted" title="One of the two answers holds content of the answer key">do not compare</span> : gapOf(row) === null ? '–' : points(gapOf(row) as number, 0, true)}</td>}
                {own && <td className="whitespace-nowrap py-2.5 pr-4 text-right tabular-nums text-dash-text">{row.own === null ? '–' : `${row.own} of 10`}</td>}
                {several && <td className="py-2.5 pr-4"><Trials task={row.task} /></td>}
                <td className="hidden whitespace-nowrap py-2.5 font-mono text-xs text-dash-text-secondary md:table-cell">{row.id}{row.task.part && <span className="ml-2 font-sans text-dash-text-muted">{shortPartId(row.task.part)}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!open && shown.length > FIRST && <button type="button" onClick={() => setOpen(true)} className="mt-3 w-full rounded-md border border-dash-border-active py-2.5 text-sm font-semibold text-dash-accent hover:bg-dash-card-hover">Show all {shown.length} tasks</button>}
        {!shown.length && <p className="py-8 text-center text-dash-text-secondary">No task fits. <button type="button" onClick={() => set({ sector: '', band: 'all', words: '' })} className="text-dash-accent underline underline-offset-4">Show all tasks</button></p>}
      </div>
    </section>
  )
}

/** The name of a column, which sorts by it: the lowest value on top, and with a second click the highest. */
function Head({ by, choice, set, right = false, className = '', children }: { by: Sort; choice: Choice; set: (change: Partial<Choice>) => void; right?: boolean; className?: string; children: ReactNode }) {
  const on = choice.sort === by
  return (
    <th scope="col" aria-sort={on ? (choice.down ? 'descending' : 'ascending') : 'none'} className={`border-b border-dash-border-active pr-4 ${right ? 'text-right' : ''} ${className}`}>
      <button type="button" onClick={() => set({ sort: by, down: on ? !choice.down : false })} className={`inline-flex min-h-9 items-center gap-1 whitespace-nowrap font-semibold hover:text-dash-heading ${on ? 'text-dash-heading' : ''}`}>
        {children}<span aria-hidden="true" className={`w-3 text-dash-accent ${on ? '' : 'opacity-0'}`}>{on && choice.down ? '↓' : '↑'}</span>
      </button>
    </th>
  )
}

/** The score as a bar and a number, or the reason why there is none. */
function Score({ row, colour }: { row: TaskRow; colour: string }) {
  const { score_exclusion: exclusion } = row.task
  if (row.state !== 'judged') {
    return (
      <span className="flex items-center gap-3">
        <span className="hidden min-w-0 flex-1 text-[13px]/[1.35] text-dash-text-secondary sm:block">{row.why}</span>
        <span className="min-w-[34px] text-right font-semibold tabular-nums text-dash-heading">{row.state === 'zero' ? 0 : <span className="font-normal text-dash-text-muted"><span aria-hidden="true">–</span><span className="sr-only">no score</span></span>}</span>
      </span>
    )
  }
  const score = row.score as number
  // A score just under 100 or over 0 must not be rounded to the end it did not reach.
  const text = (value: number, digits: number) => (digits === 0 && ((value < 100 && value >= 99.5) || (value > 0 && value < 0.5)) ? value.toFixed(1) : value.toFixed(digits))
  const digits = exclusion && score.toFixed(0) === exclusion.pct_full_denominator.toFixed(0) ? 2 : 0
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="hidden h-[10px] min-w-0 flex-1 overflow-hidden rounded-[2px] bg-dash-border-subtle sm:block"><span className="block h-full" style={{ width: `${row.score}%`, backgroundColor: colour }} /></span>
      <span className="min-w-[34px] whitespace-nowrap text-right font-semibold tabular-nums text-dash-heading">
        <span title={`${Number(score.toFixed(2))} points`}>{text(score, digits)}</span>
        {exclusion && (
          <span
            className="font-normal text-dash-text-muted"
            title={`${exclusion.items} ${exclusion.items === 1 ? 'line' : 'lines'} of the checklist, worth ${exclusion.excluded_max} ${exclusion.excluded_max === 1 ? 'point' : 'points'}, could not be read. ${score.toFixed(2)} is out of the ${exclusion.read_max} points that were read, ${exclusion.pct_full_denominator.toFixed(2)} is out of the whole checklist.`}
          > / {text(exclusion.pct_full_denominator, digits)}</span>
        )}
      </span>
    </span>
  )
}

/** Where a task was judged more than once: every score that it got. */
function Trials({ task }: { task: TaskGrade }) {
  return (
    <span className="flex flex-wrap gap-1">
      {task.scores.map((score, index) => (
        <span
          key={index}
          data-testid="trial-score"
          title={trialScoreTitle(score, task.scores.length === 1 ? task.pct_exact : undefined)}
          className={`inline-flex h-6 min-w-6 items-center justify-center rounded px-1 text-xs font-medium tabular-nums ${score === 1 ? 'bg-dash-good/10 text-dash-good' : score === 0 ? 'bg-dash-bad/10 text-dash-bad' : 'bg-dash-surface text-dash-text'}`}
        >
          {formatTrialScore(score)}
        </span>
      ))}
    </span>
  )
}
