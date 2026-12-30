import type { ReactNode } from 'react'
import {
  COST_ESTIMATE_NOTE, COST_FIELD_LABELS, costCellClass, derivedTotalCell, failedTaskCostCell, missingReasonText,
  perDeliverableCell, summaryKnowsNothing, summaryStatCell, summaryStatusLabel, summaryTotalCell, type CostCell,
} from '../../lib/cost'
import { bookedAmounts } from '../../lib/composedReport'
import type { GradeIndexRow } from '../../hooks/useGrades'
import type { CostField, CostSummary, DerivedCost } from '../../types/cost'
import type { ReportIndexEntry } from '../../types/report'
import { refusedByCheck } from './readRun'

/** A receipt marked "not run" of a task that did run holds nothing: it is a missing record, not a covered task. */
const receiptsWithCall = (summary: CostSummary) => summary.receipt_tasks - (summary.not_run_tasks ?? 0)

/**
 * What solving and judging cost, side by side. A run that recorded nothing says
 * so out loud: a card that is not there and a card with $0 both read as "free".
 */
export default function CostDetail({ report, grade }: { report: ReportIndexEntry; grade: GradeIndexRow | null }) {
  const { meta, summary, cost_summary: costs } = report
  const composition = meta.composition
  const solving = costs?.problem_solving_cost ?? null
  // The records of an entry of several runs cover every attempt, the replaced ones too: 220 tasks, 230 attempts.
  const unit = composition ? 'attempt' : 'task'
  const one = (count: number) => (count === 1 ? unit : `${unit}s`)
  return (
    <div data-testid="cost-summary" className="text-sm">
      <p className="text-dash-text-secondary" data-testid="cost-estimate-note">{COST_ESTIMATE_NOTE}.</p>
      {composition && (
        <p className="mt-2 max-w-[880px] text-dash-text-secondary" data-testid="cost-composed-note">
          Both sides count {composition.attempt_rows} attempts: one for each of the {summary.total_tasks} tasks and the {composition.superseded_attempt_rows} first attempts that were replaced. An attempt that failed cost money too, so it stays in ({solving?.failed_task_count ?? 'an unknown number of'} of them did not finish: the {summary.error_count} tasks without an answer and the {composition.superseded_attempt_rows} replaced ones). Each run keeps its own list of calls.
          {bookedAmounts(meta) !== null && ' These records have no price for the models, so they do not say what the runs cost. The amounts that the runs booked are under "How this entry was put together".'}
        </p>
      )}
      <div className="mt-4 grid gap-x-10 gap-y-6 md:grid-cols-2">
        <Side field="problem_solving_cost" tasks={summary.total_tasks} summary={solving} derived={report.derived_cost ?? null} ledger={report.cost_ledger ?? null} unit={unit} one={one} strict={refusedByCheck(summary) > 0} />
        <Side field="grading_cost" tasks={summary.total_tasks} summary={grade?.cost_summary?.grading_cost ?? null} derived={null} ledger={grade?.cost_ledger ?? null} unit={unit} one={one} judged={grade !== null} />
      </div>
    </div>
  )
}

function Side({ field, tasks, summary, derived, ledger, unit, one, judged = true, strict = false }: { field: CostField; tasks: number; summary: CostSummary | null; derived: DerivedCost | null; ledger: { path: string; sha256: string } | null; unit: string; one: (count: number) => string; judged?: boolean; strict?: boolean }) {
  // The cost record of the run holds only some of its calls. The later count read them all, so it says what it stands on.
  const later = derived ? <Line name="Worked out later from the tokens" more={`${derived.calls_measured} of the ${derived.calls_total} calls have a price. They belong to ${derived.tasks_with_a_call === tasks ? 'all ' : ''}${derived.tasks_with_a_call} tasks.`} stat="derived" cell={derivedTotalCell(derived)} /> : null
  return (
    <section data-cost-summary-field={field} className="min-w-0">
      <h3 className="mb-1.5 flex items-baseline justify-between gap-3 font-semibold text-dash-heading">{COST_FIELD_LABELS[field]}{summary && <span className="font-normal text-dash-text-muted">{summaryStatusLabel(summary.status)}</span>}</h3>
      {!summary ? (
        <>
          <p className="text-dash-text-secondary" data-cost-state="absent">{judged ? 'Not recorded. This run has no cost record, so the amount is unknown. It was not free.' : 'This site shows no judged score for this run, so there is no cost of judging here.'}</p>
          {later && <dl className="mt-1">{later}</dl>}
        </>
      ) : (
        <Amounts field={field} summary={summary} later={later} unit={unit} one={one} strict={strict} />
      )}
      {summary && ledger && <p className="mt-2 break-all font-mono text-xs text-dash-text-muted">{ledger.path}, sha256 {ledger.sha256.slice(0, 12)}…</p>}
    </section>
  )
}

/** `strict`: the run counted an answer as a success only if it passed the model's own check, and its records count in the same way. */
function Amounts({ field, summary, later, unit, one, strict }: { field: CostField; summary: CostSummary; later: ReactNode; unit: string; one: (count: number) => string; strict: boolean }) {
  // Four figures about nothing help nobody: without one priced amount the total already says that the cost is not known.
  const nothing = summaryKnowsNothing(summary)
  const failed = failedTaskCostCell(summary, unit, field)
  const reasons = missingReasonText(summary.missing_reasons)
  const receipts = receiptsWithCall(summary)
  return (
    <>
      <dl>
        <Line name="Total" stat="total" cell={summaryTotalCell(summary, field, unit)} />
        {later}
        {!nothing && (
          <>
            <Line name="Average" stat="avg" cell={summaryStatCell(summary.avg_cost_usd)} />
            <Line name="Middle value" stat="median" cell={summaryStatCell(summary.median_cost_usd)} />
            <Line name="95 of 100 cost less than" stat="p95" cell={summaryStatCell(summary.p95_cost_usd)} />
            <Line name="Highest" stat="max" cell={summaryStatCell(summary.max_cost_usd)} />
            {field === 'problem_solving_cost' && <Line name={strict ? 'For each success' : 'For each answer that was left'} stat="per_deliverable" cell={perDeliverableCell(summary)} />}
          </>
        )}
        <Line name={field === 'grading_cost' ? 'Of it for tasks that got no score' : strict ? 'Of it for tasks without a success' : 'Of it for tasks that did not finish'} stat="failed" cell={failed} before={`${summary.failed_task_count} ${one(summary.failed_task_count)}, `} />
        <div className="flex justify-between gap-4 py-1.5">
          <dt className="text-dash-text-secondary">{field === 'grading_cost' ? 'With a record' : 'Cost records that hold a call'}</dt>
          <dd className="text-right tabular-nums text-dash-text">{receipts} of {summary.total_tasks}{field === 'grading_cost' && ` ${one(summary.total_tasks)}`}</dd>
        </div>
      </dl>
      {reasons && <p className="mt-1 text-dash-text-secondary">Why there is no price: {reasons}</p>}
    </>
  )
}

function Line({ name, more, stat, cell, before }: { name: string; more?: string; stat: string; cell: CostCell; before?: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-dash-border-subtle py-1.5">
      <dt className="text-dash-text-secondary">{name}{more && <span className="block text-[13px] text-dash-text-muted">{more}</span>}</dt>
      <dd className={`text-right tabular-nums ${costCellClass(cell)}`} title={cell.title} data-cost-stat={stat} data-cost-state={cell.state}>{before}<span className="whitespace-nowrap">{cell.text}</span></dd>
    </div>
  )
}
