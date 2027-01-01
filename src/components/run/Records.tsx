import type { ReactNode } from 'react'
import { countsBeyondRun, readFileGenerationCount, readFileGenerationRate, recoveredNote, resolveFileGeneration } from '../dashboard/fileGenerationReading'
import { readRetryRounds } from '../dashboard/retryReading'
import { inWords, plural } from '../results/readResults'
import { inTime, refusedByCheck } from './readRun'
import { shortPartId } from '../../lib/composedReport'
import type { ReportIndexEntry } from '../../types/report'

type Fact = readonly [name: string, value: ReactNode]
const NOTE = 'mt-2 text-dash-text-secondary'
const time = (ms: number | null | undefined) => (ms == null ? '–' : inTime(ms))
const percent = (value: number) => `${value.toFixed(1)}%`

const roundsOf = ({ recovery_stats: recovery }: ReportIndexEntry) => readRetryRounds(recovery?.resume_rounds?.per_round)
/** Whether this part says anything about tries. A run that repeated its calls inside a task has no rounds, and "Tried again" at the top of the page counts them. */
export const hasTries = (report: ReportIndexEntry) => roundsOf(report).length > 0 || Boolean(report.execution_metrics)

/** What the run wrote down about its time, its files and its later rounds. */
export default function Records({ report }: { report: ReportIndexEntry }) {
  const { summary, execution_metrics: work, agentic_metrics: loop } = report
  const rounds = roundsOf(report)
  return (
    <div className="grid gap-x-10 gap-y-7 text-sm md:grid-cols-2">
      <Part title="Time of the tasks">
        <Facts facts={[['Average', time(summary.avg_latency_ms)], ['Longest', time(summary.max_latency_ms)], ['All tasks added up', time(summary.total_latency_ms)]]} />
        <p className={NOTE}>For each task this is the time of the try whose answer was kept.</p>
      </Part>
      <Files report={report} />
      {rounds.length > 0 && (
        <Part title="Later rounds">
          <table className="w-full text-left tabular-nums" data-testid="retry-rounds">
            <thead><tr>{['Round', 'Tried again', 'Got back', 'Still not'].map((name, index) => <th key={name} scope="col" className={`border-b border-dash-border-active py-1.5 pr-3 text-[13px] font-semibold text-dash-text-secondary ${index ? 'text-right' : ''}`}>{name}</th>)}</tr></thead>
            <tbody>{rounds.map(({ round, attempted, recovered, stillFailed }) => <tr key={round} data-round={round} className="border-b border-dash-border-subtle last:border-0"><th scope="row" className="py-1.5 pr-3 font-normal">{round}</th><td className="py-1.5 pr-3 text-right">{attempted}</td><td className="py-1.5 pr-3 text-right">{recovered}</td><td className="py-1.5 pr-3 text-right">{stillFailed}</td></tr>)}</tbody>
          </table>
          <p className={NOTE}>In a later round the model tried again the tasks that had failed{refusedByCheck(summary) > 0 && " and those whose answer had not passed the model's own check"}.</p>
        </Part>
      )}
      {work && (
        <Part title={`Where the time went (${work.measured_tasks} of ${work.total_tasks} tasks measured)`}>
          <Facts facts={[
            ['Whole task, average', time(work.avg_task_wall_time_ms)], ['Half of the tasks took less than', time(work.p50_task_wall_time_ms)], ['95 of 100 took less than', time(work.p95_task_wall_time_ms)],
            ['Until a file was valid, average', time(work.avg_time_to_valid_artifact_ms)], ['Tasks that finished, average', time(work.avg_successful_task_wall_time_ms)], ['Tasks that did not, average', time(work.avg_failed_task_wall_time_ms)],
            ['The model', time(work.total_model_time_ms)], ['Its tools', time(work.total_tool_time_ms)], ['Checks of the files', time(work.total_verification_time_ms)], ['Installing programs', time(work.total_dependency_time_ms)],
            ["The model's look at its own answers", time(work.total_self_qa_time_ms)], ['Everything around it', time(work.total_orchestration_time_ms)],
            ['Tries', work.total_execution_attempts], ['Starts of the workspace', work.total_sandbox_attempts], ['Calls of a tool', work.total_tool_calls], ['Looks at its own answers', work.total_self_qa_calls],
          ]} />
        </Part>
      )}
      {loop && (
        <Part title={`Work with tools (${loop.measured_tasks} of ${loop.total_tasks} tasks measured)`}>
          <Facts facts={[
            ['Calls of the model', loop.total_model_api_calls], ['Steps of the model', loop.total_model_iterations], ['Calls of a tool', loop.total_tool_calls], ['Of them with an error', percent(loop.tool_error_rate_pct)], ['Tasks that went on after an error', percent(loop.recovery_rate_pct)],
            ['Times it handed in', loop.total_finalize_attempts], ['Half of the tasks spent on tools less than', time(loop.p50_tool_time_ms)], ['95 of 100 less than', time(loop.p95_tool_time_ms)],
            ['Tasks with a full record of their usage', percent(loop.usage_coverage_pct)], ['Tokens read from the cache', loop.total_cached_tokens.toLocaleString('en-US')], ['Tools that were missing', loop.total_capability_misses], ['Highest possible cost', `$${loop.conservative_cost_usd.toFixed(4)}`],
            ...Object.entries(loop.tool_calls_by_name).map(([name, calls]): Fact => [`Calls of ${name.split('_').join(' ')}`, calls]),
          ]} />
        </Part>
      )}
      {(['policy_counts', 'confidence_distribution'] as const).map((field) => summary[field] && Object.keys(summary[field] ?? {}).length > 0 && (
        <Part key={field} title={field === 'policy_counts' ? 'Tasks that need a file, by rule' : 'How surely a task needs a file'}>
          <Facts facts={Object.entries(summary[field] ?? {}).map(([name, tasks]): Fact => [`${name}${name === summary.active_policy ? ' (the rule in use)' : ''}`, tasks])} />
        </Part>
      ))}
    </div>
  )
}

function Files({ report }: { report: ReportIndexEntry }) {
  if (!report.file_generation && !report.file_generation_recovered) return null
  const resolved = resolveFileGeneration(report)
  const { fg } = resolved
  const total = report.summary.total_tasks
  const reading = readFileGenerationRate(fg, 'succeeded', total)
  const none = countsBeyondRun(fg, total) || reading.standing === 'none-required'
  const count = (value: number | null | undefined) => (none ? '–' : readFileGenerationCount(value))
  const absent = fg?.files_absent ?? 0
  const composition = report.file_generation?.composition
  return (
    <Part title="Files that the tasks asked for" testid="file-generation">
      <Facts facts={[
        ['Tasks that asked for a file', count(fg?.needs_files_total)],
        // The count and the rate travel together, so that a rate that stands on nothing never stands beside a count that does.
        ['Of them with a file', reading.standing === 'measured' ? `${readFileGenerationCount(fg?.files_succeeded)} (${reading.value})` : reading.value],
        ['Without one', count(fg?.files_failed)],
        ['Empty files put in their place', count(fg?.dummy_files_created)],
        ...(absent > 0 ? [['Not in the hand-in, so never checked', absent] as const] : []),
      ]} />
      {recoveredNote(resolved) && <p className={NOTE}>{recoveredNote(resolved)}</p>}
      {composition && <p className={NOTE} data-testid="file-generation-composed-note">First tries: {readFileGenerationCount(composition.first_attempt.files_succeeded)} of {readFileGenerationCount(composition.first_attempt.needs_files_total)} with a file. The second tries of {shortPartId(composition.retry.part)} added {readFileGenerationCount(composition.retry.files_succeeded)}.</p>}
      {reading.caveat && <p className={NOTE}>{reading.caveat}</p>}
      {reading.standing === 'measured' && absent > 0 && <p className={NOTE}>{inWords(absent)} of these {plural(absent, 'task').replace(/^\d+ /, '')} {absent === 1 ? 'has' : 'have'} no row in the hand-in, so nothing was read for them. The share counts them among the tasks that asked for a file.</p>}
    </Part>
  )
}

function Part({ title, testid, children }: { title: string; testid?: string; children: ReactNode }) {
  return <section data-testid={testid} className="min-w-0"><h3 className="mb-1 font-semibold text-dash-heading">{title}</h3>{children}</section>
}

function Facts({ facts }: { facts: readonly Fact[] }) {
  return <dl>{facts.map(([name, value]) => <div key={name} className="flex justify-between gap-4 border-b border-dash-border-subtle py-1.5 last:border-0"><dt className="text-dash-text-secondary">{name}</dt><dd className="text-right tabular-nums text-dash-text">{value}</dd></div>)}</dl>
}
