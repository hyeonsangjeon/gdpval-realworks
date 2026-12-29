import { useState, useMemo } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Award,
  Target,
  XCircle,
  BarChart3,
  AlertCircle,
  Filter,
  ExternalLink,
  HelpCircle,
  BookOpen,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  ShieldAlert,
  Info,
  EyeOff,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
} from 'recharts'
import Header from '../components/Header'
import ZeroReasonBreakdown from '../components/ZeroReasonBreakdown'
import ComposedReading from '../components/ComposedReading'
import { useGrades, TaskGrade } from '../hooks/useGrades'
import { useGradeDetail } from '../hooks/useGradeDetail'
import { useReports } from '../hooks/useReports'
import type { CompositeGrade } from '../hooks/useGrades'
import { composedEntryOfGradeId } from '../lib/officialExperimentScope.js'
import { derivedSourceFor, hiddenGradeReason, successorGradeFor } from '../lib/officialFilter'
import { REPO_BLOB_MAIN, roleLabel, shortPartId } from '../lib/composedReport'
import type { GradeSummaryV1, TaskGradeV1, SelectionOutcome } from '../types/grade'
import {
  RubricCoverageCard,
  HighMagnitudeItemCard,
  RouteExposureCard,
  StructureVsReasoning,
  SectorHeatmap,
  ScoreDensityHistogram,
  RubricSeverityCurve,
  HealthStrip,
} from '../components/wow'
import { readGraderConsistency } from '../components/grades/consistencyReading'
import InfoTooltip from '../components/common/InfoTooltip'
import AnswerKeyNote, { AnswerKeyMark } from '../components/AnswerKeyNote'
import { JUDGE_IS_SOLVER, tooltipTexts } from '../data/tooltipTexts'
import {
  NEAR_PERFECT_DEF,
  NEAR_PERFECT_LABEL,
  NEAR_PERFECT_MIN_PCT,
  NEAR_PERFECT_SHORT,
  NEAR_ZERO_DEF,
  NEAR_ZERO_LABEL,
  NEAR_ZERO_MAX_PCT,
  NEAR_ZERO_SHORT,
  PARTIAL_DEF,
  formatTaskScorePct,
} from '../data/scoreBands'
import {
  GHCP_ROUTE_PROVENANCE_HEADLINE,
  routeProvenanceNotice,
} from '../lib/gradeProvenance.js'
import { formatTrialScore, trialScoreTitle } from '../lib/trialScore.js'
import { scoreRange } from '../lib/scoreRange'

type TaskFilter =
  | 'all'
  | 'perfect'
  | 'partial'
  | 'zero'
  | 'error'
  | 'inconsistent'
  | 'calibrated'
  | 'overconfident'
  | 'underconfident'

const NO_SCORE_DEF =
  'Tasks without a score: the run left no file, our grader could not tell which file was the answer, or it stopped with an error. They are left out of the average.'

const TERM_DEFINITIONS: Record<string, string> = {
  graded: 'Tasks that received a score — excludes any that errored out.',
  perfect: NEAR_PERFECT_DEF,
  partial: PARTIAL_DEF,
  zero: NEAR_ZERO_DEF,
  error: NO_SCORE_DEF,
  errors: NO_SCORE_DEF,
  inconsistent: 'Multiple graders scored the same task differently.',
  disagreement: 'Multiple graders scored the same task differently — indicates ambiguous rubric or borderline output.',
  calibrated: 'Tasks where |Rubric − Self-QA| ≤ 10pp. Model self-assessment matches external rubric.',
  overconfident: 'Tasks where Rubric − Self-QA < −10pp. Model rated itself higher than rubric. Risk signal.',
  underconfident: 'Tasks where Rubric − Self-QA > +10pp. Model underestimated its own work.',
}

const FILTER_LABELS: Record<Exclude<TaskFilter, 'all'>, string> = {
  perfect: NEAR_PERFECT_SHORT,
  partial: 'Partial',
  zero: NEAR_ZERO_SHORT,
  error: 'No score',
  inconsistent: 'Inconsistent',
  calibrated: 'Calibrated',
  overconfident: 'Overconfident',
  underconfident: 'Underconfident',
}

// Compute Δ = Rubric% − SelfQA%. Returns null if any input is missing.
function computeDelta(qa_score: number | null | undefined, avg_score: number | null | undefined): number | null {
  if (qa_score == null || avg_score == null) return null
  return (avg_score * 100) - (qa_score * 10)
}

function gapStyle(delta: number | null): { className: string; severe: boolean } {
  if (delta == null) return { className: 'text-muted-foreground', severe: false }
  const abs = Math.abs(delta)
  if (abs <= 10) return { className: 'text-muted-foreground bg-muted/30', severe: false }
  if (abs <= 30) return { className: 'text-dash-warn bg-dash-warn/10', severe: false }
  return { className: 'text-dash-bad bg-dash-bad/10', severe: true }
}

function calibStatus(delta: number | null): {
  icon: typeof Target | null
  label: string
  className: string
} {
  if (delta == null) return { icon: null, label: '—', className: 'text-muted-foreground' }
  if (Math.abs(delta) <= 10) return { icon: Target, label: 'Aligned', className: 'text-muted-foreground' }
  if (delta < -10) return { icon: TrendingDown, label: 'Over', className: 'text-dash-bad' }
  return { icon: TrendingUp, label: 'Under', className: 'text-dash-warn' }
}

function TermTooltip({ term, definition, className }: { term: string; definition?: string; className?: string }) {
  const def = definition ?? TERM_DEFINITIONS[term.toLowerCase()] ?? ''
  return (
    <span className={`relative inline-flex items-center gap-0.5 group cursor-help ${className ?? 'text-xs text-muted-foreground'}`}>
      <span>{term}</span>
      <HelpCircle className="h-3 w-3 text-muted-foreground flex-shrink-0" />
      <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-56 rounded-md bg-popover border border-border text-xs text-popover-foreground px-2.5 py-2 opacity-0 group-hover:opacity-100 transition-opacity shadow-md text-center leading-relaxed whitespace-normal font-normal">
        {def}
      </span>
    </span>
  )
}

function GradeDetail() {
  const { gradeId } = useParams()
  const { grades, loading, error: gradesError } = useGrades()
  // The index says whether the grade exists; its own file carries the item
  // rows (`tasks_v1`) the index leaves out. Asking the index first keeps "not
  // found" meaning what it meant before: no such grade on this dashboard.
  const indexed = grades.some((g) => g.id === gradeId)
  const detail = useGradeDetail(indexed ? gradeId : undefined)
  const grade = detail.status === 'ready' ? detail.grade : undefined
  const [taskFilter, setTaskFilter] = useState<TaskFilter>('all')
  const provenanceNotice = grade
    ? routeProvenanceNotice(
        grade.source_azure_ai_provenance_status,
        grade.experiment_id,
      )
    : null

  // Score distribution data for bar chart
  const scoreDistribution = useMemo(() => {
    if (!grade) return []
    // Bucket keys stay the four OpenAI score levels; only the labels below say
    // what the two end buckets actually hold. `avg_score` is snapped at the
    // band boundaries, so `pct === 0` is every task at or under NEAR_ZERO_MAX_PCT
    // and `pct === 100` is every task at or over NEAR_PERFECT_MIN_PCT — neither
    // end is the exact figure its old label claimed.
    const buckets: Record<string, number> = {
      '0%': 0,
      '33%': 0,
      '67%': 0,
      '100%': 0,
    }
    grade.tasks.forEach((t) => {
      if (t.error || t.avg_score === null) return
      const pct = t.avg_score * 100
      if (pct === 0) buckets['0%']++
      else if (pct <= 40) buckets['33%']++
      else if (pct < 100) buckets['67%']++
      else buckets['100%']++
    })
    return [
      { label: `≤${NEAR_ZERO_MAX_PCT}%`, count: buckets['0%'], color: 'hsl(var(--dash-bad))' },
      { label: '~33%', count: buckets['33%'], color: 'hsl(var(--dash-warn))' },
      { label: '~67%', count: buckets['67%'], color: 'hsl(var(--dash-warn))' },
      { label: `≥${NEAR_PERFECT_MIN_PCT}%`, count: buckets['100%'], color: 'hsl(var(--dash-good))' },
    ]
  }, [grade])

  // Pie chart data
  const pieData = useMemo(() => {
    if (!grade) return []
    const s = grade.summary
    return [
      { name: NEAR_PERFECT_SHORT, value: s.perfect_score, fill: 'hsl(var(--dash-good))' },
      { name: 'Partial', value: s.partial_score, fill: 'hsl(var(--dash-warn))' },
      { name: NEAR_ZERO_SHORT, value: s.zero_score, fill: 'hsl(var(--dash-bad))' },
      { name: 'No score', value: s.error_tasks, fill: 'hsl(var(--dash-text-muted))' },
    ].filter((d) => d.value > 0)
  }, [grade])

  // Grader consistency. Read over the tasks that actually carried more than one
  // score — a task judged once is neither agreement nor disagreement, and the
  // denominator is never substituted. See components/grades/consistencyReading.
  const consistency = useMemo(() => readGraderConsistency(grade?.tasks), [grade])

  // Filtered tasks
  const filteredTasks = useMemo(() => {
    if (!grade) return []
    return grade.tasks.filter((t: TaskGrade) => {
      switch (taskFilter) {
        case 'perfect':
          return !t.error && t.avg_score === 1
        case 'partial':
          return !t.error && t.avg_score !== null && t.avg_score > 0 && t.avg_score < 1
        case 'zero':
          return !t.error && t.avg_score === 0
        case 'error':
          return t.error
        case 'inconsistent':
          return !t.error && t.scores.length > 1 && new Set(t.scores).size > 1
        case 'calibrated': {
          const delta = computeDelta(t.qa_score, t.avg_score)
          return delta != null && Math.abs(delta) <= 10
        }
        case 'overconfident': {
          const delta = computeDelta(t.qa_score, t.avg_score)
          return delta != null && delta < -10
        }
        case 'underconfident': {
          const delta = computeDelta(t.qa_score, t.avg_score)
          return delta != null && delta > 10
        }
        default:
          return true
      }
    })
  }, [grade, taskFilter])

  if (loading || (indexed && (detail.status === 'idle' || detail.status === 'loading'))) {
    return (
      <motion.div
        className="min-h-screen bg-background"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <Header />
        <div className="container mx-auto px-4 py-8 text-center text-muted-foreground">Loading...</div>
      </motion.div>
    )
  }

  if (detail.status === 'error' || gradesError !== null) {
    return (
      <motion.div
        className="min-h-screen bg-background"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <Header />
        <div className="container mx-auto px-4 py-8">
          <Link to="/?tab=grading" className="text-primary hover:underline inline-flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            All gradings
          </Link>
          <p className="mt-8 text-muted-foreground" data-testid="grade-load-error">
            Could not load this grade&apos;s data. Reload the page to try again.
          </p>
        </div>
      </motion.div>
    )
  }

  if (!grade) {
    return (
      <motion.div
        className="min-h-screen bg-background"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <Header />
        <div className="container mx-auto px-4 py-8">
          <Link to="/?tab=grading" className="text-primary hover:underline inline-flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            All gradings
          </Link>
          <p className="mt-8 text-muted-foreground">Grade result not found</p>
        </div>
      </motion.div>
    )
  }

  const s = grade.summary
  const range = scoreRange(s)
  // A composed card (several published grade files read as one) and a part of
  // one: each says what it is, and links the other.
  const composite = grade.composite
  const owner = composedEntryOfGradeId(grade.id)
  // Why the Grading Analysis tab leaves this grade out. The demo and
  // composed-part cases already have their own banners above and below.
  const hiddenReason = hiddenGradeReason(grade)
  const successor = hiddenReason === 'superseded' ? successorGradeFor(grade, grades) : undefined
  const derivedSource = hiddenReason === 'derived' ? derivedSourceFor(grade, grades) : undefined
  const selection = grade.summary_v1?.selection ?? composite?.selection
  // Why the unevaluated tasks are unevaluated, from each error row's outcome.
  // Null unless every error row names one, so the sentence never claims a
  // cause for a task whose record does not give it.
  const errorCauses = errorCausesOf(grade.tasks, s.error_tasks)

  // `inconsistent_grades` is documented by the producer as "Always 0 for
  // single-judge runs". A run where nothing was compared has no disagreement
  // count to show — the 0 is the absence of a comparison, not a finding of
  // none. Shown when a comparison happened, or when the count is positive and
  // therefore claims one did.
  const inconsistentIsRecorded =
    consistency.standing === 'measured' || s.inconsistent_grades > 0

  return (
    <motion.div
      className="min-h-screen bg-background"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Header />

      <div className="container mx-auto px-4 py-8">
        {/* Back Button */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Link
            to="/?tab=grading"
            className="text-primary hover:underline inline-flex items-center gap-2 mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            All gradings
          </Link>
        </motion.div>

        {/* Title + Dummy Banner */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="mb-6 md:mb-8"
        >
          {grade.grade_status === 'legacy_dummy' && (
            <div className="mb-3 inline-flex items-center gap-2 bg-dash-text-muted/10 text-dash-text-muted border border-dash-text-muted/30 px-3 py-1.5 rounded-md text-sm font-medium">
              <BookOpen className="h-4 w-4" />
              Legacy demo grades — this card shows demonstration data, not a real LLM-judge run.
            </div>
          )}
          {hiddenReason && hiddenReason !== 'demo' && hiddenReason !== 'composed_part' && (
            <div
              className="mb-3 flex items-start gap-2 bg-dash-text-muted/10 text-dash-text-muted border border-dash-text-muted/30 px-3 py-1.5 rounded-md text-sm"
              data-testid="grade-hidden-reason"
              data-reason={hiddenReason}
            >
              <EyeOff className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>
                <span className="font-semibold">Not on the Grading page.</span>{' '}
                {hiddenReason === 'superseded' && (successor ? (
                  <>
                    A later grade of the same run, with the same judge and rubric, replaced this one:{' '}
                    <Link to={`/grades/${successor.id}`} className="underline font-mono break-all">{successor.id}</Link>.
                  </>
                ) : (
                  <>A later grade replaced this one. It stays here as a record.</>
                ))}
                {hiddenReason === 'partial' && (
                  <>
                    This grade covers {grade.coverage?.grade_tasks ?? grade.tasks.length} of{' '}
                    {grade.coverage?.corpus_tasks ?? '?'} tasks, so it is a partial run, not a result.
                  </>
                )}
                {hiddenReason === 'derived' && (
                  <>
                    This grade was recomputed from{' '}
                    {derivedSource ? (
                      <Link to={`/grades/${derivedSource.id}`} className="underline font-mono break-all">{derivedSource.id}</Link>
                    ) : (
                      'an earlier grade'
                    )}{' '}
                    without new judge calls. Its judge-call and cost figures are that grade's, not its own.
                  </>
                )}
                {hiddenReason === 'legacy' && (
                  <>An early exp003 grade under the old file naming, kept as a record.</>
                )}
                {hiddenReason === 'smoke' && <>A smoke test, not a result.</>}
                {hiddenReason === 'diagnostic' && <>A diagnostic run, not a result.</>}
              </span>
            </div>
          )}
          {provenanceNotice?.kind === 'ghcp-route' && (
            <div className="mb-3 flex items-start gap-2 bg-dash-accent/10 text-dash-accent border border-dash-accent/30 px-3 py-1.5 rounded-md text-sm font-medium">
              <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>
                <span className="font-bold">{GHCP_ROUTE_PROVENANCE_HEADLINE}</span>{' '}
                {provenanceNotice.description}
              </span>
            </div>
          )}
          {provenanceNotice?.kind === 'unverified' && (
            <div className="mb-3 flex items-start gap-2 bg-dash-warn/10 text-dash-warn border border-dash-warn/30 px-3 py-1.5 rounded-md text-sm font-medium">
              <ShieldAlert className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>{provenanceNotice.description}</span>
            </div>
          )}
          <AnswerKeyNote experimentId={grade.experiment_id} />
          <div className="flex flex-wrap items-center gap-3 mb-1">
            <h1 className="text-2xl md:text-4xl font-bold text-foreground">
              {grade.label}
            </h1>
            {grade.experiment_type === 'ab' && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-dash-accent/10 text-dash-accent border border-dash-accent/30">
                A/B Test
              </span>
            )}
          </div>
          <p className="text-base text-muted-foreground mb-2">Grading Results</p>
          <div className="flex flex-col gap-1 text-sm mt-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Inference
              </span>
              {grade.inference_model ? (
                <span className="px-2 py-0.5 rounded bg-foreground/5 border border-border font-mono text-xs text-foreground">
                  {grade.inference_model}
                </span>
              ) : (
                <span className="font-mono text-xs italic text-dash-warn">unknown</span>
              )}
              <span className="text-muted-foreground">· {s.total_tasks} tasks</span>
              {grade.dataset_url && (
                <a
                  href={grade.dataset_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline inline-flex items-center gap-1"
                >
                  HuggingFace <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                Graded by
              </span>
              {grade.judge_model ? (
                <span className="px-2 py-0.5 rounded bg-dash-accent/10 border border-dash-accent/30 font-mono text-xs text-dash-accent">
                  {grade.judge_model}
                </span>
              ) : (
                <span className="font-mono text-xs italic text-muted-foreground">— (legacy)</span>
              )}
              {grade.judge_model && grade.judge_model === grade.inference_model && (
                <span className="text-xs text-muted-foreground" data-testid="judge-is-solver">{JUDGE_IS_SOLVER}</span>
              )}
              <InfoTooltip content={tooltipTexts.grading.judgeVsInference} />
            </div>
            {grade.run_short_id && (
              <Link
                to={`/experiments/${grade.run_short_id}`}
                className="text-primary hover:underline inline-flex items-center gap-1 w-fit"
                data-testid="grade-to-run"
              >
                How the run was made: {grade.run_short_id}
              </Link>
            )}
          </div>
          {owner && (
            <div
              className="mt-3 inline-flex flex-wrap items-center gap-1 bg-dash-accent/10 text-dash-accent border border-dash-accent/30 px-3 py-1.5 rounded-md text-sm"
              data-testid="grade-part-of"
            >
              This grading is one part of <Link to={`/grades/${owner}`} className="underline font-mono">{owner}</Link> —
              see that card for the 220-task score.
            </div>
          )}
        </motion.div>

        {composite && <CompositeGradePanel composite={composite} experimentId={grade.experiment_id} />}

        {/* Overview Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.15 }}
          className="mb-8"
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <OverviewStat
              icon={Target}
              label="Average Score"
              tooltip="Average over the tasks that have a score. Tasks without one are left out, so read it with the number of tasks it covers. A ± says how far the average could move with other tasks of this kind (95%), in points. It does not cover mistakes of the judge."
              value={s.avg_score_pct == null ? '—' : `${s.avg_score_pct.toFixed(2)}%`}
              sub={[range?.isRange && range.text, `${s.graded_tasks} of ${s.total_tasks} tasks`].filter(Boolean).join(' · ')}
              color="text-dash-accent"
              bg="bg-dash-accent/10"
            />
            <OverviewStat
              icon={Award}
              label={NEAR_PERFECT_LABEL}
              tooltip={TERM_DEFINITIONS.perfect}
              value={String(s.perfect_score)}
              sub={`${((s.perfect_score / s.total_tasks) * 100).toFixed(1)}%`}
              color="text-dash-good"
              bg="bg-dash-good/10"
            />
            <OverviewStat
              icon={XCircle}
              label={NEAR_ZERO_LABEL}
              tooltip={TERM_DEFINITIONS.zero}
              value={String(s.zero_score)}
              sub={`${((s.zero_score / s.total_tasks) * 100).toFixed(1)}%`}
              color="text-dash-bad"
              bg="bg-dash-bad/10"
            />
            <OverviewStat
              icon={AlertCircle}
              label="Inconsistent"
              tooltip={TERM_DEFINITIONS.inconsistent}
              value={inconsistentIsRecorded ? String(s.inconsistent_grades) : '—'}
              sub={
                inconsistentIsRecorded
                  ? `${((s.inconsistent_grades / s.total_tasks) * 100).toFixed(1)}%`
                  : 'not recorded'
              }
              color="text-dash-accent"
              bg="bg-dash-accent/10"
            />
          </div>
        </motion.div>

        {/* ── HealthStrip: item-level judge run-quality diagnostics ── */}
        {grade.schema_version != null && grade.summary_v1 ? (
          <HealthStrip summaryV1={grade.summary_v1} delay={0.2} />
        ) : null}

        {/* ── WOW: Item-level Rubric Insights ── */}
        {grade.schema_version != null && grade.summary_v1 ? (
          <WowSection summary={grade.summary_v1} tasksV1={grade.tasks_v1 ?? []} />
        ) : null}

        {/* Score Distribution + Pie — side by side */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Score Distribution Bar Chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.2 }}
          >
            <Card className="bg-card/50 backdrop-blur border-border h-full">
              <CardHeader>
                <CardTitle className="text-lg">Score Distribution</CardTitle>
                <p className="text-sm text-muted-foreground">Tasks grouped by average score</p>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={scoreDistribution} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="label"
                      stroke="hsl(var(--muted-foreground))"
                      tick={{ fill: 'hsl(var(--foreground))' }}
                    />
                    <YAxis
                      stroke="hsl(var(--muted-foreground))"
                      tick={{ fill: 'hsl(var(--muted-foreground))' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                      }}
                      labelStyle={{ color: 'hsl(var(--foreground))' }}
                      cursor={{ fill: 'hsl(var(--muted))' }}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {scoreDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>

          {/* Grader Consistency — VS style */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.25 }}
          >
            <Card className="bg-card/50 backdrop-blur border-border h-full">
              <CardHeader>
                <CardTitle className="text-lg">Grader Consistency</CardTitle>
                <p className="text-sm text-muted-foreground">Agreement across multiple graders</p>
              </CardHeader>
              <CardContent>
                {consistency.standing === 'measured' &&
                consistency.agreeFraction !== null &&
                consistency.disagreeFraction !== null ? (
                  <>
                    <div className="flex items-center justify-center gap-4 md:gap-8">
                      {/* Agree side */}
                      <div className="text-center flex-1">
                        <motion.p
                          className="text-4xl font-bold text-dash-good"
                          initial={{ opacity: 0, scale: 0.5 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.5, delay: 0.3 }}
                        >
                          {consistency.agree}
                        </motion.p>
                        <p className="text-sm text-muted-foreground mt-1">Agree</p>
                        <p className="text-xs text-muted-foreground">({consistency.agreeValue})</p>
                      </div>

                      {/* VS badge */}
                      <motion.div
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.3, delay: 0.35 }}
                        className="bg-primary text-primary-foreground rounded-full w-10 h-10 flex items-center justify-center font-bold text-xs shadow-lg flex-shrink-0"
                      >
                        VS
                      </motion.div>

                      {/* Disagree side */}
                      <div className="text-center flex-1">
                        <motion.p
                          className="text-4xl font-bold text-dash-warn"
                          initial={{ opacity: 0, scale: 0.5 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.5, delay: 0.4 }}
                        >
                          {consistency.disagree}
                        </motion.p>
                        <p className="text-sm text-muted-foreground mt-1">Disagree</p>
                        <p className="text-xs text-muted-foreground">({consistency.disagreeValue})</p>
                      </div>
                    </div>

                    {/* Consistency bar */}
                    <div className="mt-6">
                      <div className="flex h-3 w-full rounded-full overflow-hidden bg-muted">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${consistency.agreeFraction * 100}%` }}
                          transition={{ duration: 0.8, ease: 'easeOut', delay: 0.3 }}
                          className="bg-dash-good h-full"
                        />
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${consistency.disagreeFraction * 100}%` }}
                          transition={{ duration: 0.8, ease: 'easeOut', delay: 0.4 }}
                          className="bg-dash-warn h-full"
                        />
                      </div>
                      <p className="text-xs text-muted-foreground mt-2 text-center">
                        {consistency.caveat ??
                          `Over the ${consistency.compared} task${consistency.compared === 1 ? '' : 's'} judged more than once.`}
                      </p>
                    </div>
                  </>
                ) : (
                  /* Nothing was compared, so there is no agreement rate to print.
                     A task judged once is not a task its graders agreed on. */
                  <div className="flex flex-col items-center justify-center text-center py-6">
                    <p className="text-4xl font-bold text-muted-foreground">—</p>
                    <p className="text-sm text-muted-foreground mt-1">Not recorded</p>
                    <p className="text-xs text-muted-foreground mt-3 max-w-xs">
                      {consistency.caveat ??
                        'Not recorded: agreement between graders was not measured on this run.'}
                    </p>
                  </div>
                )}

                {/* Pie chart */}
                <div className="mt-6 flex justify-center">
                  <ResponsiveContainer width={160} height={160}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={70}
                        paddingAngle={2}
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`pie-${index}`} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground mt-2">
                  {pieData.map((d) => (
                    <div key={d.name} className="flex items-center gap-1">
                      <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: d.fill }} />
                      <span>{d.name} {d.value}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Analysis placeholder */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 }}
          className="mb-8"
        >
          <Card className="bg-gradient-to-br from-card/50 to-card/30 backdrop-blur border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-foreground leading-relaxed">
                Out of <strong>{s.graded_tasks}</strong> evaluated tasks,{' '}
                <strong className="text-dash-good">{s.perfect_score}</strong> scored {NEAR_PERFECT_MIN_PCT}% or above,{' '}
                <strong className="text-dash-warn">{s.partial_score}</strong> received partial credit,
                and <strong className="text-dash-bad">{s.zero_score}</strong> scored {NEAR_ZERO_MAX_PCT}% or below.
                {s.error_tasks > 0 && (
                  <> <strong className="text-dash-warn">{s.error_tasks}</strong> task{s.error_tasks > 1 ? 's' : ''} could not be evaluated
                    {/* "could not be evaluated" reads as a model failure unless
                        the cause is named. When the selector recorded one, say it --
                        but only for the tasks it is the cause of. Put on every error
                        task, it told exp035 and exp042 that tasks which left no file
                        had deliverables the selector could not choose between. */}
                    <span data-testid="grade-error-causes">
                    {selection?.covered
                      && (selection.outcomes?.not_selected ?? 0) > 0
                      && selection.outcomes.not_selected === s.error_tasks
                      ? <> &mdash; the deliverables exist, but the selector could not choose a primary one without guessing, so {s.error_tasks > 1 ? 'they are' : 'it is'} excluded from the average rather than scored zero.</>
                      : selection?.covered && errorCauses
                        ? <> &mdash; {errorCauses}. {s.error_tasks > 1 ? 'They are' : 'It is'} excluded from the average rather than scored zero
                          {composite?.with_retry.avg_score_pct_fixed_denominator != null && (
                            <>; only the {composite.with_retry.total_tasks}-task fixed average in the composition panel above counts {s.error_tasks > 1 ? 'them' : 'it'} as 0</>
                          )}.</>
                        : <>.</>}
                    </span>
                  </>
                )}
                {s.avg_score_pct == null
                  ? <> No headline score is available.</>
                  : <> The average score was <strong>{s.avg_score_pct.toFixed(2)}%</strong>
                    {range?.isRange && <> ({range.text} points, a 95% range)</>}.</>}
                {s.inconsistent_grades > 0 && (
                  <> Graders disagreed on <strong className="text-dash-accent">{s.inconsistent_grades}</strong> task{s.inconsistent_grades > 1 ? 's' : ''}.</>
                )}
              </p>
              {/*
                The same caveat the task table carries, said once for the run.
                The banner under the table is per-task and shows fifty rows at
                most; nothing until now told a reader what the *headline* — the
                one number an experiment is remembered by — owed to rubric its
                judge never read. Absent on a run that read everything, so this
                appears only where it is true.

                Both percentages printed here are means over the task rows, and
                that is deliberate. Neither is the published headline above:
                pairing a full-denominator mean with the published figure would
                add a second, unrelated defect into this one and can flip the
                sign of the answer on real files. When the headline and its own
                rows disagree, the sentence after says so rather than leaving a
                reader to reconcile three numbers alone.
              */}
              {(() => {
                const lift = s.score_exclusion_lift
                if (!lift) return null
                const support = s.headline_support
                // Kept as the number rather than a flag: a boolean would need a
                // non-null assertion at the point of use, and asserting a value
                // is present is exactly the habit that puts a stray "0.00
                // points" on screen when it is not.
                const headlineDelta = support?.supported === false
                  && typeof support.delta_pct === 'number'
                  ? support.delta_pct
                  : null
                return (
                  <p className="text-sm text-muted-foreground leading-relaxed mt-3">
                    <strong className="text-foreground">Part of that average is rubric nobody read.</strong>{' '}
                    The judge failed to read <strong>{lift.excluded_items}</strong> rubric
                    item{lift.excluded_items > 1 ? 's' : ''} across{' '}
                    <strong>{lift.tasks_affected}</strong> of the{' '}
                    {lift.tasks_counted} scored task{lift.tasks_counted > 1 ? 's' : ''},
                    worth {lift.excluded_max} points of rubric, and those items left the
                    denominator along with the numerator. Averaging the task rows as
                    published gives <strong>{lift.avg_score_pct_from_rows}%</strong>;
                    scoring the same tasks out of their whole rubrics gives{' '}
                    <strong>{lift.avg_score_pct_full_denominator}%</strong>. The
                    difference — <strong className="text-dash-warn">{lift.lift_pct.toFixed(2)} points</strong>{' '}
                    — is what unread rubric adds to this run&apos;s average, and the
                    truth is between the two.
                    {headlineDelta !== null && (
                      <> Neither figure is the headline above: this run publishes an
                        average {Math.abs(headlineDelta).toFixed(2)} points{' '}
                        {headlineDelta < 0 ? 'below' : 'above'} the mean of its own
                        rows, which is a separate problem pulling the other way. The two
                        gaps are reported apart because adding them would describe
                        neither.</>
                    )}
                  </p>
                )
              })()}
            </CardContent>
          </Card>
        </motion.div>

        {/* What the zeros were actually made of. Renders only when the grade
            carries selector metadata, so older experiments are untouched. */}
        <ZeroReasonBreakdown selection={selection} tasks={grade.tasks} runShortId={grade.run_short_id} delay={0.32} />

        {/* Task Details Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.35 }}
        >
          <Card className="bg-card/50 backdrop-blur border-border">
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle>Task Details</CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Showing {filteredTasks.length} of {grade.tasks.length} tasks
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Filter className="h-4 w-4 text-muted-foreground" />
                  {(['all', 'perfect', 'partial', 'zero', 'error', 'inconsistent', 'calibrated', 'overconfident', 'underconfident'] as TaskFilter[]).map((f, idx) => (
                    <span key={f} className="inline-flex items-center">
                      {idx === 6 && (
                        <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
                      )}
                      <button
                        onClick={() => setTaskFilter(f)}
                        className={`relative group px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                          taskFilter === f
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-muted-foreground hover:bg-muted/80'
                        }`}
                      >
                        {f === 'all' ? 'All' : FILTER_LABELS[f]}
                        {f !== 'all' && (
                          <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-52 rounded-md bg-popover border border-border text-xs text-popover-foreground px-2.5 py-2 opacity-0 group-hover:opacity-100 transition-opacity shadow-md text-center leading-relaxed whitespace-normal font-normal">
                            {TERM_DEFINITIONS[f]}
                          </span>
                        )}
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/*
                Only appears when a task in this run actually shows two
                numbers, so a run whose grading read every rubric item is not
                told about a problem it does not have. It stands above the
                table: below 220 rows nobody would meet it.
              */}
              {(() => {
                const affected = grade.tasks.filter((t: TaskGrade) => t.score_exclusion)
                if (affected.length === 0) return null
                const worst = affected.reduce((acc: number, t: TaskGrade) => {
                  const ex = t.score_exclusion
                  if (!ex) return acc
                  return Math.max(acc, ex.pct_published - ex.pct_full_denominator)
                }, 0)
                return (
                  <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
                    <strong className="text-foreground">Two numbers in Avg</strong>{' '}
                    ({affected.length} of {grade.tasks.length} tasks): the judge
                    failed to read some rubric items, and those items left the
                    denominator along with the numerator. The left figure is the
                    score out of what was read — the one this run publishes. The
                    right figure is the same points out of the whole rubric. The
                    real score is between them. The widest gap here is{' '}
                    {worst.toFixed(1)} points.
                  </p>
                )
              })()}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 px-3 text-muted-foreground font-medium">#</th>
                      <th className="text-left py-2 px-3 text-muted-foreground font-medium">Task ID</th>
                      {composite && <th className="text-left py-2 px-3 text-muted-foreground font-medium">Part</th>}
                      <th className="text-center py-2 px-3 text-muted-foreground font-medium">Scores</th>
                      <th className="text-center py-2 px-3 text-muted-foreground font-medium">Avg</th>
                      <th className="text-center py-2 px-3 text-muted-foreground font-medium">
                        <span title={tooltipTexts.calibration.selfQa}>Self-QA</span>
                      </th>
                      <th className="text-center py-2 px-3 text-muted-foreground font-medium">
                        <span title={tooltipTexts.calibration.gap}>Δ Gap</span>
                      </th>
                      <th className="text-center py-2 px-3 text-muted-foreground font-medium">
                        <span title={tooltipTexts.calibration.status}>Calib.</span>
                      </th>
                      <th className="text-center py-2 px-3 text-muted-foreground font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTasks.map((task, i) => (
                      <TaskRow key={task.task_id} task={task} index={i} showPart={Boolean(composite)} experimentId={grade.experiment_id} />
                    ))}
                  </tbody>
                </table>
                {(() => {
                  const counts = s.calibration_counts
                  if (!counts) return null
                  const total = s.total_tasks ?? grade.tasks.length
                  const errorCount = s.error_tasks ?? 0
                  const evaluable = total - errorCount
                  const matched = evaluable - counts.unmatched
                  return (
                    <p className="text-xs text-muted-foreground mt-2 text-center">
                      Self-QA matched: {matched}/{evaluable} tasks{counts.unmatched > 0 && ` (${counts.unmatched} unmatched)`}
                    </p>
                  )
                })()}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  )
}

function OverviewStat({
  icon: Icon,
  label,
  tooltip,
  value,
  sub,
  color,
  bg,
}: {
  icon: typeof Target
  label: string
  tooltip?: string
  value: string
  sub?: string
  color: string
  bg: string
}) {
  return (
    <Card className="bg-card/50 backdrop-blur border-border">
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className={`rounded-lg p-2.5 ${bg}`}>
            <Icon className={`h-5 w-5 ${color}`} />
          </div>
          <div>
            {tooltip ? (
              <TermTooltip term={label} definition={tooltip} />
            ) : (
              <p className="text-xs text-muted-foreground">{label}</p>
            )}
            <p className="text-xl font-bold text-foreground">{value}</p>
            {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// A zero row and a never-graded row used to carry the same badge, which made
// "the model scored nothing" indistinguishable from "nothing reached a judge".
// The badge now names the reason, and the full sentence rides along as the
// title so the table stays narrow.
const OUTCOME_BADGES: Partial<Record<SelectionOutcome, { text: string; className: string }>> = {
  content_zero: { text: 'Zero', className: 'bg-dash-bad/10 text-dash-bad' },
  format_unmet: { text: 'Format unmet', className: 'bg-dash-warn/10 text-dash-warn' },
  inference_failed: { text: 'No output', className: 'bg-dash-warn/10 text-dash-warn' },
  no_deliverable: { text: 'No deliverable', className: 'bg-dash-warn/10 text-dash-warn' },
  not_selected: { text: 'Not scored', className: 'bg-dash-accent/10 text-dash-accent' },
  grading_error: { text: 'No score', className: 'bg-dash-warn/10 text-dash-warn' },
  // Without an entry here the row falls past every branch of getStatusBadge --
  // not an error, not a 1, not a 0 -- and lands on the "Partial" default,
  // which is the one thing a row with no score definitely is not.
  score_not_recorded: { text: 'No score recorded', className: 'bg-dash-text-muted/10 text-dash-text-muted' },
}

/**
 * The task's score, with both ends shown when a judge failure moved the
 * denominator.
 *
 * A rubric item the judge could not read leaves the numerator and the
 * denominator together, so the task is scored out of less than its rubric is
 * worth. The left number is what the run publishes, out of what was read. The
 * right number is the same points out of the whole rubric. Neither is wrong;
 * the true score is between them, and printing only the left one reads as
 * certainty the grading never had.
 *
 * Both stay visible rather than hiding behind a hover, because the reader who
 * most needs the second number is the one who was not going to look for it.
 */
function ScoreCell({ task }: { task: TaskGrade }) {
  if (task.avg_score === null) return <>—</>
  const exclusion = task.score_exclusion
  if (!exclusion) return <>{formatTaskScorePct(task)}</>

  // `avg_score` is snapped to a flat 1.0/0.0 at the band boundaries so the
  // Status badge can be taken from it by equality, which leaves it unable to
  // state the score it came from. `pct_exact` is present on exactly the rows
  // the snap moved, so prefer it: a 99.77 stays 99.77 here instead of becoming
  // the 100 it never was.
  const publishedPct = task.pct_exact ?? task.avg_score * 100

  // Two numbers that render as the same number are not a range, they read as
  // a bug. Some affected rows differ by less than half a point, so the pair
  // gains decimals rather than one of the ends dropping off the screen. Two
  // is enough and is not a guess: both ends carry two decimals, and the
  // aggregator withholds the key entirely when they are equal there. A row the
  // snap moved takes one decimal even when the pair does not collide, for the
  // same reason the figure is preferred at all.
  const collides = publishedPct.toFixed(0)
    === exclusion.pct_full_denominator.toFixed(0)
  const digits = collides ? 2 : (task.pct_exact === undefined ? 0 : 1)
  const published = `${publishedPct.toFixed(digits)}%`
  const full = `${exclusion.pct_full_denominator.toFixed(digits)}%`

  // The tooltip spells out the left figure from the same number the cell
  // renders, not from the aggregator's `pct_published`, so the cell and its own
  // explanation cannot disagree. A cell that contradicts its tooltip teaches a
  // reader to trust neither.
  const publishedExact = publishedPct.toFixed(2)

  return (
    <span
      className="inline-flex items-baseline gap-1 whitespace-nowrap"
      title={
        `${exclusion.items} rubric item${exclusion.items === 1 ? '' : 's'} `
        + `worth ${exclusion.excluded_max} point${exclusion.excluded_max === 1 ? '' : 's'} `
        + 'could not be graded, so they left the denominator. '
        + `${publishedExact}% is out of the ${exclusion.read_max} points `
        + `that were read; ${exclusion.pct_full_denominator.toFixed(2)}% is out of `
        + 'the whole rubric. The task’s real score is somewhere between the two.'
      }
    >
      <span>{published}</span>
      <span className="text-muted-foreground">~</span>
      <span className="text-muted-foreground">{full}</span>
    </span>
  )
}

/** How each error cause reads in the Summary sentence. */
const ERROR_CAUSE_TEXT: Partial<Record<SelectionOutcome, (n: number) => string>> = {
  no_deliverable: (n) => `${n} left no deliverable`,
  inference_failed: (n) => `${n} never produced a file`,
  format_unmet: (n) => `${n} produced no file in the requested format`,
  not_selected: (n) =>
    `${n} ${n > 1 ? 'were' : 'was'} declined by the selector (the deliverables exist, but it could not choose a primary one without guessing)`,
  grading_error: (n) => `${n} hit a grading error before a verdict`,
  score_not_recorded: (n) => `${n} carried no score`,
  unclassified: (n) => `${n} with no recorded reason`,
  content_zero: (n) => `${n} judged zero`,
}

/** "5 left no deliverable, 1 was declined …, 1 hit a grading error", or null when a row does not say. */
function errorCausesOf(tasks: TaskGrade[], errorTasks: number): string | null {
  const errorRows = tasks.filter((t) => t.error)
  if (errorRows.length === 0 || errorRows.length !== errorTasks) return null
  const counts = new Map<SelectionOutcome, number>()
  for (const row of errorRows) {
    if (!row.outcome || row.outcome === 'scored') return null
    counts.set(row.outcome, (counts.get(row.outcome) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([outcome, n]) => (ERROR_CAUSE_TEXT[outcome] ?? ((k: number) => `${k} ${outcome}`))(n))
    .join(', ')
}

/**
 * What a composed card was read from. A new reading of four published grade
 * files, not a new grading: every figure is recomputed in the aggregator from
 * the parts' rows, and the item-level diagnostics stay on each part's card.
 */
function CompositeGradePanel({ composite, experimentId }: { composite: CompositeGrade; experimentId: string }) {
  // The reading notes are the composed report's. Asked for here, so no other grade fetches the reports index and
  // nothing but this panel renders again when it arrives.
  const { reports } = useReports()
  const report = reports.find((r) => r.meta.experiment_id === experimentId)
  const fa = composite.first_attempt
  const wr = composite.with_retry
  const fixed = (v: number | null | undefined) => (v == null ? '—' : v.toFixed(2))
  const byPart = Object.entries(composite.superseded.by_part)
    .map(([id, n]) => `${shortPartId(id)} ${n}`)
    .join(' · ')
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.12 }}
      className="mb-8"
      data-testid="grade-composition"
    >
      <Card className="bg-card/50 backdrop-blur border-border">
        <CardHeader>
          <CardTitle className="text-base">
            Composition — {composite.parts.length} gradings read as one {wr.total_tasks}-task card (not a new grading)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <ComposedReading
            meta={report?.meta}
            className="text-xs text-foreground"
            linkClassName="text-primary hover:underline"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <tbody>
                {composite.parts.map((p) => (
                  <tr key={p.grade_id} className="border-b border-border/50 last:border-0">
                    <td className="py-1.5 pr-3 font-mono text-xs">
                      <Link to={`/grades/${p.grade_id}`} data-testid="grade-part-link" className="text-primary hover:underline">
                        {p.experiment_id}
                      </Link>
                    </td>
                    <td className="py-1.5 pr-3 text-muted-foreground">{roleLabel(p.role)}</td>
                    <td className="py-1.5 pr-3 font-mono text-xs">
                      {p.avg_score_pct == null ? '—' : `${p.avg_score_pct}%`} ({p.graded_tasks}/{p.total_tasks})
                    </td>
                    <td className="py-1.5 pr-3 text-xs text-muted-foreground">
                      rows used {p.rows_used} · rows superseded {p.rows_superseded}
                    </td>
                    <td className="py-1.5 text-xs">
                      {p.source_inference_repo_id && p.source_inference_revision ? (
                        <a
                          href={`https://huggingface.co/datasets/${p.source_inference_repo_id}/tree/${p.source_inference_revision}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline inline-flex items-center gap-1 font-mono"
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
          <p className="text-foreground">
            First attempt {fixed(fa.avg_score_pct)}% ({fa.graded_tasks}/{fa.total_tasks} judged, {fa.error_tasks} error{fa.error_tasks === 1 ? '' : 's'}) → with retry{' '}
            {fixed(wr.avg_score_pct)}% ({wr.graded_tasks}/{wr.total_tasks} judged, {wr.error_tasks} error{wr.error_tasks === 1 ? '' : 's'})
          </p>
          <p className="text-xs text-muted-foreground">
            {wr.total_tasks}-task fixed average (unjudged tasks counted as 0): {fixed(fa.avg_score_pct_fixed_denominator)} →{' '}
            {fixed(wr.avg_score_pct_fixed_denominator)} — do not compare it directly with the average above.
          </p>
          <p className="text-xs text-muted-foreground">
            Superseded rows ({composite.superseded.rows}: {byPart}) stay on the part cards unchanged. For item-level
            diagnostics (Run Health, Item-level Rubric Insights), see each part card.
            {report?.meta.composition?.comparison && (
              <>
                {' '}
                The comparison with {shortPartId(report.meta.composition.comparison.with)} and the booked amounts are on
                the{' '}
                <Link
                  to={`/experiments/${report.short_id}`}
                  className="text-primary hover:underline"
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
                  className="text-primary hover:underline"
                  data-testid="grade-composition-readout"
                >
                  Readout
                </a>
              </>
            )}
          </p>
        </CardContent>
      </Card>
    </motion.div>
  )
}

function TaskRow({ task, index, showPart = false, experimentId }: { task: TaskGrade; index: number; showPart?: boolean; experimentId: string }) {
  const getStatusBadge = () => {
    const badge = task.outcome ? OUTCOME_BADGES[task.outcome] : undefined
    if (badge) {
      return (
        <span
          className={`px-2 py-0.5 rounded-full text-xs ${badge.className}`}
          title={task.outcome_detail || undefined}
        >
          {badge.text}
        </span>
      )
    }
    if (task.error) {
      return <span className="px-2 py-0.5 rounded-full text-xs bg-dash-warn/10 text-dash-warn">No score</span>
    }
    if (task.avg_score === 1) {
      return <span className="px-2 py-0.5 rounded-full text-xs bg-dash-good/10 text-dash-good">{NEAR_PERFECT_SHORT}</span>
    }
    if (task.avg_score === 0) {
      return <span className="px-2 py-0.5 rounded-full text-xs bg-dash-bad/10 text-dash-bad">{NEAR_ZERO_SHORT}</span>
    }
    return <span className="px-2 py-0.5 rounded-full text-xs bg-dash-warn/10 text-dash-warn">Partial</span>
  }

  const isInconsistent = !task.error && task.scores.length > 1 && new Set(task.scores).size > 1

  return (
    <tr className="border-b border-border/50 hover:bg-muted/30 transition-colors">
      <td className="py-2 px-3 text-muted-foreground">{index + 1}</td>
      <td className="py-2 px-3 font-mono text-xs text-foreground">
        {task.task_id.slice(0, 8)}…
        <AnswerKeyMark experimentId={experimentId} taskId={task.task_id} />
      </td>
      {showPart && (
        <td className="py-2 px-3 font-mono text-xs text-muted-foreground" data-task-part={task.part}>
          {shortPartId(task.part)}
        </td>
      )}
      <td className="py-2 px-3 text-center">
        <div className="flex items-center justify-center gap-1">
          {task.scores.map((score, si) => (
            <span
              key={si}
              data-testid="trial-score"
              title={trialScoreTitle(score, task.scores.length === 1 ? task.pct_exact : undefined)}
              className={`inline-block min-w-6 h-6 px-1 rounded text-xs font-medium flex items-center justify-center ${
                score === 1
                  ? 'bg-dash-good/10 text-dash-good'
                  : score === 0
                  ? 'bg-dash-bad/10 text-dash-bad'
                  : 'bg-dash-warn/10 text-dash-warn'
              }`}
            >
              {formatTrialScore(score)}
            </span>
          ))}
          {isInconsistent && (
            <AlertCircle className="h-3.5 w-3.5 text-dash-accent ml-1" />
          )}
        </div>
      </td>
      <td className="py-2 px-3 text-center font-mono text-sm">
        <ScoreCell task={task} />
      </td>
      {/* Self-QA */}
      <td className="py-2 px-3 text-center">
        {task.qa_score != null ? (
          <div className="flex flex-col items-center leading-tight">
            <span className="font-semibold">{Math.round(task.qa_score * 10)}%</span>
            <span className="text-xs text-muted-foreground">{task.qa_score.toFixed(1)}/10</span>
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      {/* Δ Gap */}
      <td className="py-2 px-3 text-center">
        {(() => {
          const delta = computeDelta(task.qa_score, task.avg_score)
          if (delta == null) return <span className="text-muted-foreground">—</span>
          const { className, severe } = gapStyle(delta)
          const sign = delta > 0 ? '▲' : delta < 0 ? '▼' : '─'
          const num = delta > 0 ? `+${Math.round(delta)}` : `${Math.round(delta)}`
          return (
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono ${className}`}>
              <span>{sign}</span>
              <span>{num}</span>
              {severe && <AlertTriangle className="h-3 w-3" />}
            </span>
          )
        })()}
      </td>
      {/* Calibration status */}
      <td className="py-2 px-3 text-center">
        {(() => {
          const delta = computeDelta(task.qa_score, task.avg_score)
          const { icon: Icon, label, className } = calibStatus(delta)
          return (
            <span className={`inline-flex items-center gap-1 text-xs ${className}`}>
              {Icon && <Icon className="h-3.5 w-3.5" />}
              <span>{label}</span>
            </span>
          )
        })()}
      </td>
      <td className="py-2 px-3 text-center">{getStatusBadge()}</td>
    </tr>
  )
}

export default GradeDetail

function WowSection({ summary, tasksV1 }: { summary: GradeSummaryV1; tasksV1: TaskGradeV1[] }) {
  const wow = summary.wow
  const totalItems = tasksV1.reduce((acc, t) => acc + (Array.isArray(t.items) ? t.items.length : 0), 0)
  const fallbackPcts = tasksV1
    .filter((t) => !t.error && typeof t.pct === 'number')
    .map((t) => t.pct)
  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.18 }}
      className="mb-8"
    >
      <div className="flex items-end justify-between mb-4 flex-wrap gap-2">
        <h2 className="text-xl md:text-2xl font-bold text-foreground">
          WOW — Item-level Rubric Insights
        </h2>
        <p className="text-xs text-muted-foreground max-w-xl">
          Item-level partial credit grading powered by our LLM-judge against
          open-sourced GDPval rubrics — richer than the legacy task-level binary.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <RubricCoverageCard wow={wow} totalItems={totalItems} delay={0.0} />
        <StructureVsReasoning wow={wow} delay={0.1} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ScoreDensityHistogram wow={wow} fallbackPcts={fallbackPcts} delay={0.15} />
        <RubricSeverityCurve wow={wow} delay={0.2} />
      </div>
      <div className="mt-4">
        <SectorHeatmap wow={wow} delay={0.25} />
      </div>
      {/*
        Below the headline cards, not among them. This rate reads "did the model
        meet the must-have requirements" and measures no such thing — the
        rubric's `required` field is null everywhere, so the grader substitutes
        score magnitude. Owner decision of 2026-09-03 took it out of the top row
        and out of every verdict; see
        `data/grades/_validation/REQUIRED_ITEM_DEFINITION.md`.
      */}
      <div className="mt-4">
        <HighMagnitudeItemCard wow={wow} delay={0.3} />
      </div>
      {/*
        Beside it, and for the same reason: it says what was graded, not how
        well. The audio sub-judge scored a discrimination of 0.00 against clips
        whose answers were known, so how much of this run's weight passed
        through it is something a reader of the score needs to be able to see.
        Always rendered — a run that recorded no route says so, which is the
        answer to the question, not the absence of one.
      */}
      <div className="mt-4">
        <RouteExposureCard composition={summary.route_composition} delay={0.35} />
      </div>
    </motion.section>
  )
}
