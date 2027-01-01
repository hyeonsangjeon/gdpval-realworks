import { Fragment, forwardRef, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnswerKeyMark } from '../AnswerKeyNote'
import { whole } from '../grade/readGrade'
import { Ended } from './WhatBecame'
import { NO_REASON, REFUSED, arrange, inSentence, inTime, viewsOf, type Choice, type RunRow, type Sort } from './readRun'
import { shortPartId } from '../../lib/composedReport'
import { COST_ESTIMATE_NOTE, COST_FIELD_LABELS, costCellClass, type CostCell } from '../../lib/cost'
import type { CostField } from '../../types/cost'
import type { TaskResult } from '../../types/report'

export interface TaskRow extends RunRow { task: TaskResult; solving: number | null; grading: number | null; cells: Record<CostField, CostCell> }

/** So many rows at first. All of them are one click away. */
const FIRST = 25
const FIELD = 'dash-field'
const UNSEEN_ZERO = 'Counted as 0. No judge saw this task.'
const COSTS = [{ by: 'solving', field: 'problem_solving_cost' }, { by: 'grading', field: 'grading_cost' }] as const
export const START: Choice = { sort: 'job', down: false, sector: '', view: 'all', words: '' }
/** The orders that a phone offers in a list, because most columns and their names have no room there. */
const ORDERS: { sort: Sort; down: boolean; name: string }[] = [
  { sort: 'job', down: false, name: 'By job, A to Z' },
  { sort: 'sector', down: false, name: 'By kind of work' },
  { sort: 'score', down: false, name: 'Judged: low first' },
  { sort: 'score', down: true, name: 'Judged: high first' },
  { sort: 'own', down: false, name: 'Own score: low first' },
  { sort: 'own', down: true, name: 'Own score: high first' },
  { sort: 'ms', down: true, name: 'Longest first' },
  { sort: 'ms', down: false, name: 'Shortest first' },
  { sort: 'files', down: true, name: 'Most files first' },
]

interface Props { rows: readonly TaskRow[]; judged: boolean; colour: string; experimentId: string; choice: Choice; onChoice: (choice: Choice) => void; onOpen: (row: TaskRow) => void }

/** Every task of the run in one table: to sort, to narrow down, to search, and to open. */
export default forwardRef<HTMLElement, Props>(function RunTasks({ rows, judged, colour, experimentId, choice, onChoice, onOpen }, ref) {
  const [open, setOpen] = useState(false)
  // The first row that the button brought takes the focus, so that a keyboard and a screen reader go on there.
  const next = useRef<HTMLTableRowElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => { if (open) next.current?.focus({ preventScroll: true }) }, [open])
  const set = (change: Partial<Choice>) => onChoice({ ...choice, ...change })
  const shown = useMemo(() => arrange(rows, choice), [rows, choice])
  const views = useMemo(() => viewsOf(rows), [rows])
  const sectors = useMemo(() => [...new Set(rows.map(({ sector }) => sector))].sort(), [rows])
  const own = rows.some((row) => row.own !== null)
  // A column of "not recorded" tells nobody anything. The window of a task says it, and the costs further down.
  const costs = COSTS.filter(({ field }) => rows.some(({ cells }) => cells[field].isAmount))
  const head = { choice, set }
  const order = `${choice.down ? '-' : ''}${choice.sort}`
  const orders = ORDERS.filter(({ sort }) => (sort === 'score' ? judged : sort === 'own' ? own : sort === 'sector' ? sectors.length > 1 : sort !== 'ms' || rows.some(({ ms }) => ms !== null)))
  return (
    <section ref={ref} aria-labelledby="all-tasks" className="scroll-mt-20 rounded-md border border-dash-border bg-dash-card px-4 pb-4 pt-4 md:px-6 md:pt-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="all-tasks" ref={heading} tabIndex={-1} className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading">{rows.length === 1 ? 'The task' : `All ${rows.length} tasks`}</h2>
          <p role="status" className="mt-1 text-sm text-dash-text-secondary">{shown.length === rows.length ? 'Open a task to see its files, its text and why it ended as it did.' : `${shown.length} of ${rows.length} tasks shown.`}</p>
        </div>
        {rows.length > 12 && (
          // On a phone the two choices stand below each other where "All kinds of work" would not fit into half a row.
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <input type="search" aria-label="Search by job or task id" placeholder="Job or task id" value={choice.words} onChange={(event) => set({ words: event.target.value })} className={`${FIELD} w-full placeholder:text-dash-text-muted sm:w-44`} />
            {sectors.length > 1 && (
              <select aria-label="Kind of work" value={choice.sector} onChange={(event) => set({ sector: event.target.value })} className={`${FIELD} min-w-0 flex-[1_1_10.2em] sm:flex-none`}>
                <option value="">All kinds of work</option>
                {sectors.map((name) => <option key={name}>{name}</option>)}
              </select>
            )}
            <select aria-label="Which tasks" value={choice.view} onChange={(event) => set({ view: event.target.value })} className={`${FIELD} min-w-0 flex-[1_1_10.2em] sm:w-48 sm:flex-none`}>
              {views.map(({ group, views: some }) => {
                const options = some.map(({ id, name, tasks }) => <option key={id} value={id}>{name} ({tasks})</option>)
                return group ? <optgroup key={group} label={group}>{options}</optgroup> : options
              })}
            </select>
            <select aria-label="Order" value={order} onChange={(event) => { const to = ORDERS.find(({ sort, down }) => `${down ? '-' : ''}${sort}` === event.target.value); if (to) set({ sort: to.sort, down: to.down }) }} className={`${FIELD} w-full min-w-0 sm:w-auto md:hidden`}>
              {orders.map(({ sort, down, name }) => <option key={name} value={`${down ? '-' : ''}${sort}`}>{name}</option>)}
              {!orders.some(({ sort, down }) => sort === choice.sort && down === choice.down) && <option value={order}>By another column</option>}
            </select>
          </div>
        )}
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="text-[13px] text-dash-text-secondary">
              <Head {...head} by="job">Job</Head>
              <Head {...head} by="sector" className="hidden md:table-cell">Kind of work</Head>
              {judged ? <Head {...head} by="score" className="w-[60px] text-right sm:w-[30%] sm:text-left md:w-[24%]"><span className="sm:hidden">Score</span><span className="hidden sm:inline">Judged score</span></Head> : <Head {...head} by="outcome" className="hidden sm:table-cell">Finished</Head>}
              {own && <Head {...head} by="own" right className={judged ? 'hidden sm:table-cell' : ''}>Own score</Head>}
              <Head {...head} by="files" right className="hidden md:table-cell">Files</Head>
              <Head {...head} by="ms" right className="hidden md:table-cell">Time</Head>
              {costs.map(({ by, field }) => <Head key={field} {...head} by={by} right title={COST_ESTIMATE_NOTE} className="hidden md:table-cell">{COST_FIELD_LABELS[field]}</Head>)}
              <Head {...head} by="id" className="hidden lg:table-cell">Task</Head>
            </tr>
          </thead>
          <tbody>
            {/* A click anywhere on a row, its button included, leaves the focus on the button, and the window of the task gives it back there. */}
            {(open ? shown : shown.slice(0, FIRST)).map((row, index) => (
              <tr key={row.id} {...(index === FIRST ? { ref: next, tabIndex: -1 } : {})} data-task={row.id} data-task-part={row.part ?? undefined} onClick={(event) => { event.currentTarget.querySelector('button')?.focus({ preventScroll: true }); onOpen(row) }} className="cursor-pointer border-b border-dash-border-subtle last:border-0 hover:bg-dash-card-hover">
                <th scope="row" className="py-2.5 pr-4 align-top font-normal">
                  <span className="flex gap-2.5">
                    <svg role="img" aria-label={row.outcome === 'lost' ? 'Not finished' : row.outcome === 'again' ? 'Finished after another try' : 'Finished'} width="12" height="12" className="mt-1 shrink-0"><Ended outcome={row.outcome} x={0} y={0} size={12} colour={colour} /></svg>
                    <span className="min-w-0">
                      <button type="button" className="text-left font-semibold text-dash-heading underline decoration-transparent underline-offset-4 hover:decoration-dash-accent">{row.job}</button>
                      <AnswerKeyMark experimentId={experimentId} taskId={row.id} />
                      {row.why && <span className="mt-0.5 block text-[13px]/[1.4] text-dash-text sm:hidden">{row.why}</span>}
                      {row.unchecked && <span data-refused className={`mt-0.5 block text-[13px]/[1.4] text-dash-text ${judged ? '' : 'sm:hidden'}`}>{REFUSED}</span>}
                      <span className="mt-0.5 block text-[13px]/[1.4] text-dash-text-muted md:hidden">{[row.sector, row.files === 1 ? '1 file' : `${row.files} files`, row.ms !== null && inTime(row.ms), judged && row.own !== null && `own score ${row.own} of 10`].filter(Boolean).map((part) => <Fragment key={part as string}><span className="whitespace-nowrap">{part},</span> </Fragment>)}<span className="whitespace-nowrap font-mono text-xs">{row.id}</span></span>
                      <span className="mt-0.5 hidden text-xs text-dash-text-muted md:block lg:hidden"><span className="font-mono">{row.id}</span>{row.part && `, ${shortPartId(row.part)}`}</span>
                    </span>
                  </span>
                </th>
                <td className="hidden whitespace-nowrap py-2.5 pr-4 align-top text-dash-text md:table-cell">{row.sector}</td>
                {judged ? (
                  <td data-task-grade={row.task.task_id} title={row.state === 'zero' ? UNSEEN_ZERO : undefined} className="py-2.5 align-top sm:pr-4"><Score row={row} colour={colour} /></td>
                ) : (
                  <td data-task-finished={row.outcome} className="hidden py-2.5 pr-4 align-top text-dash-text sm:table-cell">{row.outcome === 'lost' ? `No: ${inSentence(row.why ?? NO_REASON)}` : `${row.outcome === 'again' ? 'After another try' : 'Yes'}${row.unchecked ? `, but it ${REFUSED[0].toLowerCase()}${REFUSED.slice(1)}` : ''}`}</td>
                )}
                {own && <td className={`${judged ? 'hidden sm:table-cell' : ''} whitespace-nowrap py-2.5 text-right sm:pr-4 align-top tabular-nums text-dash-text`}>{row.own === null ? '–' : `${row.own} of 10`}</td>}
                <td className="hidden py-2.5 pr-4 text-right align-top tabular-nums text-dash-text md:table-cell">{row.files}</td>
                <td className="hidden whitespace-nowrap py-2.5 pr-4 text-right align-top tabular-nums text-dash-text md:table-cell">{row.ms === null ? '–' : inTime(row.ms)}</td>
                {costs.map(({ field }) => <td key={field} title={row.cells[field].title} data-cost-field={field} data-cost-state={row.cells[field].state} className={`hidden whitespace-nowrap py-2.5 pr-4 text-right align-top tabular-nums md:table-cell ${costCellClass(row.cells[field])}`}>{row.cells[field].text}</td>)}
                <td className="hidden whitespace-nowrap py-2.5 align-top font-mono text-xs/[1.67] text-dash-text-secondary lg:table-cell" title={row.task.task_id}>{row.id}{row.part && <span className="ml-2 font-sans text-dash-text-muted">{shortPartId(row.part)}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!open && shown.length > FIRST && <button type="button" onClick={() => setOpen(true)} className="mt-3 w-full rounded-md border border-dash-border-active py-2.5 text-sm font-semibold text-dash-accent hover:bg-dash-card-hover">Show all {shown.length} tasks</button>}
        {!shown.length && <p className="py-8 text-center text-dash-text-secondary">No task fits. <button type="button" onClick={() => { set({ sector: '', view: 'all', words: '' }); heading.current?.focus({ preventScroll: true }) }} className="text-dash-accent underline underline-offset-4">Show all tasks</button></p>}
      </div>
    </section>
  )
})

/** The name of a column, which sorts by it: the lowest value on top, and with a second click the highest. */
function Head({ by, choice, set, right = false, title, className = '', children }: { by: Sort; choice: Choice; set: (change: Partial<Choice>) => void; right?: boolean; title?: string; className?: string; children: ReactNode }) {
  const on = choice.sort === by
  return (
    <th scope="col" title={title} aria-sort={on ? (choice.down ? 'descending' : 'ascending') : 'none'} className={`border-b border-dash-border-active ${by === 'score' || by === 'own' ? 'sm:pr-4' : 'pr-4'} ${right ? 'text-right' : ''} ${className}`}>
      <button type="button" onClick={() => set({ sort: by, down: on ? !choice.down : false })} className={`inline-flex min-h-9 items-center gap-1 whitespace-nowrap font-semibold hover:text-dash-heading ${right ? 'flex-row-reverse' : by === 'score' ? 'flex-row-reverse sm:flex-row' : ''} ${on ? 'text-dash-heading' : ''}`}>
        {children}<span aria-hidden="true" className={`w-3 text-dash-accent ${on ? '' : 'opacity-0'}`}>{on && choice.down ? '↓' : '↑'}</span>
      </button>
    </th>
  )
}

/** The score as a bar and a number, or the reason why there is none. */
function Score({ row, colour }: { row: TaskRow; colour: string }) {
  const judged = row.state === 'judged'
  return (
    <span className="flex items-center justify-end gap-3">
      {judged
        ? <span aria-hidden="true" className="hidden h-[10px] min-w-0 flex-1 overflow-hidden rounded-[2px] bg-dash-border-subtle sm:block"><span className="block h-full" style={{ width: `${row.score}%`, backgroundColor: colour }} /></span>
        : <span className="hidden min-w-0 flex-1 text-[13px]/[1.35] text-dash-text-secondary sm:block">{row.why ?? 'Not judged'}</span>}
      <span className="min-w-[34px] text-right font-semibold tabular-nums text-dash-heading">{judged ? whole(row.score as number) : row.state === 'zero' ? 0 : <span className="font-normal text-dash-text-muted"><span aria-hidden="true">–</span><span className="sr-only">no score</span></span>}</span>
    </span>
  )
}
