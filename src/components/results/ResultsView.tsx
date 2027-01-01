import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import KeepTogether from '../charts/KeepTogether'
import { tabAddress, useDebug } from '../PageFrame'
import { useResults } from '../../hooks/useResults'
import { howItWorked } from '../../lib/modeWords'
import { answerKeyNote } from '../../lib/scoreBasis.js'
import GapBars from './GapBars'
import NoScore from './NoScore'
import ScoreDots from './ScoreDots'
import SectorMap from './SectorMap'
import TaskSquares from './TaskSquares'
import TwoModels from './TwoModels'
import { inWords, listed, monthOf, plural, type Results, type Run } from './readResults'

const JOBS = 44

const COLUMNS = ['Finished in', 'Worked with', 'Told to think', 'Tried again', 'Answer key']

/** The first screen: how every model that worked on all 220 tasks was judged. */
export default function ResultsView() {
  const { results, error } = useResults()
  return (
    <div className="space-y-5">
      <header className="max-w-[880px]">
        <h2 className="font-serif text-[28px]/[1.15] font-semibold tracking-[-0.3px] text-dash-heading text-balance md:text-[40px]/[1.12]">How well do AI models do real office work?</h2>
        <Lead results={results} />
      </header>
      {error && <p role="alert" className="rounded-md border border-dash-border bg-dash-card p-5 text-dash-text">The results could not be loaded ({error}). Reload the page to try again.</p>}
      {!results && !error && <p role="status" className="h-[460px] rounded-md border border-dash-border bg-dash-card p-5 text-dash-text-secondary">Loading the results</p>}
      {results && (
        <>
          <ScoreDots results={results} />
          <Differences results={results} />
          <div className="grid gap-5 lg:grid-cols-2">
            <SectorMap results={results} />
            <NoScore results={results} />
          </div>
          <TaskSquares results={results} />
          <div className="grid gap-5 lg:grid-cols-2">
            <TwoModels results={results} />
            <GapBars results={results} />
          </div>
        </>
      )}
    </div>
  )
}

function Lead({ results }: { results: Results | null }) {
  const debug = useDebug()
  if (!results) return <p className="mt-3 text-base text-dash-text-secondary">The full runs on the 220 tasks of the GDPval benchmark that an AI judge has scored.</p>
  const { runs, tasks, waiting } = results
  const judge = runs[0].judge
  const own = runs.filter((run) => run.model === run.judge)
  return (
    <p className="mt-3 text-base text-dash-text-secondary">
      {inWords(runs.length)} AI models worked on all {tasks.length} tasks of GDPval, and an AI judge scored their files. The tasks come from {JOBS} jobs, and OpenAI published them. The judge worked with a checklist, where 100 is full marks. {own.length > 0 ? `The judge, ${judge}, is one of the ${inWords(runs.length).toLowerCase()} and marked its own work too.` : `The judge is ${judge}.`} The models are listed by the date of their run, oldest first. <strong className="font-semibold text-dash-heading">This is not a ranking.</strong>
      {waiting.length > 0 && <span data-testid="waiting"> <KeepTogether>{listed(waiting)}</KeepTogether> {waiting.length === 1 ? 'has' : 'have'} no judged run over all tasks yet. {waiting.length === 1 ? 'Its' : 'Their'} smaller runs are in <Link to={tabAddress('runs', debug, waiting.length === 1 ? { model: waiting[0] } : {})} className="text-dash-accent underline underline-offset-4">the list of runs</Link>.</span>}
    </p>
  )
}

/** Missing scores that say nothing about the model: the service or our own grader lost them. */
const lost = (run: Run) => run.reasons.filter(({ id }) => ['service', 'grader', 'type'].includes(id)).reduce((sum, { tasks }) => sum + tasks, 0)

/** What else is not the same between the runs, for a reader who is about to compare two averages. */
function Differences({ results: { runs, shared, tasks } }: { results: Results }) {
  const partly = runs.flatMap(({ model, grade }) => { const closed = answerKeyNote(grade.split('__')[0])?.closed; return closed ? [`For ${model} that was so on ${tasks.length - closed} of the tasks. On the other ${closed} it was closed.`] : [] })
  return (
    <details className="group rounded-md border border-dash-border bg-dash-card px-4 py-3 text-sm md:px-6">
      <summary className="cursor-pointer rounded-sm text-dash-text"><span className="font-semibold text-dash-heading">Before you compare two averages:</span> each published average covers a different set of tasks. With missing scores as 0, a fault of the service or of our own grader counts as 0 too. The runs also differ in more than the model. <span className="text-dash-accent underline underline-offset-4">What differs</span></summary>
      <div className="mt-3 overflow-x-auto">
        <table className="block w-full border-collapse text-left align-top sm:table sm:min-w-[820px]">
          <thead className="hidden sm:table-header-group"><tr className="text-[13px] text-dash-text-secondary">{['Model', ...COLUMNS].map((name) => <th key={name} scope="col" className="whitespace-nowrap border-b border-dash-border py-1.5 pr-4 font-semibold">{name}</th>)}</tr></thead>
          <tbody className="block align-top text-dash-text sm:table-row-group">
            {runs.map((run) => {
              const note = answerKeyNote(run.grade.split('__')[0])
              const cells: ReactNode[] = [
                monthOf(run.date),
                howItWorked(run.mode),
                run.thinking === null ? 'The default, we set nothing' : run.thinking === 'max' ? 'As much as it can (max)' : run.thinking,
                run.again ? `${plural(run.again, 'task')}, ${run.why}` : 'None',
                !note ? 'Not searched. Its programs could have opened the checklists too' : <>{run.marked.length ? `${plural(run.marked.length, 'answer')} ${run.marked.length === 1 ? 'holds' : 'hold'} some of it` : 'Found in none of the answers searched'}. <a className="text-dash-accent underline underline-offset-4" href={note.link.href} target="_blank" rel="noopener noreferrer">{note.link.label}</a></>,
              ]
              return (
                <tr key={run.run} className="block border-b border-dash-border-subtle py-2.5 last:border-0 sm:table-row sm:py-0">
                  <th scope="row" className="block whitespace-nowrap font-semibold text-dash-heading sm:table-cell sm:py-2 sm:pr-4">{run.model}</th>
                  {cells.map((cell, index) => <td key={COLUMNS[index]} className="block sm:table-cell sm:py-2 sm:pr-4"><span className="text-dash-text-muted sm:hidden">{COLUMNS[index]}: </span>{cell}</td>)}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 max-w-[880px] text-dash-text-secondary">The answer key is the checklists and quotes from the expert answers. By our own mistake it lay where {listed(runs.filter((run) => answerKeyNote(run.grade.split('__')[0])).map((run) => run.model))} could read it. {partly.map((said) => `${said} `)}Our grader also changed between the runs. Of the missing scores, the service or our own grader lost {listed(runs.map((run) => `${lost(run)} of ${run.zero + run.none} (${run.model})`))}. On the {shared.tasks} tasks that the judge read for every model, the averages are {listed(runs.map((run, index) => `${shared.averages[index].toFixed(1)} (${run.model})`))}.</p>
    </details>
  )
}
