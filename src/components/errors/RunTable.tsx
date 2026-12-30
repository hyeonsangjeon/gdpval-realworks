import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { pageAddress, tabAddress, useDebug } from '../PageFrame'
import { day, mostFrequent, type Reason, type Run } from './readErrors'

/** So many rows at first. All of them are one click away. */
const FIRST = 5
const COLUMNS = ['Run', 'Date', 'Tasks', 'Finished', 'Not finished', 'Tried again', 'Most frequent reason', 'More']
/** On a tablet a run has no room for its date and for what the other numbers already say. */
const roomFor = (name: string) => (name === 'Date' || name === 'Finished' ? 'hidden lg:table-cell' : 'hidden md:table-cell')
const RIGHT = 'whitespace-nowrap py-2.5 lg:py-2 pr-4 text-right tabular-nums text-dash-text'

/** A reader who opened all rows finds them open on the way back from a run. */
let opened = false

/** Every run in one line, with the way to its own page, where its long texts stand. */
export default function RunTable({ runs, reasons, absent }: { runs: readonly Run[]; reasons: readonly Reason[]; absent: string | null }) {
  const debug = useDebug()
  const [open, setOpen] = useState(opened)
  const body = useRef<HTMLTableSectionElement>(null)
  // The button goes away with the click. A reader with a keyboard goes on at the first of the new rows.
  const openAll = () => {
    opened = true
    flushSync(() => setOpen(true))
    const links = body.current?.rows[FIRST]?.querySelectorAll('a') ?? []
    Array.from(links).find((link) => link.offsetParent !== null)?.focus()
  }
  return (
    <section aria-labelledby="all-runs" className="rounded-md border border-dash-border bg-dash-card px-4 pb-4 pt-4 md:px-6 md:pt-5">
      <h3 id="all-runs" className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading">Run by run</h3>
      <p className="mt-1 text-sm text-dash-text-secondary">Newest first. For most of the runs an AI wrote down what went wrong and what to try next. Its text stands on the page of the run.{runs.some(({ again }) => !again) && <span className="hidden md:inline"> A dash: there is no count of tries for this run.</span>}</p>
      <table className="mt-3 w-full border-collapse text-left text-sm">
        <thead className="hidden md:table-header-group">
          <tr className="text-[13px] text-dash-text-secondary">
            {COLUMNS.map((name, index) => <th key={name} scope="col" className={`${roomFor(name)} whitespace-nowrap border-b border-dash-border-active py-2 font-semibold ${index < 7 ? 'pr-4' : ''} ${index > 1 && index < 6 ? 'text-right' : ''}`}>{name}</th>)}
          </tr>
        </thead>
        <tbody ref={body}>
          {(open ? runs : runs.slice(0, FIRST)).map((run) => {
            const lost = run.failed.length
            const why = mostFrequent(run.failed, reasons) ?? '–'
            const again = run.again ? `${run.again.tasks}` : '–'
            return (
              <tr key={run.run} data-row={run.run} className="border-b border-dash-border-subtle last:border-0 hover:bg-dash-card-hover">
                <th scope="row" className="py-2.5 font-normal md:whitespace-nowrap md:pr-4 lg:py-2">
                  <span className="font-semibold text-dash-heading">{run.model}</span> <span className="text-dash-text-secondary">{run.run}</span>
                  <span className="block text-[13px] text-dash-text-muted md:hidden">{day(run.date)}</span>
                  <span className="mt-1 block text-[13px]/[1.45] text-dash-text md:hidden">
                    {lost} of {run.tasks} tasks not finished{run.again ? `, ${again} tried again` : ''}.{lost > 0 && <> Most frequent: {why}.</>}
                    <ToRun run={run} debug={debug} />
                  </span>
                </th>
                <td className={`${roomFor('Date')} whitespace-nowrap py-2 pr-4 text-dash-text-secondary`}>{day(run.date)}</td>
                <td className={`${roomFor('Tasks')} ${RIGHT}`}>{run.tasks}</td>
                <td className={`${roomFor('Finished')} ${RIGHT}`}>{run.tasks - lost}</td>
                <td className={`${roomFor('Not finished')} ${RIGHT} font-semibold`}>{lost}</td>
                <td className={`${roomFor('Tried again')} ${RIGHT}`}>{again}</td>
                <td className="hidden py-2.5 pr-4 text-dash-text md:table-cell lg:py-2">{why}</td>
                <td className="hidden py-2.5 md:table-cell md:whitespace-nowrap lg:py-2"><ToRun run={run} debug={debug} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!open && runs.length > FIRST && <button type="button" onClick={openAll} className="mt-3 w-full rounded-md border border-dash-border-active py-2.5 text-sm font-semibold text-dash-accent hover:bg-dash-card-hover">Show all {runs.length} runs</button>}
      {absent && <p data-testid="no-report" className="mt-3 text-sm text-dash-text-secondary">{absent} <Link to={tabAddress('runs', debug, { judged: '1' })} className="text-dash-accent underline underline-offset-4">See the judged runs</Link></p>}
    </section>
  )
}

/** The way to the page of a run, and there to its AI text where it has one. On a tablet the last words are only for a screen reader. */
const ToRun = ({ run, debug }: { run: Run; debug: boolean }) => (
  <Link to={{ ...pageAddress('experiments', run.run, debug), hash: run.analysis ? '#ai-text' : '' }} className="block w-fit py-1 text-dash-accent underline underline-offset-4 md:py-0">
    {run.analysis ? 'Read the AI analysis' : 'Open the page'}<span className="md:sr-only lg:not-sr-only lg:whitespace-nowrap"> of this run</span><span className="sr-only">: {run.run}</span>
  </Link>
)
