import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import AnswerKeyNote from '../AnswerKeyNote'
import Fold from '../common/Fold'
import { rowsOf } from '../grade/readGrade'
import { plural } from '../results/readResults'
import Composition from './Composition'
import CostDetail from './CostDetail'
import OwnOpinion from './OwnOpinion'
import Prompts from './Prompts'
import Records, { hasTries } from './Records'
import RunFigures from './RunFigures'
import RunHead from './RunHead'
import RunScore from './RunScore'
import RunTasks, { START, type TaskRow } from './RunTasks'
import { taskRan } from './TaskCost'
import TaskTimes from './TaskTimes'
import TaskWindow from './TaskWindow'
import TimeAndScore from './TimeAndScore'
import WhatBecame from './WhatBecame'
import WhyNotFinished, { namesTasks } from './WhyNotFinished'
import WrittenByAI, { AI_TEXT, hasText } from './WrittenByAI'
import { becauseOf, rowsOfRun, thirds, type Choice, type Reason } from './readRun'
import { getJournalLinksForExperiment } from '../../data/journalLinks'
import { relatedNoteLensLabels, relatedNoteTitle } from '../../data/relatedNoteLabels'
import type { GradeIndexRow } from '../../hooks/useGrades'
import type { Again, RunFile } from '../../hooks/useRun'
import { cameBack } from '../../hooks/useKeptPlace'
import { useReport } from '../../hooks/useReports'
import { useResults } from '../../hooks/useResults'
import { NOT_SHOWN_HERE, costCell, receiptAmount } from '../../lib/cost'
import { isComposedReport, shortPartId } from '../../lib/composedReport'
import { readFailureCategory } from '../../lib/failureReason'
import { modelColour } from '../../lib/modelColour'
import { OFFICIAL_TASK_COUNT } from '../../lib/officialExperimentScope.js'
import { sectorOf } from '../../lib/sectorName'
import { reasonFor, recordedWord } from '../../lib/whyNotFinished.js'
import type { CostReceipt } from '../../types/cost'
import type { ReportIndexEntry, TaskResult } from '../../types/report'

/** Fewer tasks than this make no picture: the list says it all. */
const ENOUGH = 12
const LINK = 'text-dash-accent underline underline-offset-4'

/** One run: how well it did, what it did, its charts, every task, and then how it was made. */
export default function Run({ id, report, grade, about, different, why, again }: { id: string; report: ReportIndexEntry; grade: GradeIndexRow | null; again: Again } & Pick<RunFile, 'about' | 'different' | 'why'>) {
  const { meta, summary } = report
  const { report: whole, error } = useReport(report)
  const { results, error: resultsError } = useResults()
  const place = results && grade ? results.runs.findIndex((run) => run.grade === grade.id) : -1
  const full = place < 0 ? null : (results?.runs[place] ?? null)
  // The reasons for a missing score come with the results. Without waiting for them a reason would change under the reader's eyes.
  const known = !grade || results !== null || resultsError !== null
  const receipts = useMemo(() => new Map((grade?.tasks ?? []).map((task): [string, CostReceipt | null] => [task.task_id, task.grading_cost ?? null])), [grade])
  const rows = useMemo((): TaskRow[] | null => {
    if (!whole || !known) return null
    const judged = grade ? rowsOf(grade.tasks, results?.tasks ?? [], place, null, new Set()) : null
    const asked = new Set((grade?.tasks ?? []).filter(({ reached_judge: reached }) => reached !== false).map(({ task_id: task }) => task))
    const second = new Set(again?.which)
    const lost = new Map(report.error_tasks.map((task) => [task.task_id, task]))
    const reasonOf = (task: TaskResult): Reason => {
      const left = { error: task.error, error_category: readFailureCategory(task) ?? lost.get(task.task_id)?.error_category, error_type: lost.get(task.task_id)?.error_type }
      return { ...(why?.[task.task_id.slice(0, 8)] ?? reasonFor(left)), recorded: recordedWord(left) }
    }
    const read = rowsOfRun(whole.task_results, judged, second, reasonOf, sectorOf)
    return whole.task_results.map((task, index) => {
      const receipt = receipts.get(task.task_id) ?? null
      const cells = {
        problem_solving_cost: costCell(task.problem_solving_cost, 'problem_solving_cost', { ran: taskRan(task) }),
        grading_cost: grade ? costCell(receipt, 'grading_cost', { ran: asked.has(task.task_id) }) : NOT_SHOWN_HERE,
      }
      const amount = (field: keyof typeof cells, of: CostReceipt | null | undefined) => (cells[field].isAmount && of ? receiptAmount(of) : null)
      return { ...read[index], task, cells, solving: amount('problem_solving_cost', task.problem_solving_cost), grading: amount('grading_cost', receipt) }
    })
  }, [whole, known, grade, results, place, receipts, report, why, again])

  const [choice, setChoice] = useState<Choice>(START)
  const table = useRef<HTMLElement>(null)
  // The keyboard goes along with the screen, or the next step would lead back up to the button.
  const show = (reason: string) => { setChoice({ ...START, view: becauseOf(reason) }); table.current?.scrollIntoView(); table.current?.querySelector('h2')?.focus({ preventScroll: true }) }

  // The open task is a step in the history, so that the way back of a phone closes it. The page behind it stays where it is.
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { state, hash } = useLocation()
  const opened = (state as { stays?: boolean } | null)?.stays === true
  const open = rows?.find(({ id: task }) => task === params.get('task')) ?? null
  const address = (task: string | null) => { const next = new URLSearchParams(params); if (task) next.set('task', task); else next.delete('task'); return { search: next.toString() } }

  const openTask = ({ id: task }: { id: string }) => navigate(address(task), { state: { ...state, stays: true } })

  // A link to the texts of the AI waits for the tasks: they stand above the texts and would push them away.
  const drawn = rows !== null || Boolean(error)
  useEffect(() => {
    const texts = hash === `#${AI_TEXT}` && drawn ? document.getElementById(AI_TEXT)?.closest('details') : null
    if (!texts) return
    texts.open = true
    if (cameBack()) return
    texts.scrollIntoView({ behavior: 'instant' })
    texts.querySelector('summary')?.focus({ preventScroll: true })
  }, [hash, drawn])

  const composed = isComposedReport(meta)
  const colour = modelColour(meta.model)
  const notes = getJournalLinksForExperiment(id)
  const [asked, setAsked] = useState(false)
  return (
    <>
    <div className="space-y-5">
      <RunHead id={id} meta={meta} different={different} tasks={summary.total_tasks} all={summary.total_tasks === OFFICIAL_TASK_COUNT} />
      {grade ? <RunScore grade={grade} /> : <p data-testid="run-not-judged" className="rounded-md border border-dash-border bg-dash-card px-4 py-3 text-sm text-dash-text md:px-6">This site shows no judged score for this run. So it cannot say how good the answers are: a task that finished can still be wrong.</p>}
      <AnswerKeyNote experimentId={meta.experiment_id} className="" />
      <RunFigures report={report} full={full} again={again} />

      {error ? (
        <p role="alert" data-testid="tasks-not-loaded" className="rounded-md border border-dash-border bg-dash-card px-4 py-5 text-sm text-dash-text md:px-6">The list of the tasks could not be loaded. {report.served_locally ? '' : 'It comes from Hugging Face. '}Reload the page to try again.</p>
      ) : !rows ? (
        <p role="status" className="h-[1600px] rounded-md border border-dash-border bg-dash-card px-4 py-5 text-sm text-dash-text-secondary md:px-6">Loading the tasks</p>
      ) : (
        <>
          {rows.length >= ENOUGH && <Charts rows={rows} model={meta.model} colour={colour} read={why !== undefined} onShow={show} onOpen={openTask} />}
          <RunTasks ref={table} rows={rows} judged={grade !== null} colour={colour} experimentId={meta.experiment_id} choice={choice} onChoice={setChoice} onOpen={openTask} />
        </>
      )}

      {composed && <Fold title="How this entry was put together" more={`${meta.parts?.length} runs, ${plural(meta.composition?.superseded_attempt_rows ?? 0, 'second try', 'second tries')}`} open="composition"><Composition meta={meta} summary={summary} composite={grade?.composite ?? null} /></Fold>}
      <Fold title="How the run was made" more="what the model was told, and its limits" open="made" onOpen={() => setAsked(true)}>
        <div className="space-y-5 text-sm text-dash-text">
          <p className="max-w-[820px] break-words">Its name on file is {meta.experiment_id}: {meta.experiment_name}.</p>
          {about && <p data-testid="settings-say" className="max-w-[820px] break-words">Its settings file says: {about}{different && ' What reached the model can differ from that. The line under the title of this page says what was different.'}</p>}
          {asked && <Prompts id={id} parts={(meta.parts ?? []).map(({ experiment_id: part }) => shortPartId(part))} />}
        </div>
      </Fold>
      <Fold title="What it cost" more="solving and judging" open="cost"><CostDetail report={report} grade={grade} /></Fold>
      <Fold title={hasTries(report) ? 'Time, files and tries' : 'Time and files'} more="as the run recorded them" open="records"><Records report={report} /></Fold>
      {notes.length > 0 && (
        <Fold title="Notes that use this run" more={String(notes.length)} open="notes">
          <ul className="space-y-3 text-sm">{notes.map(({ slug, lens }) => <li key={slug}><Link to={`/notes/${slug}`} className={LINK}>{relatedNoteTitle(slug)}</Link><span className="block text-dash-text-muted">{relatedNoteLensLabels[lens]}</span></li>)}</ul>
        </Fold>
      )}
      {hasText(report.narrative) && <Fold title="What an AI wrote about this run" more="four short texts" open="texts"><WrittenByAI narrative={report.narrative} score={summary.avg_qa_score} again={again} /></Fold>}
    </div>
    {open && <TaskWindow key={open.id} row={open} meta={meta} judged={grade !== null} rated={summary.avg_qa_score !== null} gradingCost={receipts.get(open.task.task_id) ?? null} onClose={() => (opened ? navigate(-1) : navigate(address(null), { replace: true }))} />}
    </>
  )
}

interface ChartsProps { rows: readonly TaskRow[]; model: string; colour: string; read: boolean; onShow: (reason: string) => void; onOpen: (row: { id: string }) => void }

function Charts({ rows, model, colour, read, onShow, onOpen }: ChartsProps) {
  const timed = rows.filter(({ ms }) => ms !== null).length >= ENOUGH
  const scored = thirds(rows) !== null
  const again = rows.filter(({ outcome }) => outcome === 'again')
  const refused = again.filter(({ unchecked }) => unchecked).length
  const lost = rows.filter(({ outcome }) => outcome === 'lost').length
  const why = lost > 0 && <WhyNotFinished key="why" rows={rows} read={read} onShow={onShow} onOpen={onOpen} />
  const others = [
    <WhatBecame key="became" rows={rows} colour={colour} note={refused > 0 ? `${refused} of the ${again.length} tasks that finished after another try still did not pass the model's own check.` : undefined} />,
    timed && scored && <TaskTimes key="times" rows={rows} colour={colour} />,
    rows.filter(({ own }) => own !== null).length >= ENOUGH && <OwnOpinion key="own" rows={rows} model={model} colour={colour} />,
    timed && !scored && <TaskTimes key="times" rows={rows} colour={colour} />,
    scored && <TimeAndScore key="score" rows={rows} colour={colour} />,
  ].filter(Boolean)
  // The reasons need the whole width where they name the tasks, and as much room as a chart where they only count them.
  return (
    <div data-testid="run-charts" className="space-y-5">
      {namesTasks(lost) ? <><Pairs>{others.slice(0, 2)}</Pairs>{why}<Pairs>{others.slice(2)}</Pairs></> : <Pairs>{[others[0], why, ...others.slice(1)].filter(Boolean)}</Pairs>}
    </div>
  )
}

/** Two charts beside each other. With an odd number the last one takes the whole width. */
function Pairs({ children }: { children: readonly ReactNode[] }) {
  return children.length > 0 && <div className={`grid gap-5 lg:grid-cols-2 ${children.length % 2 ? 'lg:[&>*:last-child]:col-span-2' : ''}`}>{children}</div>
}
