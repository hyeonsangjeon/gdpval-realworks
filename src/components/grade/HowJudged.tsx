import { useMemo, useState, type ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import ComposedReading from '../ComposedReading'
import { readGraderConsistency } from '../grades/consistencyReading'
import {
  HealthStrip,
  HighMagnitudeItemCard,
  RouteExposureCard,
  RubricCoverageCard,
  SectorHeatmap,
  StructureVsReasoning,
} from '../wow'
import LineWorth from './LineWorth'
import { overJudged, routesOverJudged } from '../wow/overJudged'
import type { CompositeGrade, GradeResult } from '../../hooks/useGrades'
import { useReports } from '../../hooks/useReports'
import { REPO_BLOB_MAIN, roleLabel, shortPartId } from '../../lib/composedReport'
import type { GradeSummaryV1 } from '../../types/grade'

/** What a reader needs only once they want to know how the score came about. Closed at first. */
export default function HowJudged({ grade }: { grade: GradeResult }) {
  const consistency = useMemo(() => readGraderConsistency(grade.tasks), [grade])
  const lift = grade.summary.score_exclusion_lift
  const [opened, setOpened] = useState(false)
  const items = useMemo(() => {
    const summary = grade.schema_version != null && grade.summary_v1 ? grade.summary_v1 : null
    const tasks = grade.tasks_v1 ?? []
    return summary?.wow ? { ...summary, wow: overJudged(summary.wow, tasks), route_composition: routesOverJudged(summary.route_composition, tasks) } : summary
  }, [grade])
  return (
    <div className="space-y-5">
      {lift && <Fold title="Lines that the judge could not mark" more={`${lift.excluded_items} ${lift.excluded_items === 1 ? 'line' : 'lines'} of the checklists, ${Math.abs(lift.lift_pct).toFixed(2)} points`}><Unread grade={grade} /></Fold>}
      {grade.composite && (
        <Fold title="How this result was put together" more={`${grade.composite.parts.length} gradings`} open="grade-composition" onOpen={() => setOpened(true)}>
          <CompositeGradePanel composite={grade.composite} experimentId={grade.experiment_id} opened={opened} />
        </Fold>
      )}
      {items && (
        <Fold title="How the judge worked" more="calls, lines met by sector and by points, how the lines were read">
          <div className="space-y-6">
            <HealthStrip summaryV1={items} />
            <WowSection summary={items} read={items.wow !== grade.summary_v1?.wow} />
          </div>
        </Fold>
      )}
      {consistency.standing === 'measured' && (
        <Fold title="Grader Consistency" more={`${consistency.compared} tasks judged more than once`}>
          <p className="text-sm text-dash-text">
            On {consistency.agree} of these tasks ({consistency.agreeValue}) every grader gave the same score, on {consistency.disagree} ({consistency.disagreeValue}) they did not.
            {consistency.caveat && ` ${consistency.caveat}`}
          </p>
        </Fold>
      )}
    </div>
  )
}

function Fold({ title, more, open, onOpen, children }: { title: string; more: string; open?: string; onOpen?: () => void; children: ReactNode }) {
  return (
    <details data-fold={open} onToggle={(event) => { if (event.currentTarget.open) onOpen?.() }} className="rounded-md border border-dash-border bg-dash-card px-4 py-3 md:px-6">
      <summary className="cursor-pointer rounded-sm"><h2 className="inline font-serif text-[19px]/[1.3] font-semibold text-dash-heading">{title}</h2> <span className="ml-1 text-sm text-dash-text-muted">{more}</span></summary>
      <div className="mt-4 pb-2">{children}</div>
    </details>
  )
}

/**
 * What the average owes to lines of the checklist that the judge never read, and how far it could move with them.
 *
 * All three figures are averages over the rows of the tasks, on purpose. None is
 * the published average: setting an average over whole checklists beside the
 * published figure would add a second, unrelated defect to this one and can turn
 * the sign of the answer on real files. Where the published average and its own
 * rows disagree, the last sentence says so.
 */
function Unread({ grade }: { grade: GradeResult }) {
  const lift = grade.summary.score_exclusion_lift
  if (!lift) return null
  const support = grade.summary.headline_support
  // Kept as the number, not as a flag, so that nothing can print a stray "0.00 points" where it is not there.
  const headline = support?.supported === false && typeof support.delta_pct === 'number' ? support.delta_pct : null
  const one = lift.excluded_items === 1
  const most = lift.avg_score_pct_from_rows + grade.tasks.reduce((sum, { score_exclusion: gone }) => sum + (gone ? Math.min(100, gone.pct_full_denominator + (100 * gone.excluded_max) / (gone.read_max + gone.excluded_max)) - gone.pct_published : 0), 0) / lift.tasks_counted
  return (
    <p className="max-w-[880px] text-sm leading-relaxed text-dash-text">
      <strong className="text-dash-heading">The average leaves out the lines that the judge could not mark.</strong>{' '}
      {one ? '1 such line changes' : `${lift.excluded_items} such lines change`} the score of {lift.tasks_affected} of the {lift.tasks_counted} scored tasks. {one ? 'It' : 'They'} could have earned {lift.excluded_max} {lift.excluded_max === 1 ? 'point' : 'points'}.
      Without {one ? 'it' : 'them'} the average of the tasks is {lift.avg_score_pct_from_rows.toFixed(2)}. If {one ? 'it' : 'they'} had earned nothing, the average would be {lift.avg_score_pct_full_denominator.toFixed(2)}, and with all {one ? 'its' : 'their'} points {most.toFixed(2)}.
      {headline !== null && ` None of the three is the average at the top: this grading published an average ${Math.abs(headline).toFixed(2)} points ${headline < 0 ? 'below' : 'above'} the average of its own tasks. That is a separate problem, so the two gaps must not be added.`}
    </p>
  )
}

/**
 * What a composed card was read from. A new reading of four published grade
 * files, not a new grading: every figure is recomputed in the aggregator from
 * the parts' rows, and the item-level diagnostics stay on each part's card.
 */
function CompositeGradePanel({ composite, experimentId, opened }: { composite: CompositeGrade; experimentId: string; opened: boolean }) {
  // The reading notes are the composed report's. Asked for here, and only once the fold is opened, so no other grade
  // fetches the reports index and nothing but this panel renders again when it arrives.
  const { reports } = useReports(opened)
  const report = reports.find((r) => r.meta.experiment_id === experimentId)
  const fa = composite.first_attempt
  const wr = composite.with_retry
  const fixed = (v: number | null | undefined) => (v == null ? '—' : v.toFixed(2))
  const byPart = Object.entries(composite.superseded.by_part)
    .map(([id, n]) => `${shortPartId(id)} ${n}`)
    .join(' · ')
  return (
    <div data-testid="grade-composition" className="space-y-3 text-sm">
      <h3 className="font-semibold text-dash-heading">{composite.parts.length} gradings read as one of {wr.total_tasks} tasks (not a new grading)</h3>
          <ComposedReading
            meta={report?.meta}
            className="text-dash-text"
            linkClassName="text-dash-accent underline underline-offset-4"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[13px] text-dash-text-secondary">{['Grading', 'Attempt', 'Average', 'Results used here', 'Its answers'].map((name, index) => <th key={name} scope="col" className={`border-b border-dash-border-active py-1.5 pr-3 font-semibold ${index === 1 || index === 3 ? 'hidden sm:table-cell' : ''}`}>{name}</th>)}</tr>
              </thead>
              <tbody>
                {composite.parts.map((p) => (
                  <tr key={p.grade_id} className="border-b border-dash-border-subtle last:border-0">
                    <td className="py-1.5 pr-3 font-mono text-xs">
                      <Link to={`/grades/${p.grade_id}`} data-testid="grade-part-link" className="text-dash-accent underline underline-offset-4">
                        {p.experiment_id}
                      </Link>
                    </td>
                    <td className="hidden py-1.5 pr-3 text-dash-text-secondary sm:table-cell">{roleLabel(p.role)}</td>
                    <td className="py-1.5 pr-3 tabular-nums text-dash-text">
                      {p.avg_score_pct == null ? '—' : p.avg_score_pct.toFixed(2)} over {p.graded_tasks} of {p.total_tasks} tasks
                    </td>
                    <td className="hidden py-1.5 pr-3 text-dash-text-secondary sm:table-cell">
                      {p.rows_used} used, {p.rows_superseded} replaced
                    </td>
                    <td className="py-1.5 text-xs">
                      {p.source_inference_repo_id && p.source_inference_revision ? (
                        <a
                          href={`https://huggingface.co/datasets/${p.source_inference_repo_id}/tree/${p.source_inference_revision}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-dash-accent underline underline-offset-4 inline-flex items-center gap-1 font-mono"
                        >
                          {p.source_inference_revision.slice(0, 8)} <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-dash-text">
            At the first attempt {fixed(fa.avg_score_pct)} ({fa.graded_tasks} of {fa.total_tasks} tasks with a score), with the retry {fixed(wr.avg_score_pct)} ({wr.graded_tasks} of {wr.total_tasks}).
            With 0 for every task without a score: {fixed(fa.avg_score_pct_fixed_denominator)}, then {fixed(wr.avg_score_pct_fixed_denominator)}.
          </p>
          <p className="text-dash-text-secondary">
            The {composite.superseded.rows} replaced results ({byPart}) stay unchanged on the pages of the parts. How the judge worked line by line is there too.
            {report?.meta.composition?.comparison && (
              <>
                {' '}
                The comparison with {shortPartId(report.meta.composition.comparison.with)} and the booked amounts are on
                the{' '}
                <Link
                  to={`/experiments/${report.short_id}`}
                  className="text-dash-accent underline underline-offset-4"
                  data-testid="grade-composition-experiment"
                >
                  {report.short_id} page
                </Link>
                .
              </>
            )}
            {composite.readout && (
              <>
                {' '}
                <a
                  href={`${REPO_BLOB_MAIN}/${composite.readout}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-dash-accent underline underline-offset-4"
                  data-testid="grade-composition-readout"
                >
                  The full report
                </a>
              </>
            )}
          </p>
    </div>
  )
}

function WowSection({ summary, read }: { summary: GradeSummaryV1; read: boolean }) {
  const wow = summary.wow
  // Where no line was marked by a fixed check, the split would only say the share of all lines once more.
  const fixed = (wow.item_counts?.precheck_items ?? 1) > 0
  return (
    <section>
      <h3 className="font-semibold text-dash-heading">The lines of the checklists</h3>
      <p className="mb-3 mt-1 text-[13px] text-dash-text-secondary">{read ? 'Only the tasks that the judge read are counted here, and of them only the lines that got a mark.' : 'Every task is counted here: a line that the judge did not read counts as not met.'}{!fixed && ` The judge marked ${wow.item_counts?.rubric_items?.toLocaleString('en-US')} lines.`} A line that was met only in part counts as not met, although it earned some of its points.</p>
      {fixed && (
        <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <RubricCoverageCard wow={wow} />
          <StructureVsReasoning wow={wow} />
        </div>
      )}
      {/*
        Below the headline cards, not among them. This rate reads "did the model
        meet the must-have requirements" and measures no such thing — the
        rubric's `required` field is null everywhere, so the grader substitutes
        score magnitude. Owner decision of 2026-09-03 took it out of the top row
        and out of every verdict; see
        `data/grades/_validation/REQUIRED_ITEM_DEFINITION.md`.
      */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <SectorHeatmap wow={wow} />
        <div className="space-y-4">
          <LineWorth wow={wow} />
          <HighMagnitudeItemCard wow={wow} />
        </div>
      </div>
      {/*
        Beside it, and for the same reason: it says what was graded, not how
        well. The model that listens for the judge is unsteady, so how much of
        this run's weight passed through it is something a reader of the score
        needs to be able to see.
        Always rendered — a run that recorded no route says so, which is the
        answer to the question, not the absence of one.
      */}
      <div className="mt-4">
        <RouteExposureCard composition={summary.route_composition} />
      </div>
    </section>
  )
}
