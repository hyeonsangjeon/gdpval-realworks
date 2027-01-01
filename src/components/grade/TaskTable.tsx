import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigationType } from 'react-router-dom'
import { AnswerKeyMark } from '../AnswerKeyNote'
import { pageAddress, useDebug } from '../PageFrame'
import type { TaskGrade } from '../../hooks/useGrades'
import { shortPartId } from '../../lib/composedReport'
import { formatTrialScore, trialScoreTitle } from '../../lib/trialScore.js'
import { points } from '../results/readResults'
import { BANDS, arrange, bandOf, gapOf, whole, type Band, type Choice, type Row, type Sort } from './readGrade'

export interface TaskRow extends Row { task: TaskGrade }

/** So many rows at first. All of them are one click away. */
const FIRST = 25
const FIELD = 'dash-field'

const START = { choice: { sort: 'score', down: false, sector: '', band: 'all', words: '' } as Choice, open: false }
/** How a reader left the table of a grading. A job leads to another page, and the way back leads to the same rows. */
const left = new Map<string, typeof START>()

/** Every task of the run in one table: to sort, to narrow down, and to search by job or by the id of the task. `run` is the page of the run, where a job leads to its task, or null where there is none. */
export default function TaskTable({ rows, colour, beside, experimentId, grading, run }: { rows: readonly TaskRow[]; colour: string; beside: string | null; experimentId: string; grading: string; run: string | null }) {
  const before = (useNavigationType() === 'POP' && left.get(grading)) || START
  const [choice, setChoice] = useState(before.choice)
  const [open, setOpen] = useState(before.open)
  useEffect(() => { left.set(grading, { choice, open }) }, [grading, choice, open])
  // The first row that the button brought takes the focus, so that a keyboard and a screen reader go on there.
  const next = useRef<HTMLTableRowElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const pressed = useRef(false)
  useLayoutEffect(() => { if (open && pressed.current) next.current?.focus({ preventScroll: true }) }, [open])
  const set = (change: Partial<Choice>) => setChoice((now) => ({ ...now, ...change }))
  const shown = useMemo(() => arrange(rows, choice), [rows, choice])
  const sectors = useMemo(() => [...new Set(rows.flatMap(({ sector }) => (sector ? [sector] : [])))].sort(), [rows])
  const { sector, band: picked, words } = choice
  // How many tasks a step of the scores would leave, with the kind of work and the words that are chosen already.
  const bands = useMemo(() => { const left = arrange(rows, { sort: 'id', down: false, sector, words, band: 'all' }); return BANDS.map((band) => ({ ...band, tasks: band.id === 'all' ? left.length : left.filter((row) => bandOf(row) === band.id).length })).filter(({ id, tasks }) => tasks > 0 || id === 'all' || id === picked) }, [rows, sector, words, picked])
  const own = rows.some((row) => row.own !== null)
  const several = rows.some(({ task }) => task.scores.length > 1)
  const known = sectors.length > 0
  const two = rows.filter(({ task }) => task.score_exclusion).length
  const head = { choice, set }
  return (
    <section aria-labelledby="all-tasks" className="rounded-md border border-dash-border bg-dash-card px-4 pb-4 pt-4 md:px-6 md:pt-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="all-tasks" ref={heading} tabIndex={-1} className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading">{rows.length === 1 ? 'The task' : `All ${rows.length} tasks`}</h2>
          <p role="status" className="mt-1 text-sm text-dash-text-secondary">{shown.length === rows.length ? `Click a column name to sort by it.${run ? ' A job leads to its files and its text.' : ''}` : `${shown.length} of ${rows.length} tasks fit.`}</p>
        </div>
        {rows.length > 12 && (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <input type="search" aria-label="Search by job or task id" placeholder="Job or task id" value={choice.words} onChange={(event) => set({ words: event.target.value })} className={`${FIELD} w-full placeholder:text-dash-text-muted sm:w-44`} />
            {known && (
              <select aria-label="Kind of work" value={choice.sector} onChange={(event) => set({ sector: event.target.value })} className={`${FIELD} min-w-0 flex-[1_1_10.2em] sm:flex-none`}>
                <option value="">All kinds of work</option>
                {sectors.map((name) => <option key={name}>{name}</option>)}
              </select>
            )}
            <select aria-label="Judged score" value={choice.band} onChange={(event) => set({ band: event.target.value as Band })} className={`${FIELD} min-w-0 flex-[1_1_10.2em] sm:flex-none`}>
              {bands.map(({ id, name, tasks }) => <option key={id} value={id}>{name} ({tasks})</option>)}
            </select>
          </div>
        )}
      </div>
      {two > 0 && <p className="mt-3 text-sm text-dash-text-muted">Two numbers for one score ({two} {two === 1 ? 'task' : 'tasks'}): the judge could not mark some lines of the checklist. The first number is out of the lines that it marked and is the published one, the second is out of the whole checklist.</p>}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="text-[13px] text-dash-text-secondary">
              <Head {...head} by="job">{known ? 'Job' : 'Task'}</Head>
              {known && <Head {...head} by="sector" className="hidden md:table-cell">Kind of work</Head>}
              <Head {...head} by="score" className="w-[92px] sm:w-[38%] md:w-[26%]"><span className="w-min whitespace-normal text-left sm:w-auto sm:whitespace-nowrap">Judged score</span></Head>
              {beside && <Head {...head} by="gap" right><span className="hidden sm:inline">Against {beside.replace('gpt-', '')}</span><span className="w-min whitespace-normal text-right sm:hidden">vs <span className="whitespace-nowrap">{beside.replace('gpt-', '')}</span></span></Head>}
              {own && <Head {...head} by="own" right className="hidden sm:table-cell">Own score</Head>}
              {several && <th scope="col" className="border-b border-dash-border-active py-2 pr-4 font-semibold">Scores</th>}
              <Head {...head} by="id" className="hidden md:table-cell">{rows.some(({ task }) => task.part) ? 'Task and its run' : 'Task'}</Head>
            </tr>
          </thead>
          <tbody>
            {(open ? shown : shown.slice(0, FIRST)).map((row, index) => (
              <tr key={row.id} {...(index === FIRST ? { ref: next, tabIndex: -1 } : {})} data-task={row.id} data-task-part={row.task.part} className="border-b border-dash-border-subtle last:border-0">
                <th scope="row" className="py-2.5 pr-4 font-normal">
                  <JobLink run={run} task={row.id} className="font-semibold text-dash-heading">{row.job ?? row.id}</JobLink>
                  <AnswerKeyMark experimentId={experimentId} taskId={row.id} />
                  {known && <span className="mt-0.5 block text-[13px] text-dash-text-muted md:hidden"><span className="mr-1">{row.sector}</span> <span className="font-mono text-xs">{row.id}</span></span>}
                  {own && row.own !== null && <span className="mt-0.5 block text-[13px] text-dash-text-muted sm:hidden">own score {row.own} of 10</span>}
                  {row.why && <span className="mt-0.5 block text-[13px] text-dash-text-secondary sm:hidden">{row.why}</span>}
                  {row.state === 'judged' && <span aria-hidden="true" className="mt-1.5 block h-[6px] overflow-hidden rounded-[2px] bg-dash-border-subtle sm:hidden"><span className="block h-full" style={{ width: `${row.score}%`, backgroundColor: colour }} /></span>}
                </th>
                {known && <td className="hidden whitespace-nowrap py-2.5 pr-4 text-dash-text md:table-cell">{row.sector ?? '–'}</td>}
                <td data-testid="task-score" className="py-2.5 pr-4"><Score row={row} colour={colour} /></td>
                {beside && <td className="py-2.5 text-right tabular-nums text-dash-text sm:whitespace-nowrap sm:pr-4">{row.marked ? <span className="text-dash-text-muted" title="One of the two answers holds content of the answer key">do not compare</span> : gapOf(row) === null ? '–' : points(gapOf(row) as number, 0, true)}</td>}
                {own && <td className="hidden whitespace-nowrap py-2.5 pr-4 text-right tabular-nums text-dash-text sm:table-cell">{row.own === null ? '–' : `${row.own} of 10`}</td>}
                {several && <td className="py-2.5 pr-4"><Trials task={row.task} /></td>}
                <td className="hidden whitespace-nowrap py-2.5 font-mono text-xs text-dash-text-secondary md:table-cell">{row.id}{row.task.part && <span className="ml-2 font-sans text-dash-text-muted">{shortPartId(row.task.part)}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length > FIRST && <button type="button" onClick={() => { pressed.current = true; setOpen(!open) }} className="mt-3 w-full rounded-md border border-dash-border-active py-2.5 text-sm font-semibold text-dash-accent hover:bg-dash-card-hover">{open ? `Show only the first ${FIRST}` : `Show all ${shown.length} tasks`}</button>}
        {!shown.length && <p className="py-8 text-center text-dash-text-secondary">No task fits. <button type="button" onClick={() => { set({ sector: '', band: 'all', words: '' }); heading.current?.focus({ preventScroll: true }) }} className="text-dash-accent underline underline-offset-4">Show all tasks</button></p>}
      </div>
    </section>
  )
}

/** The name of a job. Where the run has a page, it leads to the task there, with its files and its text. */
export function JobLink({ run, task, title, className = '', children }: { run: string | null; task: string; title?: string; className?: string; children: string }) {
  const debug = useDebug()
  if (!run) return <span title={title} className={className}>{children}</span>
  return <Link to={pageAddress('experiments', run, debug, { task })} title={title} className={`${className} underline decoration-dash-border-active underline-offset-4 hover:decoration-dash-accent`}>{children}</Link>
}

/** The name of a column, which sorts by it: the lowest value on top, and with a second click the highest. */
function Head({ by, choice, set, right = false, className = '', children }: { by: Sort; choice: Choice; set: (change: Partial<Choice>) => void; right?: boolean; className?: string; children: ReactNode }) {
  const on = choice.sort === by
  return (
    <th scope="col" aria-sort={on ? (choice.down ? 'descending' : 'ascending') : 'none'} className={`border-b border-dash-border-active ${right ? 'text-right sm:pr-4' : 'pr-4'} ${className}`}>
      <button type="button" onClick={() => set({ sort: by, down: on ? !choice.down : false })} className={`inline-flex min-h-9 items-center gap-1 whitespace-nowrap font-semibold hover:text-dash-heading ${on ? 'text-dash-heading' : ''}`}>
        {!right && children}<span aria-hidden="true" className={`w-3 text-dash-accent ${on ? '' : 'opacity-0'}`}>{on && choice.down ? '↓' : '↑'}</span>{right && children}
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
  // Two numbers that look alike as whole ones get their decimals.
  const text = exclusion && score.toFixed(0) === exclusion.pct_full_denominator.toFixed(0) ? (value: number) => value.toFixed(2) : whole
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="hidden h-[10px] min-w-0 flex-1 overflow-hidden rounded-[2px] bg-dash-border-subtle sm:block"><span className="block h-full" style={{ width: `${row.score}%`, backgroundColor: colour }} /></span>
      <span className="min-w-[34px] text-right font-semibold tabular-nums text-dash-heading sm:whitespace-nowrap">
        <span title={`${Number(score.toFixed(2))} points`}>{text(score)}</span>
        {exclusion && (
          <span
            className="font-normal text-dash-text-muted"
            title={`${exclusion.items} ${exclusion.items === 1 ? 'line' : 'lines'} of the checklist, worth ${exclusion.excluded_max} ${exclusion.excluded_max === 1 ? 'point' : 'points'}, could not be marked. ${score.toFixed(2)} is out of the ${exclusion.read_max} points that were marked, ${exclusion.pct_full_denominator.toFixed(2)} is out of the whole checklist.`}
          > / {text(exclusion.pct_full_denominator)}</span>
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
          className={`inline-flex h-6 min-w-6 items-center justify-center rounded px-1 text-xs font-medium tabular-nums ${score === 1 ? 'bg-dash-good/5 text-dash-good' : score === 0 ? 'bg-dash-bad/5 text-dash-bad' : 'bg-dash-surface text-dash-text'}`}
        >
          {formatTrialScore(score)}
        </span>
      ))}
    </span>
  )
}
