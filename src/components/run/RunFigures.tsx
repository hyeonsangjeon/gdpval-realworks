import type { ReactNode } from 'react'
import { inWords, plural, type Run } from '../results/readResults'
import { readRetries } from '../dashboard/retryReading'
import { clock, inTime, refusedByCheck } from './readRun'
import { isComposedReport, readoutUrl, shortPartId } from '../../lib/composedReport'
import { modelColour } from '../../lib/modelColour'
import type { ReportIndexEntry } from '../../types/report'

const LINK = 'text-dash-accent underline underline-offset-4'
const dollars = (value: number) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

/** What the run did, in four or five figures. `full` is what the first page knows about a full run that was judged. */
export default function RunFigures({ report, full }: { report: ReportIndexEntry; full: Run | null }) {
  const { meta, summary: s } = report
  const lost = s.error_count
  const finished = s.total_tasks - lost
  // Some runs called an answer a success only if the model's own check passed. Here it counts as finished, as in every other run.
  const failedCheck = refusedByCheck(s)
  const composed = isComposedReport(meta)
  const total = clock(meta.duration)
  const tried = triedAgain(report, full)
  const cost = costOf(report)
  return (
    <section aria-labelledby="run-figures" className="rounded-md border border-dash-border bg-dash-card px-4 pb-4 pt-4 md:px-6 md:pb-5 md:pt-5">
      <h2 id="run-figures" className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading">What the run did</h2>
      <dl className={`mt-3 grid grid-cols-2 gap-x-6 gap-y-6 md:gap-x-8 ${s.avg_qa_score == null ? 'lg:grid-cols-4' : 'md:grid-cols-3 lg:grid-cols-5'}`}>
        <Figure name="Finished" value={<>{finished} <span className="text-[0.62em] font-normal text-dash-text-secondary">of {s.total_tasks}</span></>} testid="run-finished">
          <span aria-hidden="true" className="mb-2 flex h-2 overflow-hidden rounded-[2px] bg-dash-border-subtle"><span style={{ width: `${(finished / s.total_tasks) * 100}%`, backgroundColor: modelColour(meta.model) }} /></span>
          {lost ? `${plural(lost, 'task')} ended without an answer.` : 'Every task ended with an answer.'}
          {failedCheck > 0 && (finished === 1 ? " The answer did not pass the model's own check, and this run did not count it as a success." : ` ${failedCheck} of the ${finished} answers did not pass the model's own check, and this run did not count them as a success.`)}
        </Figure>
        <Figure name={composed ? 'Running time' : 'From start to end'} value={total === null ? '–' : inTime(total)} testid="run-time">
          {composed && `Added up over ${inWords(meta.parts?.length ?? 0).toLowerCase()} runs. `}{s.avg_latency_ms == null ? 'The tasks were not timed.' : <>A task took <span className="whitespace-nowrap">{inTime(s.avg_latency_ms)}</span> on average.</>}
        </Figure>
        <Figure name="Tried again" value={tried.tasks ?? '–'} testid="run-tried-again">{tried.words}</Figure>
        <Figure name="Cost of solving" value={cost.value} testid="run-cost">{cost.words}</Figure>
        {s.avg_qa_score != null && (
          <Figure name="The model's own score" value={<>{s.avg_qa_score.toFixed(1)} <span className="text-[0.62em] font-normal text-dash-text-secondary">of 10</span></>} testid="run-own-score">
            What the model thought of its answers{s.min_qa_score == null || s.min_qa_score === s.max_qa_score ? '.' : `, from ${s.min_qa_score} to ${s.max_qa_score}.`} It is no judge's score.
          </Figure>
        )}
      </dl>
    </section>
  )
}

function Figure({ name, value, testid, children }: { name: string; value: ReactNode; testid: string; children: ReactNode }) {
  return (
    <div data-testid={testid} className="min-w-0">
      <dt className="text-sm text-dash-text-secondary">{name}</dt>
      <dd>
        <p className="mt-1 whitespace-nowrap font-serif text-[length:clamp(20px,6.4vw,26px)] leading-[1.15] font-semibold tabular-nums text-dash-heading md:text-[32px]/[1.15]">{value}</p>
        <div className="mt-1.5 text-sm/[1.45] text-dash-text-secondary">{children}</div>
      </dd>
    </div>
  )
}

function triedAgain({ meta, summary, recovery_stats: recovery }: ReportIndexEntry, full: Run | null): { tasks: number | null; words: string } {
  const composition = isComposedReport(meta) ? meta.composition : null
  if (composition) {
    const retry = meta.parts?.find(({ role }) => role === 'retry')
    const saved = composition.with_retry.success_count - composition.first_attempt.success_count
    return { tasks: composition.retry_replaces.length, words: `Once more in ${shortPartId(retry?.experiment_id)}, after a fault of the service. ${saved === composition.retry_replaces.length ? `All ${saved}` : saved} of them finished then.` }
  }
  if (full?.again) return { tasks: full.again, words: `${full.why[0].toUpperCase()}${full.why.slice(1)}.${gotBack(summary, recovery)}` }
  if (summary.retried_count) return { tasks: summary.retried_count, words: `In a later round, because ${whatHadFailed(summary)}.${gotBack(summary, recovery)}` }
  // The Codex runs repeat a call inside a task. Their report has no field for it, so its 0 says nothing.
  if (meta.execution_mode === 'codex_foundry') return { tasks: null, words: 'Its report does not count the tries inside a task.' }
  return { tasks: 0, words: 'No task was tried a second time.' }
}

/** A run with a check of its own gave the model a task once more in both cases. */
const whatHadFailed = (summary: ReportIndexEntry['summary']) => {
  const [had, their] = summary.retried_count === 1 ? ['it had', 'its answer'] : ['they had', 'their answer']
  return `${had} failed${refusedByCheck(summary) > 0 ? ` or ${their} had not passed the model's own check` : ''}`
}

function gotBack(summary: ReportIndexEntry['summary'], recovery: ReportIndexEntry['recovery_stats']): string {
  const read = readRetries(recovery?.resume_rounds?.per_round)
  if (!read) return ''
  const checked = refusedByCheck(summary) > 0
  if (read.retried === 1) return read.recovered ? ` It ${checked ? 'passed' : 'finished'} then.` : ` It did not ${checked ? 'pass' : 'finish'} then either.`
  return ` ${read.recovered} of them ${checked ? "then passed the model's own check" : 'finished then'}.`
}

function costOf({ meta, cost_summary: costs, derived_cost: derived }: ReportIndexEntry): { value: string; words: ReactNode } {
  const booked = meta.composition?.booked?.filter(({ what }) => what === 'solving') ?? []
  if (booked.length === 1) return { value: dollars(booked[0].usd), words: 'Booked by the runs to stay within their limit. It is not a bill.' }
  const solving = costs?.problem_solving_cost
  if (solving?.estimated_cost_usd != null) return { value: dollars(solving.estimated_cost_usd), words: 'Estimated from the usage. It is not a bill.' }
  if (solving?.known_cost_usd) return { value: dollars(solving.known_cost_usd), words: `At least. Only ${solving.measured_tasks} of the ${solving.total_tasks} tasks have a price.` }
  if (derived?.calls_measured) return { value: dollars(derived.derived_total_usd), words: `${derived.derived_total_is_a_floor ? 'At least. ' : ''}Worked out later from the recorded tokens${derived.calls_unmeasured ? `; ${derived.calls_unmeasured} of ${derived.calls_total} calls have no price` : ''}. It is not a bill.` }
  const readout = readoutUrl(meta)
  return { value: '–', words: readout ? <>Not in this report. The amounts are in the <a href={readout} target="_blank" rel="noopener noreferrer" className={LINK}>record of the runs</a>.</> : 'It was not recorded, so nobody knows it.' }
}
