import type { TaskRow } from './RunTasks'
import { believableReceipt, combinedTaskCost, componentAmountText, componentDetail, componentKey, componentLabel, costCellClass, formatCostUsd, partsHoldAmount, receiptComponents, runtimeLineAmount, COST_ESTIMATE_NOTE, COST_FIELD_LABELS } from '../../lib/cost'
import type { CostReceipt } from '../../types/cost'
import type { TaskResult } from '../../types/report'

/** Whether the task was started at all. One that finished, or that took time before it failed, was. */
export const taskRan = (task: TaskResult) => task.status === 'success' || (task.latency_ms != null && task.latency_ms > 0)

/** What this one task cost to solve and to judge, with the parts of each. The rent of the workspace is no call of a model, so it has a line of its own. Without one amount there is nothing to break down or to add up: then only the two lines stand here, each with its reason. */
export default function TaskCost({ row: { task, cells, state }, grading }: { row: TaskRow; grading: CostReceipt | null }) {
  const both = [{ field: 'problem_solving_cost', receipt: task.problem_solving_cost ?? null }, { field: 'grading_cost', receipt: grading }] as const
  const priced = both.some(({ field, receipt }) => cells[field].isAmount || (receipt !== null && partsHoldAmount(receipt)))
  // One line alone makes no sum: the judging of some runs is not shown on this site.
  const sum = priced && cells.grading_cost.state !== 'not_shown' ? combinedTaskCost(believableReceipt(task.problem_solving_cost, taskRan(task)), believableReceipt(grading, state === 'judged')) : null
  return (
    <div data-testid="task-cost">
      <dl>
        {both.map(({ field, receipt }) => {
          const cell = cells[field]
          const parts = priced && receipt ? receiptComponents(receipt) : []
          const runtime = priced && receipt ? runtimeLineAmount(receipt) : null
          return (
            <div key={field} className="border-b border-dash-border-subtle py-1.5">
              <div className="flex justify-between gap-4"><dt className="text-dash-text-secondary">{COST_FIELD_LABELS[field]}</dt><dd className={`text-right tabular-nums ${costCellClass(cell)}`} title={cell.title} data-cost-field={field} data-cost-state={cell.state}>{cell.text}</dd></div>
              {cell.why && <dd className="text-[13px] text-dash-text-muted" data-cost-why={field}>{cell.why}</dd>}
              {(parts.length > 0 || runtime !== null) && (
                <div className="pl-4 text-[13px] text-dash-text-secondary" data-cost-components={field}>
                  {parts.map((part) => <div key={componentKey(part)} className="flex justify-between gap-4 py-0.5" data-cost-component={part.name} data-cost-component-key={componentKey(part)}><span title={componentDetail(part)}>{componentLabel(part.name)}</span><span className="tabular-nums" title={COST_ESTIMATE_NOTE}>{componentAmountText(part)}</span></div>)}
                  {runtime !== null && <div className="flex justify-between gap-4 py-0.5" data-cost-runtime={field}><span>The workspace</span><span className="tabular-nums" title={COST_ESTIMATE_NOTE}>{formatCostUsd(runtime)}</span></div>}
                </div>
              )}
            </div>
          )
        })}
        {sum && <div className="flex justify-between gap-4 py-1.5 font-semibold"><dt className="text-dash-heading">Together</dt><dd className={`text-right tabular-nums ${costCellClass(sum)}`} title={sum.title} data-cost-field="combined" data-cost-state={sum.state}>{sum.text}</dd></div>}
      </dl>
      {priced && <p className="mt-1 text-[13px] text-dash-text-muted">{COST_ESTIMATE_NOTE}.</p>}
    </div>
  )
}
