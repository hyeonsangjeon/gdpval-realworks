import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { pageAddress, useDebug } from '../PageFrame'
import { Chip } from '../results/ResultCard'
import { inWords, listed, plural } from '../results/readResults'
import RunLinks from '../common/RunLinks'
import { inTime } from '../run/readRun'
import { modelColour } from '../../lib/modelColour'
import { answerKeyOf } from './answerKey'
import { START, dates, days, failedAtFirst, firstDown, modelsOf, mostUnread, share, unread, type Choice, type Run, type Sort } from './readRuns'

const FIELD = 'dash-field'
const COLUMNS: { by: Sort; name: string; width: string; right?: boolean }[] = [
  { by: 'model', name: 'Run', width: '' },
  { by: 'date', name: 'Date', width: 'lg:w-[112px]' },
  { by: 'tasks', name: 'Tasks', width: 'lg:w-[66px]', right: true },
  { by: 'finished', name: 'Finished', width: 'lg:w-[128px]' },
  { by: 'score', name: 'Judged score', width: 'lg:w-[168px]' },
  { by: 'own', name: 'Own score', width: 'lg:w-[98px]', right: true },
  { by: 'time', name: 'Time', width: 'lg:w-[104px]', right: true },
]
/** The orders that a phone offers in a list, because it has no column names to click. */
const ORDERS: { sort: Sort; down: boolean; name: string }[] = [
  { sort: 'date', down: true, name: 'Newest first' },
  { sort: 'date', down: false, name: 'Oldest first' },
  { sort: 'model', down: false, name: 'By model' },
  { sort: 'finished', down: true, name: 'Finished: most first' },
  { sort: 'finished', down: false, name: 'Finished: fewest first' },
  { sort: 'score', down: true, name: 'Judged: high first' },
  { sort: 'score', down: false, name: 'Judged: low first' },
  { sort: 'own', down: true, name: 'Own score: high first' },
  { sort: 'time', down: true, name: 'Longest first' },
  { sort: 'time', down: false, name: 'Shortest first' },
]

/** `runs` are all that the list can show, `shown` those that the reader asked for, and `trials` have a page of their own and stand only on that. */
interface Props { runs: readonly Run[]; shown: readonly Run[]; trials: readonly Run[]; all: number; choice: Choice; set: (change: Partial<Choice>) => void }

/** The runs in one list, those over all tasks apart from the smaller ones. */
export default function RunList({ runs, shown, trials, all, choice, set }: Props) {
  const full = shown.filter(({ tasks }) => tasks === all)
  const small = shown.filter(({ tasks }) => tasks !== all)
  const clear = () => set({ model: '', judged: false, full: false, words: '' })
  const order = `${choice.down ? '-' : ''}${choice.sort}`
  return (
    <section aria-labelledby="all-runs" className="rounded-md border border-dash-border bg-dash-card px-4 pb-4 pt-4 md:px-6 md:pt-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="max-w-[560px]">
          <h3 id="all-runs" className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading">Run by run</h3>
          <p className="mt-1 text-sm text-dash-text-secondary">Each row is one run, and its name leads to the page of the run<span className="hidden lg:inline">, or a column name to sort by it</span>.</p>
        </div>
        <div role="group" aria-label="Which runs to show" className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
          <input type="search" aria-label="Search the runs" placeholder="Search, such as sound" value={choice.words} onChange={(event) => set({ words: event.target.value })} className={`${FIELD} w-full placeholder:text-dash-text-muted sm:w-52`} />
          <select aria-label="Model" value={choice.model} onChange={(event) => set({ model: event.target.value })} className={`${FIELD} w-[calc(50%-4px)] min-w-0 sm:w-auto`}>
            <option value="">All models</option>
            {modelsOf(runs).map((model) => <option key={model} value={model}>{model} ({runs.filter((run) => run.model === model).length})</option>)}
          </select>
          <select aria-label="Order" value={order} onChange={(event) => { const to = ORDERS.find(({ sort, down }) => `${down ? '-' : ''}${sort}` === event.target.value); if (to) set({ sort: to.sort, down: to.down }) }} className={`${FIELD} w-[calc(50%-4px)] min-w-0 sm:w-auto lg:hidden`}>
            {ORDERS.map(({ sort, down, name }) => <option key={name} value={`${down ? '-' : ''}${sort}`}>{name}</option>)}
            {!ORDERS.some(({ sort, down }) => sort === choice.sort && down === choice.down) && <option value={order}>By {COLUMNS.find(({ by }) => by === choice.sort)?.name.toLowerCase()}</option>}
          </select>
          <Only on={choice.judged} change={(judged) => set({ judged })}>Judged runs only</Only>
          <Only on={choice.full} change={(on) => set({ full: on })}>All {all} tasks only</Only>
        </div>
      </div>
      <p role="status" className="mt-3 text-sm text-dash-text-secondary">
        {shown.length === runs.length ? plural(runs.length, 'run') : `${shown.length} of ${runs.length} runs shown`}{orderIn(choice)}.
        {(choice.sort === 'score' || choice.sort === 'own') && <strong className="font-semibold text-dash-heading"> This is not a ranking: {choice.sort === 'score' ? 'each average covers other tasks, and the runs differ in more than the model.' : 'here every model marked its own work.'}</strong>}
        {shown.length < runs.length && <> <button type="button" onClick={clear} className="text-dash-accent underline underline-offset-4">Show all runs</button></>}
      </p>
      <table role="table" aria-label="Run by run" className="mt-3 block w-full border-collapse text-left text-sm lg:table lg:table-fixed">
        <thead role="rowgroup" className="hidden lg:table-header-group">
          <tr role="row" className="text-[13px] text-dash-text-secondary">
            {COLUMNS.map((column) => <Head key={column.by} {...column} choice={choice} set={set} />)}
          </tr>
        </thead>
        {full.length > 0 && <Group name={`Runs over all ${all} tasks`} count={full.length} runs={full} />}
        {small.length > 0 && <Group name="Runs over fewer tasks" count={small.length} more={`From ${Math.min(...small.map(({ tasks }) => tasks))} to ${Math.max(...small.map(({ tasks }) => tasks))} tasks each. In a small test one task can move the average a long way.`} runs={small} />}
      </table>
      {!shown.length && <p className="py-8 text-center text-dash-text-secondary">No run fits. <button type="button" onClick={clear} className="text-dash-accent underline underline-offset-4">Show all runs</button></p>}
      <NotListed trials={trials} composed={runs.filter((run) => run.runs)} />
      <Reading runs={runs} />
    </section>
  )
}

/** The order in words, for the line above the list. */
function orderIn({ sort, down }: Choice) {
  if (sort === START.sort) return down ? ', newest first' : ', oldest first'
  const { name } = COLUMNS.find(({ by }) => by === sort) as { name: string }
  if (sort === 'model') return `, by model${down ? ' from Z to A' : ''}`
  return `, ${name.toLowerCase()}: ${down ? 'highest' : 'lowest'} first`
}

function Only({ on, change, children }: { on: boolean; change: (on: boolean) => void; children: ReactNode }) {
  return (
    <label className={`inline-flex h-10 w-[calc(50%-4px)] max-[389px]:w-full cursor-pointer items-center gap-2 whitespace-nowrap rounded-md border px-2.5 text-sm sm:w-auto ${on ? 'border-dash-accent text-dash-heading sm:font-semibold' : 'border-dash-border-active text-dash-text'}`}>
      <input type="checkbox" checked={on} onChange={(event) => change(event.target.checked)} className="h-4 w-4 accent-[hsl(var(--dash-accent))]" />{children}
    </label>
  )
}

/** The name of a column, which sorts by it, and with a second click the other way round. */
function Head({ by, name, width, right = false, choice, set }: { by: Sort; name: string; width: string; right?: boolean; choice: Choice; set: Props['set'] }) {
  const on = choice.sort === by
  const down = on ? choice.down : firstDown(by)
  return (
    <th role="columnheader" scope="col" aria-sort={on ? (choice.down ? 'descending' : 'ascending') : 'none'} className={`border-b border-dash-border-active ${right ? 'text-right' : ''} ${by === 'time' ? '' : by === 'model' ? 'pr-6' : right || by === 'finished' ? 'pr-5' : 'pr-4'} ${width}`}>
      <button type="button" onClick={() => set({ sort: by, down: on ? !choice.down : firstDown(by) })} className={`inline-flex min-h-9 items-center gap-1 whitespace-nowrap font-semibold hover:text-dash-heading ${right ? 'flex-row-reverse' : ''} ${on ? 'text-dash-heading' : ''}`}>
        {name}<span aria-hidden="true" className={`w-3 text-dash-accent ${on ? '' : 'opacity-0'}`}>{down ? '↓' : '↑'}</span>
      </button>
    </th>
  )
}

function Group({ name, count, more, runs }: { name: string; count: number; more?: string; runs: readonly Run[] }) {
  return (
    <tbody role="rowgroup" data-testid={more ? 'small-runs' : 'full-runs'} className="block lg:table-row-group">
      <tr role="row" className="block lg:table-row">
        <th role="columnheader" scope="colgroup" colSpan={COLUMNS.length} className="block border-b border-dash-border pb-2 pt-5 text-left font-normal lg:table-cell">
          <span className="font-serif text-[17px] font-semibold text-dash-heading">{name}</span><span className="ml-2 text-[13px] text-dash-text-muted">{plural(count, 'run')}</span>
          {more && <span className="mt-0.5 block text-[13px] text-dash-text-secondary">{more}</span>}
        </th>
      </tr>
      {runs.map((run) => <Row key={run.run} run={run} />)}
    </tbody>
  )
}

/** Where a row leads: the run's own page, or the page of its grading where it has none. */
const pageOf = ({ page, run, grade }: Run, debug: boolean) => (page || !grade ? pageAddress('experiments', run, debug) : pageAddress('grades', grade, debug))

function Row({ run }: { run: Run }) {
  const debug = useDebug()
  const { pathname, search } = useLocation()
  const colour = modelColour(run.model)
  const cell = 'lg:table-cell lg:py-3 lg:align-top'
  const zeros = unread(run)
  const marked = answerKeyOf(run).tasks.length
  const of = run.counted === run.tasks ? `all ${run.tasks}` : `${run.counted} of ${run.tasks}`
  return (
    <tr role="row" data-run={run.run} className="relative flex flex-wrap gap-x-4 gap-y-0.5 text-[13px]/[20px] lg:text-sm border-b border-dash-border-subtle py-3 pl-[22px] last:border-0 hover:bg-dash-card-hover lg:table-row lg:py-0">
      <th role="rowheader" scope="row" className={`${cell} -ml-[22px] w-[calc(100%+22px)] pb-0.5 text-sm font-normal lg:w-auto lg:pr-6`}>
        <span className="flex gap-2.5">
          <span className="pt-1"><Chip colour={colour} /></span>
          <span className="min-w-0">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <Link to={pageOf(run, debug)} state={{ list: `${pathname}${search}` }} className="group/run after:absolute after:inset-0"><span className="font-semibold text-dash-heading underline decoration-dash-border-active underline-offset-4 group-hover/run:decoration-dash-accent">{run.model}</span> <span className="ml-1 text-[13px] text-dash-text-muted">{run.run}</span></Link>
              <span className="text-[13px] text-dash-text-muted lg:hidden">{days(run)}{run.dayOfJudging && ', the day of the judging'}</span>
              {run.hidden && <span className="text-[13px] text-dash-warn">not in the public list</span>}
            </span>
            <span className="mt-0.5 block text-pretty text-dash-text-secondary"><RunLinks above>{run.different}</RunLinks>{run.again && <span data-testid="tried-again"> <RunLinks above>{`${run.again[0]} tried ${run.again[1]} of the ${failedAtFirst(run)} failed tasks again: ${run.again[2]} finished.`}</RunLinks></span>}</span>
          </span>
        </span>
      </th>
      <td role="cell" className={`${cell} hidden text-dash-text lg:pr-4`}>{dates(run)}<span className="block text-[13px] text-dash-text-muted">{run.date.slice(0, 4)}{run.dayOfJudging && ', day of the judging'}</span></td>
      <td role="cell" className={`${cell} hidden text-right tabular-nums text-dash-text lg:pr-5`}>{run.tasks}</td>
      <td role="cell" className={`${cell} tabular-nums text-dash-text lg:pr-5`}>
        <Name>Finished</Name><span className="font-semibold text-dash-heading">{run.finished}</span> of {run.tasks}
        <Bar part={share(run)} />
      </td>
      <td role="cell" className={`${cell} ${run.score === null ? 'hidden' : ''} tabular-nums text-dash-text lg:pr-4`}>
        {run.score === null ? (run.grade ? <span className="text-dash-text-muted">judged, no score</span> : <None>not judged</None>) : (
          <>
            <Name>Judged</Name><span className="font-semibold text-dash-heading">{run.score.toFixed(1)}</span> over {of}
            <Bar part={run.score / 100} colour={colour} />
            {zeros > 0 && <Aside>{zeros} of them counted as 0</Aside>}
            {run.judge === run.model && <Aside>judged by itself</Aside>}
            {marked > 0 && <Aside>{plural(marked, 'answer')} with content of the answer key</Aside>}
          </>
        )}
      </td>
      <td role="cell" className={`${cell} ${run.own === null ? 'hidden' : ''} tabular-nums text-dash-text lg:pr-5 lg:text-right`}>
        {run.own === null ? <None>none</None> : <><Name>Own score</Name>{run.own.toFixed(1)}<span className="text-dash-text-muted"> of 10</span></>}
      </td>
      <td role="cell" className={`${cell} ${run.seconds === null ? 'hidden' : ''} whitespace-nowrap tabular-nums text-dash-text lg:text-right`}>
        {run.seconds === null ? <None>not recorded</None> : <><Name>Took</Name>{inTime(run.seconds * 1000)}</>}
        {run.runs && <span data-testid="time-of-parts" className="text-[13px] text-dash-text-muted lg:block"><span className="lg:hidden">, </span>{run.runs} runs added up</span>}
      </td>
    </tr>
  )
}

/** The name of a value on a narrow screen, where no column names it. */
const Name = ({ children }: { children: ReactNode }) => <span className="text-dash-text-muted lg:hidden">{children} </span>
/** What to know about a judged score, small under its bar. */
const Aside = ({ children }: { children: ReactNode }) => <span className="mr-3 inline-block text-[13px] text-dash-text-muted lg:mr-0 lg:mt-1 lg:block">{children}</span>
const None = ({ children }: { children: ReactNode }) => <span className="text-dash-text-muted"><span aria-hidden="true">–</span><span className="sr-only">{children}</span></span>
const Bar = ({ part, colour }: { part: number; colour?: string }) => <span aria-hidden="true" data-bar className="mx-2 inline-block h-[6px] w-[72px] overflow-hidden rounded-[2px] bg-dash-border-subtle align-middle lg:mx-0 lg:mt-1.5 lg:block lg:w-full"><span className="block h-full bg-dash-text-muted" style={{ width: `${part * 100}%`, backgroundColor: colour }} /></span>

/** What a reader could look for in the list and not find. */
function NotListed({ trials, composed }: { trials: readonly Run[]; composed: readonly Run[] }) {
  const names = (runs: readonly Run[]) => listed(runs.map(({ run }) => run).sort())
  return (
    <p data-testid="not-listed" className="mt-4 text-sm text-dash-text-secondary">
      <RunLinks>{`Not listed: ${trials.length ? `${trials.length === 1 ? 'the trial' : `${inWords(trials.length).toLowerCase()} trials,`} ${names(trials)}, and ` : ''}runs without published results.${composed.length ? ` The parts of ${names(composed)} stand in ${composed.length === 1 ? 'its row' : 'their rows'}.` : ''}`}</RunLinks>
    </p>
  )
}

/** What each number means, once, under the list. */
function Reading({ runs }: { runs: readonly Run[] }) {
  const judges = [...new Set(runs.flatMap(({ judge }) => (judge ? [judge] : [])))]
  const most = mostUnread(runs)
  const marked = runs.some((run) => answerKeyOf(run).tasks.length > 0)
  return (
    <dl className="mt-5 grid gap-x-8 gap-y-3 border-t border-dash-border pt-4 text-sm text-dash-text-secondary sm:grid-cols-2 lg:grid-cols-4">
      <Meaning name="Finished">The run ended the task without an error and left an answer. That says nothing about how good the answer is. exp025 and exp026 also wanted it to pass the model's own check. Here they are counted like all others.</Meaning>
      <Meaning name="Judged score">The average that an AI judge{judges.length === 1 ? `, ${judges[0]},` : ''} gave, from 0 to 100. The number behind it says over how many tasks. A task without a score is left out, and a few count as 0 although the judge did not read them{most && `, most of them in ${most.run}`}.{judges.length === 1 && runs.some((run) => run.judge === run.model) ? ' The judge also marked its own runs.' : ''}</Meaning>
      <Meaning name="Own score">What the model gave its own answers, from 0 to 10. It is no judged score, and a high one does not mean good work.{runs.every(({ date, own }) => own === null || date < '2026-09-01') && ' The runs since September have none.'}</Meaning>
      <Meaning name="Time">How long the run took. Where a run was put together from several, their times are added up.</Meaning>
      {marked && <Meaning name="Answer key" wide>The checklists and the quotes from the expert answers. By our own mistake some models could open it while they worked. Do not compare the scores of answers that hold content of it. The averages in the list still count them, and the page of the grading says what the average is without them.</Meaning>}
    </dl>
  )
}
const Meaning = ({ name, wide = false, children }: { name: string; wide?: boolean; children: ReactNode }) => <div className={wide ? 'sm:col-span-2 lg:col-span-4' : ''}><dt className="font-semibold text-dash-heading">{name}</dt><dd className="mt-0.5">{children}</dd></div>
