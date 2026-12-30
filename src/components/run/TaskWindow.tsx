import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import TaskCost from './TaskCost'
import { KEPT, NO_REASON, beginning, closer, inSentence, inTime, plainText, reasonAlone, withoutFolders, type Reason, type RunRow } from './readRun'
import type { TaskRow } from './RunTasks'
import { HF_BASE } from '../../hooks/useReports'
import { deliverableBase, partFor, roleLabel } from '../../lib/composedReport'
import { CONTENT_FILTERED_NOTE, NO_REASON_RECORDED, RATE_LIMITED, RATE_LIMIT_KIND_LABELS, REASON_IS_VERBATIM_NOTE, isBenchmarkOutcome, readFailureCategory, readRateLimitKind } from '../../lib/failureReason'
import { answerKeyNote } from '../../lib/scoreBasis.js'
import type { CostReceipt } from '../../types/cost'
import type { ReportMeta, TaskResult } from '../../types/report'

const LINK = 'text-dash-accent underline underline-offset-4'
const DATASET = 'https://huggingface.co/datasets/openai/gdpval'
const nameOf = (path: string) => { const name = path.split('/').pop() || path; try { return decodeURIComponent(name) } catch { return name } }

/** All that the run and the judge left about one task. On a phone it takes the whole screen. */
export default function TaskWindow({ row, meta, judged, rated, gradingCost, onClose }: { row: TaskRow; meta: ReportMeta; judged: boolean; rated: boolean; gradingCost: CostReceipt | null; onClose: () => void }) {
  const window = useRef<HTMLDialogElement>(null)
  const title = useId()
  const { task } = row
  // The browser's own window keeps the keyboard inside, closes with Escape and gives the focus back, if it closes before React takes it off the page.
  useLayoutEffect(() => {
    const dialog = window.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  const part = partFor(meta, task.part)
  const base = meta.publication_plan === 'dry_run_no_step7' ? null : deliverableBase(HF_BASE, meta, task)
  const files = task.deliverable_files ?? []
  const given = task.reference_file_urls ?? []
  const answer = beginning(task.deliverable_summary ?? '', KEPT.answer)
  const words = beginning(task.instruction ?? '', KEPT.task)
  return (
    <dialog
      ref={window}
      aria-labelledby={title}
      data-testid="task-window"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto overscroll-contain bg-dash-modal p-0 text-sm text-dash-text backdrop:bg-black/60 sm:m-auto sm:h-fit sm:max-h-[86vh] sm:w-[640px] sm:rounded-md sm:border sm:border-dash-border"
    >
      <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-dash-border bg-dash-modal px-4 py-3 md:px-6">
        <div className="min-w-0">
          <h2 id={title} className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading">{row.job}</h2>
          <p className="mt-0.5 text-dash-text-secondary">{task.sector}</p>
        </div>
        <button type="button" onClick={onClose} autoFocus aria-label="Close" data-testid="task-modal-close" className="-mr-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-md text-dash-text-secondary hover:bg-dash-card-hover hover:text-dash-heading"><X aria-hidden="true" className="h-5 w-5" /></button>
      </header>
      <div className="space-y-6 px-4 pb-8 pt-4 md:px-6">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
          <div data-testid="external-grade"><Judged row={row} judged={judged} /></div>
          {rated && <Fact name="The model's own score">{row.own === null ? '–' : <>{row.own} <Small>of 10</Small></>}</Fact>}
          <Fact name="Files">{row.files}</Fact>
          <Fact name="Time">{row.ms === null ? '–' : inTime(row.ms)}</Fact>
        </dl>

        {answerKeyNote(meta.experiment_id)?.tasks.includes(row.id) && <p data-testid="holds-answer-key" className="rounded-md border border-dash-border border-l-[3px] border-l-dash-warn px-4 py-3">This answer holds content of the answer key. Do not compare its score with any other run's. The note at the top of the page says more.</p>}
        {row.outcome === 'lost' && row.reason && <Failure task={task} reason={row.reason} />}

        {row.unchecked && <p data-testid="failed-own-check" className="rounded-md border border-dash-border border-l-[3px] border-l-dash-warn px-4 py-3">The answer did not pass the model's own check, so this run did not count it as a success.</p>}

        {answer.text && <Part title={answer.cut ? 'The beginning of what the model wrote about its answer' : 'What the model wrote about its answer'} testid="answer-text"><p className="whitespace-pre-line leading-relaxed [overflow-wrap:anywhere]">{plainText(answer.text)}</p></Part>}

        {(task.qa_issues?.length > 0 || task.qa_suggestion) && (
          <Part title="What the model criticised in its own answer">
            {task.qa_issues?.length > 0 && <ul className="list-disc space-y-1 pl-5 leading-relaxed">{task.qa_issues.map((issue, index) => <li key={index} className="[overflow-wrap:anywhere]">{plainText(issue)}</li>)}</ul>}
            {task.qa_suggestion && <p className="mt-2 leading-relaxed [overflow-wrap:anywhere]"><span className="font-semibold">Its advice:</span> {plainText(task.qa_suggestion)}</p>}
          </Part>
        )}

        {files.length > 0 && (
          <Part title={`${files.length === 1 ? 'The file' : `The ${files.length} files`} that it left`} testid="deliverable-files">
            {!base && <p className="mb-1.5 text-dash-text-secondary" data-testid="deliverables-not-published">This run was not published, so its files have no address. These are their names.</p>}
            <ul className="space-y-1.5">{files.map((path) => <li key={path} className="[overflow-wrap:anywhere]">{base ? <a href={`${base}/${path}`} target="_blank" rel="noopener noreferrer" className={LINK}>{nameOf(path)}</a> : <span data-deliverable-unlinked={nameOf(path)}>{nameOf(path)}</span>}</li>)}</ul>
          </Part>
        )}

        {given.length > 0 && <Part title={`${given.length === 1 ? 'The file' : `The ${given.length} files`} that the task came with`}><ul className="space-y-1.5">{given.map((url) => <li key={url} className="[overflow-wrap:anywhere]"><a href={url} target="_blank" rel="noopener noreferrer" className={LINK}>{nameOf(url)}</a></li>)}</ul></Part>}

        {words.text && (
          <More title={words.cut ? 'The beginning of the task, word for word' : 'The task, word for word'} testid="task-text">
            <p className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{words.text}</p>
            {words.cut && <p className="mt-2 text-dash-text-secondary">This site has only the beginning. The whole task is in <a href={DATASET} target="_blank" rel="noopener noreferrer" className={LINK}>OpenAI's dataset</a>.</p>}
          </More>
        )}

        <Part title="Cost"><TaskCost row={row} grading={gradingCost} /></Part>

        <Measured task={task} />

        <p className="border-t [overflow-wrap:anywhere] border-dash-border-subtle pt-3 text-[13px] text-dash-text-muted">
          Task <span className="font-mono">{task.task_id}</span>
          {part && <span data-testid="task-part">, answered in <span className="font-mono">{part.experiment_id}</span> ({roleLabel(part.role).toLowerCase()}), version {part.revision.slice(0, 8)}</span>}
        </p>
      </div>
    </dialog>
  )
}

const Small = ({ children }: { children: ReactNode }) => <span className="font-sans text-sm font-normal text-dash-text-secondary">{children}</span>

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className="text-[13px] text-dash-text-secondary">{name}</dt><dd className="mt-0.5 font-serif text-[22px]/[1.2] font-semibold tabular-nums text-dash-heading">{children}</dd></div>
}

function Judged({ row, judged }: { row: RunRow; judged: boolean }) {
  if (row.state === 'judged') return <Fact name="The judge's score">{(row.score as number).toFixed(1)} <Small>of 100</Small></Fact>
  return (
    <Fact name={row.state === 'zero' ? 'Score' : "The judge's score"}>
      {row.state === 'zero' ? '0' : '–'}
      <span className="mt-0.5 block font-sans text-[13px]/[1.4] font-normal text-dash-text-secondary">{row.state === 'zero' ? 'Counted as 0. No judge saw this task.' : judged ? 'It got no score.' : 'This site shows no judged score for this run.'}</span>
    </Fact>
  )
}

/** Why it did not finish: in plain words, and the word that the run wrote down. */
function Failure({ task, reason }: { task: TaskResult; reason: Reason }) {
  const { name, recorded } = reason
  const alone = reasonAlone(reason)
  const more = alone === name ? closer(reason) : null
  const category = readFailureCategory(task)
  // The message below the heading names the error itself.
  const written = category ?? (task.error ? null : recorded)
  const kind = category === RATE_LIMITED ? readRateLimitKind(task) : null
  return (
    <section data-testid="failure-reason" data-failure-category={category ?? ''} className="rounded-md border border-dash-border border-l-[3px] border-l-dash-bad px-4 py-3">
      <h3 className="font-semibold text-dash-heading">It did not finish{name !== NO_REASON && `: ${inSentence(alone)}${more ? ` (${more})` : ''}`}</h3>
      {written
        ? <p className="mt-1 text-dash-text-secondary"><span title={REASON_IS_VERBATIM_NOTE}>The run wrote down: <span className="font-mono text-[13px] text-dash-text">{written}</span>.</span>{isBenchmarkOutcome(category) && <span data-testid="failure-is-benchmark-outcome"> {CONTENT_FILTERED_NOTE}</span>}</p>
        : !task.error && <p className="mt-1 text-dash-text-secondary" data-testid="failure-reason-unrecorded">{NO_REASON_RECORDED}.</p>}
      {/* The same refusal stands for too many tokens at once and for too many calls. The two have opposite remedies. */}
      {kind && <p className="mt-1 text-dash-text-secondary" data-testid="rate-limit-kind" data-rate-limit-kind={kind}>{RATE_LIMIT_KIND_LABELS[kind]}.</p>}
      {task.error && recorded && <p className="mt-1 text-dash-text-secondary">Its last error was: <span className="font-mono text-[13px] text-dash-text">{recorded}</span>. This is what the program said.</p>}
      {task.error && <pre className="mt-2 max-h-[200px] overflow-y-auto whitespace-pre-wrap font-mono [overflow-wrap:anywhere] text-xs leading-relaxed text-dash-text" tabIndex={0} role="region" aria-label="What the program said">{withoutFolders(task.error)}</pre>}
    </section>
  )
}

function Part({ title, testid, children }: { title: string; testid?: string; children: ReactNode }) {
  return <section data-testid={testid}><h3 className="mb-1.5 font-semibold text-dash-heading">{title}</h3>{children}</section>
}

function More({ title, testid, children }: { title: string; testid?: string; children: ReactNode }) {
  return <details data-testid={testid}><summary className="w-fit cursor-pointer rounded-sm font-semibold text-dash-heading">{title}</summary><div className="mt-2">{children}</div></details>
}

/** The clock and the counters that some runs keep for every task. */
function Measured({ task }: { task: TaskResult }) {
  const { execution_metrics: work, agentic_metrics: loop } = task.observability ?? {}
  if (!work && !loop) return null
  const facts: (readonly [string, ReactNode])[] = [
    ...(work ? [
      ['Whole task', inTime(work.task_wall_time_ms)], ['Until a file was valid', work.time_to_valid_artifact_ms == null ? '–' : inTime(work.time_to_valid_artifact_ms)], ['The model', inTime(work.model_time_ms)], ['Its tools', inTime(work.tool_time_ms)],
      ['Checks of the files', inTime(work.verification_time_ms)], ["The model's look at its answer", inTime(work.self_qa_time_ms)], ['Everything around it', inTime(work.orchestration_time_ms)], ['Tries', work.execution_attempt_count], ['Calls of a tool', work.tool_call_count],
    ] as const : []),
    ...(loop ? [
      ['Calls of the model', loop.model_api_calls], ['Steps of the model', loop.model_iterations], ['Tool calls in the loop', loop.tool_calls], ['Of them with an error', loop.tool_errors], ['Times it handed in', loop.finalize_attempts], ['Times it was sent back', loop.finalize_required_corrections],
      ['Tokens read', loop.input_tokens.toLocaleString('en-US')], ['Tokens written', loop.output_tokens.toLocaleString('en-US')], ['Tokens from the cache', loop.cached_tokens.toLocaleString('en-US')], ['Highest possible cost', `$${loop.conservative_cost_usd.toFixed(4)}`], ['Full record of the usage', loop.usage_complete ? 'Yes' : 'No'], ['How the loop ended', loop.terminal_error_category || 'without an error'],
    ] as const : []),
  ]
  return <More title="Time and tools"><dl>{facts.map(([name, value]) => <div key={name} className="flex justify-between gap-4 border-b border-dash-border-subtle py-1.5 last:border-0"><dt className="text-dash-text-secondary">{name}</dt><dd className="text-right tabular-nums">{value}</dd></div>)}</dl></More>
}
