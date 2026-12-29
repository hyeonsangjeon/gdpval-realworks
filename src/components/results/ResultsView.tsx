import { useResults } from '../../hooks/useResults'
import { answerKeyNote } from '../../lib/scoreBasis.js'
import GapBars from './GapBars'
import NoScore from './NoScore'
import ScoreDots from './ScoreDots'
import SectorMap from './SectorMap'
import TaskSquares from './TaskSquares'
import TwoModels from './TwoModels'
import { inWords, listed, monthOf, plural, type Results } from './readResults'

const JOBS = 44
const TOOLS: Record<string, string> = {
  subprocess: 'Our own runner: the model writes a program, and we run it',
  codex_foundry: 'The Codex command-line tool: the model works with commands',
}

/** The first screen: how every model that did all 220 tasks was judged. */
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
            <TwoModels results={results} />
          </div>
          <TaskSquares results={results} />
          <div className="grid gap-5 lg:grid-cols-2">
            <GapBars results={results} />
            <NoScore results={results} />
          </div>
        </>
      )}
    </div>
  )
}

function Lead({ results }: { results: Results | null }) {
  if (!results) return <p className="mt-3 text-base text-dash-text-secondary">Every full run on the 220 tasks of the GDPval benchmark, judged by an AI.</p>
  const { runs, tasks } = results
  const judge = runs[0].judge
  const own = runs.filter((run) => run.model === run.judge)
  return (
    <p className="mt-3 text-base text-dash-text-secondary">
      {inWords(runs.length)} models worked on the same {tasks.length} tasks from {JOBS} jobs. An AI judge, {judge}, scored their files against a checklist{own.length > 0 && ', the files of its own model too'}. The runs stand in order of their dates. <strong className="font-semibold text-dash-heading">This is not a ranking.</strong>
    </p>
  )
}

/** What else is not the same between the runs, for a reader who is about to compare two averages. */
function Differences({ results: { runs, shared } }: { results: Results }) {
  return (
    <details className="group rounded-md border border-dash-border bg-dash-card px-4 py-3 text-sm md:px-6">
      <summary className="cursor-pointer rounded-sm text-dash-text"><span className="font-semibold text-dash-heading">Before you compare two averages:</span> each stands for other tasks, and the runs differ in more than the model. <span className="text-dash-accent underline underline-offset-4">What differs</span></summary>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left align-top">
          <thead><tr className="text-[13px] text-dash-text-secondary">{['Model', 'Solved until', 'Worked with', 'Solved a second time', 'Answer key'].map((name) => <th key={name} scope="col" className="border-b border-dash-border py-1.5 pr-4 font-semibold">{name}</th>)}</tr></thead>
          <tbody className="align-top text-dash-text">
            {runs.map((run) => {
              const note = answerKeyNote(run.grade.split('__')[0])
              return (
                <tr key={run.run} className="border-b border-dash-border-subtle last:border-0">
                  <th scope="row" className="py-2 pr-4 font-semibold text-dash-heading">{run.model}</th>
                  <td className="py-2 pr-4">{monthOf(run.date)}</td>
                  <td className="py-2 pr-4">{TOOLS[run.mode] ?? run.mode}</td>
                  <td className="py-2 pr-4">{run.again ? `${plural(run.again, 'task')}, after a fault of the service` : 'None'}</td>
                  <td className="py-2 pr-4">{!note ? 'These answers were not searched for it' : <>{run.marked.length ? `${plural(run.marked.length, 'answer')} ${run.marked.length === 1 ? 'holds' : 'hold'} some of it` : 'Found in none of the answers searched'}. <a className="text-dash-accent underline underline-offset-4" href={note.link.href} target="_blank" rel="noopener noreferrer">{note.link.label}</a></>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 max-w-[880px] text-dash-text-secondary">The answer key is the checklists and quotes from the expert answers. By our own mistake it lay where {listed(runs.filter((run) => answerKeyNote(run.grade.split('__')[0])).map((run) => run.model))} could read it. Our grader also changed between the runs. On the {shared.tasks} tasks that the judge read for every model, the averages are {listed(runs.map((run, index) => `${shared.averages[index].toFixed(1)} (${run.model})`))}.</p>
    </details>
  )
}
