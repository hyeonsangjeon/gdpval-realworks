import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import ComposedReading from '../ComposedReading'
import { pageAddress, useDebug } from '../PageFrame'
import { inWords, listed } from '../results/readResults'
import type { CompositeGrade } from '../../hooks/useGrades'
import { HF_BASE } from '../../hooks/useReports'
import { answerKeyNote } from '../../lib/scoreBasis.js'
import { bookedAmounts, causeMeanings, comparisonView, priceListName, readoutUrl, roleLabel, shortPartId } from '../../lib/composedReport'
import type { ReportMeta, ReportSummary } from '../../types/report'
import { clock, inTime } from './readRun'

const LINK = 'text-dash-accent underline underline-offset-4'
const LAST_HEAD = 'border-b border-dash-border-active py-2 text-[13px] font-semibold text-dash-text-secondary'
const HEAD = `${LAST_HEAD} pr-3 sm:pr-5`
const CELL = 'py-2 pr-3 sm:pr-5'
const number = (value: number | null | undefined) => (value == null ? '–' : value.toFixed(2))

/** What an entry of several runs was read from, and on which tasks each of its figures stands. Every number is in the report. */
export default function Composition({ meta, summary, composite }: { meta: ReportMeta; summary: ReportSummary; composite: CompositeGrade | null }) {
  const debug = useDebug()
  const composition = meta.composition
  const parts = meta.parts ?? []
  if (!composition) return null
  const [first, last] = [composition.first_attempt, composition.with_retry]
  const [judgedFirst, judgedLast] = [composite?.first_attempt, composite?.with_retry]
  const replaced = composition.retry_replaces
  const causes = [...new Set(replaced.map(({ replaced_cause: cause }) => cause))].map((cause) => ({ cause, tasks: replaced.filter((one) => one.replaced_cause === cause).length })).sort((a, b) => b.tasks - a.tasks || a.cause.localeCompare(b.cause, 'en'))
  const meanings = causeMeanings(replaced)
  const readout = readoutUrl(meta)
  const booked = bookedAmounts(meta)
  const lists = new Set(booked ? booked.map(({ basis }) => basis) : Object.keys(composition.booking_bases))
  const time = clock(meta.duration)
  const imageOf = new Map(parts.map((part) => [part.experiment_id, part.runner_image]))
  const other = parts.filter(({ role, runner_image: image }) => role === 'retry' && replaced.some(({ replaced_part: from }) => (imageOf.get(from) ?? null) !== image))
  const record = (words: string) => (readout ? <a data-testid="composition-readout-link" href={readout} target="_blank" rel="noopener noreferrer" className={LINK}>{words}</a> : words)
  return (
    <div data-testid="composition" className="space-y-6 text-sm leading-relaxed text-dash-text">
      <div className="max-w-[880px] space-y-3">
        <p>This is not one run. {inWords(parts.length)} runs together did the {summary.total_tasks} tasks, and where a fault of the service had stopped a task, the answer of a later run stands in its place.</p>
        <ComposedReading meta={meta} linkClassName={LINK} />
      </div>

      <Part title="The runs">
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left tabular-nums" data-testid="composition-parts">
            <thead><tr>{['Run', 'What it was', 'Tasks', 'Used here', 'Replaced', 'Started', 'Machine image', 'Answers', 'Scores'].map((name) => <th key={name} scope="col" className={HEAD}>{name}</th>)}</tr></thead>
            <tbody>
              {parts.map((part) => (
                <tr key={part.experiment_id} data-part={part.experiment_id} className="border-b border-dash-border-subtle last:border-0">
                  <th scope="row" className={`${CELL} font-mono text-[13px] font-normal`}>{part.experiment_id}</th>
                  <td className={CELL}>{roleLabel(part.role)}</td>
                  <td className={CELL}>{part.task_count}</td>
                  <td className={CELL}>{part.rows_used}</td>
                  <td className={CELL}>{part.rows_superseded}</td>
                  <td className={CELL}>{part.date}</td>
                  <td className={`${CELL} font-mono text-[13px]`}>{part.runner_image ?? '–'}</td>
                  <td className={CELL}><a href={`${HF_BASE}/${part.experiment_id}/tree/${part.revision}`} title={`${part.repo_id} @ ${part.revision}`} target="_blank" rel="noopener noreferrer" className={LINK}>version {part.revision.slice(0, 8)}</a></td>
                  <td className="py-2"><Link to={pageAddress('grades', part.grade_id, debug)} data-testid="composition-grade-link" className={LINK}>its grading</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Part>

      <Part title="What the second try changed">
        <div className="overflow-x-auto" data-testid="composition-figures">
          <table className="text-left tabular-nums">
            <thead><tr><th scope="col" className={HEAD}><span className="sr-only">Figure</span></th><th scope="col" className={`${HEAD} text-right`}>First tries only</th><th scope="col" className={`${LAST_HEAD} text-right`}>With the second tries</th></tr></thead>
            <tbody>
              <Change name="Tasks that finished" from={`${first.success_count}/${first.total_tasks}`} to={`${last.success_count}/${last.total_tasks}`} />
              {judgedFirst && judgedLast && (
                <>
                  <Change name="Average of the tasks with a score" from={`${number(judgedFirst.avg_score_pct)} (${judgedFirst.graded_tasks} tasks)`} to={`${number(judgedLast.avg_score_pct)} (${judgedLast.graded_tasks} tasks)`} />
                  <Change name={`Average of all ${judgedLast.total_tasks} tasks, with 0 where there is no score`} from={number(judgedFirst.avg_score_pct_fixed_denominator)} to={number(judgedLast.avg_score_pct_fixed_denominator)} />
                </>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-2 max-w-[880px] text-dash-text-secondary">The figures at the top of this page are those with the second tries. Most averages on this site leave out the tasks without a score, so do not set the average with zeros beside them.</p>
        <div data-testid="composition-superseded" className="mt-3 max-w-[880px]">
          <p>
            {composition.superseded_attempt_rows === 1 ? '1 first try was replaced' : `${composition.superseded_attempt_rows} first tries were replaced`} ({parts.filter(({ rows_superseded: rows }) => rows > 0).map(({ experiment_id: id, rows_superseded: rows }) => `${rows} of ${shortPartId(id)}`).join(', ')}).
            The runs had recorded these causes: {listed(causes.map(({ cause, tasks }) => `${cause} (${tasks})`))}. Their records stay in the runs.
          </p>
          {meanings.length > 0 && <ul className="mt-1 list-disc space-y-1 pl-5 text-dash-text-secondary" data-testid="composition-cause-meanings">{meanings.map(({ code, meaning }) => <li key={code}><span className="font-mono text-[13px]">{code}</span>: {meaning}</li>)}</ul>}
          <details className="mt-2">
            <summary className="w-fit cursor-pointer rounded-sm py-1 text-dash-text-secondary hover:underline">Show the {replaced.length === 1 ? 'task' : `${replaced.length} tasks`}</summary>
            <ul className="mt-1 space-y-0.5 font-mono text-[13px] text-dash-text-secondary">{replaced.map(({ task_id: id, replaced_part: part, replaced_cause: cause }) => <li key={id}>{id.slice(0, 8)}, {shortPartId(part)}, {cause}</li>)}</ul>
          </details>
        </div>
      </Part>

      <Comparison meta={meta} />

      <Part title="What to keep in mind">
        <ul className="max-w-[880px] list-disc space-y-1.5 pl-5">
          <li data-testid="composition-money">
            {booked
              ? <>The {parts.length} runs booked {booked.map(({ amount, basis }, index) => <Fragment key={amount}>{index > 0 && ', and '}{amount}, at <PriceList basis={basis} /></Fragment>)}. {lists.size > 1 && 'These are different price lists, so this page does not add them.'}</>
              : <>The runs booked their amounts on {lists.size > 1 ? 'different price lists, so this page does not add them' : 'one price list'}: {Object.entries(composition.booking_bases).map(([basis, ids], index) => <Fragment key={basis}>{index > 0 && ', and '}{listed(ids.map(shortPartId))} at <PriceList basis={basis} /></Fragment>)}.</>}
            {' '}A booked amount keeps a run within its limit. It is not a bill. The amounts of each {booked ? 'run' : 'price list'} are in the {record('record of the runs')}.
          </li>
          {other.map((part) => <li key={part.experiment_id} data-testid="composition-environment">{shortPartId(part.experiment_id)} worked on another machine image than the runs before it. Nobody measured whether that changed a score.</li>)}
          <li data-testid="composition-bases">The charts and the list of tasks show the {summary.total_tasks} tasks with the later answers in their place. The time ({time === null ? '–' : inTime(time)}) and the cost records are those of all {parts.length} runs and their {composition.attempt_rows} tries. The time is a sum, not one run without a break.</li>
          <li>An AI wrote a text about each of the runs. Each speaks of its own tasks only, so none is shown here.</li>
          {summary.retried_count > 0 && <li>The reports of the runs count {summary.retried_count} tasks that they tried again on their own.</li>}
        </ul>
      </Part>
    </div>
  )
}

const PriceList = ({ basis }: { basis: string }) => <span title={basis}>{priceListName(basis)}</span>

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section><h3 className="mb-2 font-semibold text-dash-heading">{title}</h3>{children}</section>
}

function Change({ name, from, to }: { name: string; from: string; to: string }) {
  return <tr className="border-b border-dash-border-subtle last:border-0"><th scope="row" className={`${CELL} max-w-[360px] font-normal`}>{name}</th><td className={`${CELL} text-right`}>{from}</td><td className="py-2 text-right font-semibold text-dash-heading">{to}</td></tr>
}

/**
 * This entry beside another composed one on the same tasks: both ways of
 * counting, then the tasks judged for both, with the figure that was fixed
 * before the runs. Nothing for an entry that was set beside no other.
 */
function Comparison({ meta }: { meta: ReportMeta }) {
  const debug = useDebug()
  const view = comparisonView(meta, answerKeyNote(meta.experiment_id)?.gap)
  if (!view) return null
  return (
    <Part title={`Beside ${view.otherModel}`}>
      <div className="space-y-3" data-testid="composition-comparison">
        <p className="max-w-[880px]"><Link to={pageAddress('experiments', view.otherShortId, debug)} className={LINK}>{view.otherShortId}</Link> did the same tasks with {view.otherModel}. The second tries of both count, and differences are taken before rounding.</p>
        <div className="overflow-x-auto">
          <table className="text-left tabular-nums">
            <thead><tr><th scope="col" className={HEAD}>Average score</th><th scope="col" className={`${HEAD} text-right`}>{meta.model}</th><th scope="col" className={`${HEAD} text-right`}>{view.otherModel} ({view.otherShortId})</th><th scope="col" className={`${LAST_HEAD} text-right`}>Difference</th></tr></thead>
            <tbody>
              {view.rows.map((row) => (
                <tr key={row.id} data-comparison-row={row.id} className="border-b border-dash-border-subtle last:border-0">
                  <th scope="row" className={`${CELL} font-normal`}>{row.label}</th>
                  <td className={`${CELL} text-right`}>{row.mine}</td>
                  <td className={`${CELL} text-right`}>{row.other}</td>
                  <td className="py-2 text-right" title={row.why}>{row.difference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="max-w-[880px]" data-testid="composition-statistic">
          {view.statistic} <a href={view.ruleHref} target="_blank" rel="noopener noreferrer" className={LINK}>How it is computed</a>
          {view.recordHref && <>, <a href={view.recordHref} target="_blank" rel="noopener noreferrer" className={LINK}>what was not the same between the two</a></>}.
        </p>
        <p className="max-w-[880px] text-dash-text-secondary">{view.firstAttempts} {view.caveats}</p>
      </div>
    </Part>
  )
}
