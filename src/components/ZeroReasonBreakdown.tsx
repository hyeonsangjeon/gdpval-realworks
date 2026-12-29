import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Gavel, FileWarning, Ban, PackageX, HelpCircle, ShieldQuestion } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import InfoTooltip from './common/InfoTooltip'
import type { SelectionOutcome, SelectionSummary, ZeroReason } from '../types/grade'

// A zero on this benchmark can mean two very different things, and until now
// the dashboard rendered both in the same red. Either a judge read the work and
// awarded nothing, or nothing gradeable ever reached a judge and the pipeline
// recorded the absence as a score. The first is a result. The second is a bug
// report wearing a result's clothing.
//
// A third case is not a zero at all: the selector refused to pick a primary
// deliverable and the task was dropped from the average. Those are kept in a
// separate block below, because folding them into the zero count would put a
// number on screen that contradicts the published zero_score right above it.
//
// This card restates no published figure. The headline average, the zero count
// and the error count all still come from the grade JSON untouched; this only
// says what they were made of.

interface ReasonStyle {
  icon: typeof Gavel
  accent: string
  bar: string
  blurb: string
}

const REASON_STYLES: Record<SelectionOutcome, ReasonStyle> = {
  content_zero: {
    icon: Gavel,
    accent: 'text-dash-bad',
    bar: 'bg-dash-bad',
    blurb: 'A judge read the deliverable and awarded no credit. This one is a verdict on the work.',
  },
  format_unmet: {
    icon: FileWarning,
    accent: 'text-dash-warn',
    bar: 'bg-dash-warn',
    blurb: 'Real files were produced, but none in the format our grader took from the task or its checklist, so there was no primary deliverable to grade.',
  },
  inference_failed: {
    icon: PackageX,
    accent: 'text-dash-warn',
    bar: 'bg-dash-warn',
    blurb: 'Inference never produced a file. Only the failed_to_generate placeholder reached grading.',
  },
  no_deliverable: {
    icon: Ban,
    accent: 'text-dash-warn',
    bar: 'bg-dash-warn',
    blurb: 'The run left no file of its own for these tasks. That can have many causes, such as a time limit or a broken connection to the service.',
  },
  unclassified: {
    icon: HelpCircle,
    accent: 'text-muted-foreground',
    bar: 'bg-muted-foreground',
    blurb: 'This task predates selection reporting, so the reason was never recorded.',
  },
  not_selected: {
    icon: ShieldQuestion,
    accent: 'text-dash-accent',
    bar: 'bg-dash-accent',
    blurb: 'Valid candidates existed, but the selector would not pick a primary one without guessing, so it declined rather than grade an arbitrary file.',
  },
  grading_error: {
    icon: HelpCircle,
    accent: 'text-dash-warn',
    bar: 'bg-dash-warn',
    blurb: 'Grading raised an error before a verdict was reached.',
  },
  // Never reaches this breakdown -- an absent score is not a zero, so it is not
  // in ZERO_OUTCOME_ORDER. Carried here because the map is total over the
  // union, and written out properly rather than blanked so that a future caller
  // that does render it says something true.
  score_not_recorded: {
    icon: HelpCircle,
    accent: 'text-dash-text-muted',
    bar: 'bg-dash-text-muted',
    blurb: 'This task carries no score at all, so nothing here says whether it was graded.',
  },
  scored: { icon: Gavel, accent: '', bar: '', blurb: '' },
}

// Which reasons landed a zero in the average, and which took the task out of it
// entirely. `error !== null` in the grade JSON is what excludes a task. When the
// task rows are at hand, each row's own flag decides (see splitByRows below).
// This list is only the fallback for a caller that passes no rows, and it is
// the one that used to decide alone.
const EXCLUDED_OUTCOMES: SelectionOutcome[] = ['not_selected', 'grading_error']

// Outcomes that name a zero (or a would-be zero) rather than a score. Mirrors
// ZERO_OUTCOME_ORDER in scripts/selection-outcome.mjs, in the same order.
const ZERO_OUTCOMES: SelectionOutcome[] = [
  'content_zero', 'format_unmet', 'inference_failed', 'no_deliverable', 'not_selected', 'unclassified',
]
// An error row can also land on these, which are not zero reasons: a grading
// error, or a row with no score at all. Listed after the zero reasons.
const EXCLUDED_ONLY_OUTCOMES: SelectionOutcome[] = ['grading_error', 'score_not_recorded']

// Mirrors OUTCOME_LABELS in scripts/selection-outcome.mjs, for the outcomes the
// aggregator leaves out of zero_reasons.
const OUTCOME_LABELS: Partial<Record<SelectionOutcome, string>> = {
  content_zero: 'Judged zero',
  inference_failed: 'Inference failed',
  format_unmet: 'Format not met',
  no_deliverable: 'No deliverable',
  not_selected: 'Not scored',
  grading_error: 'Grading error',
  score_not_recorded: 'Score not recorded',
  unclassified: 'Unclassified',
}

/** What a row needs for its own error flag to decide which block it is in. */
export interface BreakdownRow {
  outcome?: SelectionOutcome
  error: boolean
}

/**
 * Split by each row's `error` flag instead of by outcome name.
 *
 * The outcome name cannot say on its own whether a row is in the average: the
 * same outcome lands on both sides in different grade generations. A
 * no_deliverable row is a scored zero (error null) on exp003's regrades and an
 * excluded error row on every Sol card, where step 8's judged-only mean leaves
 * it out and only a fixed-denominator figure counts it as 0. Filing it under
 * "counts toward the average" there said the headline held zeros it does not.
 */
function splitByRows(rows: BreakdownRow[]) {
  const zero = new Map<SelectionOutcome, number>()
  const excluded = new Map<SelectionOutcome, number>()
  for (const row of rows) {
    const outcome = row.outcome
    if (!outcome || outcome === 'scored') continue
    if (row.error) excluded.set(outcome, (excluded.get(outcome) ?? 0) + 1)
    else if (ZERO_OUTCOMES.includes(outcome)) zero.set(outcome, (zero.get(outcome) ?? 0) + 1)
  }
  const reasons = (counts: Map<SelectionOutcome, number>, order: SelectionOutcome[]): ZeroReason[] =>
    order
      .filter((outcome) => (counts.get(outcome) ?? 0) > 0)
      .map((outcome) => ({
        outcome,
        label: OUTCOME_LABELS[outcome] ?? outcome,
        count: counts.get(outcome) ?? 0,
        reached_judge: outcome === 'content_zero',
      }))
  const zeroRows = reasons(zero, ZERO_OUTCOMES)
  return {
    zeroRows,
    excludedRows: reasons(excluded, [...ZERO_OUTCOMES, ...EXCLUDED_ONLY_OUTCOMES]),
    judged: zero.get('content_zero') ?? 0,
    unjudged: (zero.get('format_unmet') ?? 0) + (zero.get('inference_failed') ?? 0) + (zero.get('no_deliverable') ?? 0),
  }
}

function ReasonRow({ reason, denominator, runShortId }: { reason: ZeroReason; denominator: number; runShortId?: string }) {
  const style = REASON_STYLES[reason.outcome] ?? REASON_STYLES.unclassified
  const Icon = style.icon
  const share = denominator > 0 ? Math.min(100, (reason.count / denominator) * 100) : 0
  return (
    <div className="flex items-start gap-3">
      <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${style.accent}`} />
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-medium text-foreground">{reason.label}</span>
          <span className={`text-sm font-mono tabular-nums ${style.accent}`}>{reason.count}</span>
        </div>
        <div className="h-1.5 rounded-full bg-muted/40 mt-1.5 mb-1.5 overflow-hidden">
          <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${share}%` }} />
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {style.blurb}
          {reason.outcome === 'no_deliverable' && runShortId && (
            <> <Link to={`/experiments/${runShortId}`} className="underline underline-offset-2">The page of the run</Link> has the reasons it recorded.</>
          )}
        </p>
      </div>
    </div>
  )
}

export default function ZeroReasonBreakdown({
  selection,
  tasks,
  runShortId,
  delay = 0,
}: {
  selection?: SelectionSummary
  /** The grade's task rows. When they carry outcomes, each row's error flag decides its block. */
  tasks?: BreakdownRow[]
  /** The run on this site that the grade belongs to, when it has a page. */
  runShortId?: string
  delay?: number
}) {
  // Grades written before the selector recorded its reasoning carry no
  // metadata to decompose. Rendering an empty or guessed breakdown for them
  // would put invented structure on old experiments, so the card stays away.
  if (!selection?.covered) return null

  const reasons = selection.zero_reasons ?? []
  const rows = (tasks ?? []).filter((t) => t.outcome)
  const byRows = rows.length > 0 ? splitByRows(rows) : null
  if (!byRows && reasons.length === 0) return null

  const zeroRows = byRows ? byRows.zeroRows : reasons.filter((r) => !EXCLUDED_OUTCOMES.includes(r.outcome))
  const excludedRows = byRows ? byRows.excludedRows : reasons.filter((r) => EXCLUDED_OUTCOMES.includes(r.outcome))

  const zeroTotal = zeroRows.reduce((acc, r) => acc + r.count, 0)
  const excludedTotal = excludedRows.reduce((acc, r) => acc + r.count, 0)
  if (zeroTotal === 0 && excludedTotal === 0) return null

  // judged + unjudged are the zeros whose cause the selector recorded. An
  // `unclassified` zero on a partially-covered grade is deliberately outside
  // both, so the sentence below never claims to know what it does not. From
  // rows, both count only zeros that are in the average.
  const judged = byRows ? byRows.judged : selection.judged_zero
  const unjudged = byRows ? byRows.unjudged : selection.unjudged_zero
  const accounted = judged + unjudged
  const barDenominator = Math.max(zeroTotal, excludedTotal, 1)

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="mb-8"
    >
      <Card className="bg-card/50 backdrop-blur border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Gavel className="h-5 w-5 text-primary" />
            Where the unscored tasks went
            <InfoTooltip
              content="Derived from the selector metadata the grader already writes. It explains the published zero and error counts; it does not change them."
              position="top"
            />
          </CardTitle>
          {accounted > 0 && (
            <p className="text-sm text-muted-foreground mt-1">
              {judged === 0 ? (
                <>
                  None of the <strong className="text-foreground">{accounted}</strong> zeros here is a
                  judge&rsquo;s verdict &mdash; in every one, no gradeable deliverable reached a judge.
                </>
              ) : (
                <>
                  <strong className="text-foreground">{judged}</strong> of{' '}
                  <strong className="text-foreground">{accounted}</strong>{' '}
                  {accounted === 1 ? 'zero' : 'zeros'} {judged === 1 ? 'is' : 'are'} a
                  judge&rsquo;s verdict on the work. The other{' '}
                  <strong className="text-foreground">{unjudged}</strong> never had a
                  deliverable in front of one.
                </>
              )}
            </p>
          )}
        </CardHeader>
        <CardContent>
          {zeroRows.length > 0 && (
            <>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Scored zero &mdash; counts toward the average
              </h4>
              <div className="space-y-3" data-testid="zero-reasons-counted">
                {zeroRows.map((reason) => (
                  <ReasonRow runShortId={runShortId} key={reason.outcome} reason={reason} denominator={barDenominator} />
                ))}
              </div>
            </>
          )}

          {excludedRows.length > 0 && (
            <>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mt-6 mb-3 pt-5 border-t border-border/60">
                Excluded from the average &mdash; not scored at all
              </h4>
              <div className="space-y-3" data-testid="zero-reasons-excluded">
                {excludedRows.map((reason) => (
                  <ReasonRow runShortId={runShortId} key={reason.outcome} reason={reason} denominator={barDenominator} />
                ))}
              </div>
            </>
          )}

          {(unjudged > 0 || excludedTotal > 0) && (
            <p className="text-xs text-muted-foreground leading-relaxed mt-5 pt-4 border-t border-border/60" data-testid="zero-reasons-footnote">
              {unjudged > 0 && (
                <>
                  <strong className="text-foreground">{unjudged}</strong>{' '}
                  {unjudged === 1 ? 'task counts' : 'tasks count'} toward the headline average as a
                  zero without a judge having assessed anything.{' '}
                </>
              )}
              {excludedTotal > 0 && (
                unjudged > 0 ? (
                  <>
                    A further <strong className="text-foreground">{excludedTotal}</strong>{' '}
                    {excludedTotal === 1 ? 'is' : 'are'} left out of the average entirely.{' '}
                  </>
                ) : (
                  <>
                    <strong className="text-foreground">{excludedTotal}</strong>{' '}
                    {excludedTotal === 1 ? 'task is' : 'tasks are'} left out of the average entirely.{' '}
                  </>
                )
              )}
              Reading the score as a measure of the model alone overstates what the number covers.
            </p>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}
