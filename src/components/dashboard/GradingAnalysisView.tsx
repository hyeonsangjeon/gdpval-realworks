import { Fragment, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Award, Target, XCircle, BarChart3, AlertCircle, AlertTriangle, ExternalLink, BookOpen, Info,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts'
import { useGrades, GradeResult } from '../../hooks/useGrades'
import { modelColour } from '../../lib/modelColour'
import { useIsMobile } from '../../hooks/useIsMobile'
import { pageAddress, useDebug } from '../PageFrame'
import InfoTooltip from '../common/InfoTooltip'
import SectionHint from '../common/SectionHint'
import { tooltipTexts, sectionHintTexts } from '../../data/tooltipTexts'
import { fmtPct } from '../../lib/format'
import { gradesForAggregate, isHiddenGrade, isOfficialGrade, isSupersededGrade } from '../../lib/officialFilter'
import { roleLabel, shortPartId } from '../../lib/composedReport'
import { answerKeyNote, foldedPartnerNotes, scoreBasisNote, sharedTaskSetNotes } from '../../lib/scoreBasis.js'
import { scoreRange } from '../../lib/scoreRange'
import ProvenanceBadge from '../ProvenanceBadge'
import {
  JUDGE_ITEMS_DESCRIBED,
  PRECHECK_ITEMS_DESCRIBED,
  readJudgeErrorRate,
  readWowRate,
} from '../wow/rateReading'
import {
  NEAR_PERFECT_LABEL,
  NEAR_PERFECT_SHORT,
  NEAR_ZERO_LABEL,
  NEAR_ZERO_SHORT,
} from '../../data/scoreBands'

/* ─── palette ─── */
const SCORE_COLORS = {
  perfect: 'var(--score-5)',
  partial: 'var(--score-3)',
  zero: 'var(--chart-error)',
  error: 'hsl(var(--dash-border))',
  inconsistent: 'hsl(var(--dash-accent))',
}

/* ─── component ─── */
/** Why a task has no score, from the outcome its grade records. */
const NO_SCORE_REASONS: Record<string, string> = {
  no_deliverable: 'The run left no file to judge.',
  not_selected: 'Our grader could not tell which file was the answer.',
  grading_error: 'Our grader stopped with an error.',
}
const noScoreReason = (task: { outcome?: string | null; error_messages: string[] }) =>
  NO_SCORE_REASONS[task.outcome ?? ''] ?? task.error_messages[0] ?? 'No reason is recorded.'

export default function GradingAnalysisView({ debug = false }: { debug?: boolean }) {
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { grades: allGrades, loading, error } = useGrades()

  // Phase 1: hide legacy demo + smoke grade cards from the default view.
  // `?debug=1` (passed from Dashboard) restores them. Display filter only —
  // the grades-index JSON is untouched. Retired and partial exp003 grades
  // match too; only the OFFICIAL exp003 grade stays.
  const grades = useMemo(
    () => (debug ? allGrades : allGrades.filter((g) => !isHiddenGrade(g))),
    [allGrades, debug],
  )
  // Cards that grade the same tasks but count different ones read as a
  // ranking unless they say otherwise. A card whose partner is folded into a
  // composed card names it.
  const subsetNotes = useMemo(
    () => new Map([...foldedPartnerNotes(grades, allGrades), ...sharedTaskSetNotes(grades)]),
    [grades, allGrades],
  )

  const chartTooltip = {
    contentStyle: {
      background: 'hsl(var(--dash-card))',
      border: '1px solid hsl(var(--dash-border))',
      borderRadius: 8, fontSize: 12, color: 'hsl(var(--dash-text))',
    },
    itemStyle: { color: 'hsl(var(--dash-text))' },
    cursor: { fill: 'hsl(var(--dash-card-hover))' },
  }
  const gridStroke = 'hsl(var(--dash-border-subtle))'
  const tickStyle = { fill: 'hsl(var(--dash-text-muted))', fontSize: 12 }

  /* ─── derived: cross-experiment distribution bar chart ─── */
  const distributionData = useMemo(() => {
    return grades.map((g) => ({
      name: g.label.length > 22 ? g.label.slice(0, 20) + '…' : g.label,
      fullLabel: g.label,
      perfect: g.summary.perfect_score,
      partial: g.summary.partial_score,
      zero: g.summary.zero_score,
      error: g.summary.error_tasks,
      color: modelColour(g.inference_model ?? ''),
    }))
  }, [grades])

  /* ─── derived: aggregate pie ─── */
  const aggregatePie = useMemo(() => {
    const agg = { perfect: 0, partial: 0, zero: 0, error: 0 }
    // A part counts once: under `?debug=1` the four Sol stage cards sit beside
    // the composed card that already holds their rows.
    for (const g of gradesForAggregate(grades)) {
      agg.perfect += g.summary.perfect_score
      agg.partial += g.summary.partial_score
      agg.zero += g.summary.zero_score
      agg.error += g.summary.error_tasks
    }
    return [
      { name: NEAR_PERFECT_LABEL, value: agg.perfect, color: SCORE_COLORS.perfect },
      { name: 'Partial', value: agg.partial, color: SCORE_COLORS.partial },
      { name: NEAR_ZERO_LABEL, value: agg.zero, color: SCORE_COLORS.zero },
      { name: 'No score', value: agg.error, color: SCORE_COLORS.error },
    ].filter((d) => d.value > 0)
  }, [grades])

  /* ─── derived: status counts (002 D2) ─── */
  const statusCounts = useMemo(() => ({
    graded_v1: grades.filter((g) => g.grade_status === 'graded_v1').length,
    legacy_dummy: grades.filter((g) => g.grade_status === 'legacy_dummy').length,
  }), [grades])

  type BannerKind = 'none' | 'legacy_only' | 'mixed'
  const bannerKind: BannerKind =
    statusCounts.legacy_dummy === 0 ? 'none'
    : statusCounts.graded_v1 === 0  ? 'legacy_only'
    :                                 'mixed'

  /* ─── derived: disagreement comparison ─── */
  const disagreementData = useMemo(() => {
    return grades.map((g) => ({
      name: g.label.length > 18 ? g.label.slice(0, 16) + '…' : g.label,
      inconsistent: g.summary.inconsistent_grades,
      total: g.summary.graded_tasks,
      rate: g.summary.graded_tasks > 0
        ? +((g.summary.inconsistent_grades / g.summary.graded_tasks) * 100).toFixed(1)
        : 0,
      color: modelColour(g.inference_model ?? ''),
    }))
  }, [grades])
  const hasDisagreement = disagreementData.some((d) => d.inconsistent > 0)

  /* ─── loading / error states ─── */
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="inline-block w-6 h-6 border-2 border-dash-text-faint border-t-dash-heading rounded-full animate-spin mb-3" />
          <p className="text-sm text-dash-text-muted">Loading grading data…</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl bg-dash-card border border-dash-bad/30 p-8 text-center">
        <AlertTriangle className="w-8 h-8 text-dash-bad mx-auto mb-3" />
        <p className="text-sm text-dash-bad">The judged scores could not be loaded. Reload the page to try again.</p>
      </div>
    )
  }

  if (grades.length === 0) {
    return (
      <div className="rounded-xl bg-dash-card border border-dash-border p-10 text-center">
        <Award className="w-10 h-10 text-dash-text-faint mx-auto mb-4" />
        <h3 className="text-base font-semibold text-dash-text mb-2">No Grading Data Yet</h3>
        <p className="text-sm text-dash-text-muted max-w-md mx-auto">
          No run has been judged yet. The scores that models gave their own answers are on the other tabs.
        </p>
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      {/* ─── Status-aware banner (002 D2) ─── */}
      {bannerKind === 'legacy_only' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
          className="rounded-xl border border-dash-text-muted/30 bg-dash-text-muted/10 p-4"
        >
          <div className="flex items-start gap-3">
            <BookOpen className="w-5 h-5 text-dash-text-muted flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-dash-text-muted mb-1">Legacy demo grades</h3>
              <p className="text-xs text-dash-text-muted">
                These are old demo grades, not results.
              </p>
            </div>
          </div>
        </motion.div>
      )}
      {bannerKind === 'mixed' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
          className="rounded-xl border border-dash-accent/30 bg-dash-accent/10 p-4"
        >
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-dash-accent flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-dash-accent mb-1">Mixed grade sources</h3>
              <p className="text-xs text-dash-accent">
                Some experiments still show legacy demo grades alongside fresh LLM-judge results.
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* ─── Section Hint ─── */}
      <SectionHint tabId="grading">{sectionHintTexts.grading}</SectionHint>

      {/* ─── 0. Summary Cards per experiment ─── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {grades.map((g) => (
          <GradeOverviewCard key={g.id} grade={g} color={modelColour(g.inference_model ?? '')} subsetNote={subsetNotes.get(g.id)} onNavigate={() => navigate(pageAddress('grades', g.id, debug))} />
        ))}
      </div>

      {/* ─── 1. Score Distribution (stacked bar — cross-experiment) ─── */}
      {distributionData.length > 1 && (
        <div className="rounded-xl bg-dash-card border border-dash-border p-3 md:p-4">
          <h3 className="text-sm font-semibold text-dash-text mb-4">Score Distribution Comparison</h3>
          <ResponsiveContainer width="100%" height={Math.max(180, distributionData.length * 50)}>
            <BarChart data={distributionData} layout="vertical" margin={{ top: 5, right: isMobile ? 10 : 30, left: isMobile ? 5 : 140, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis type="number" tick={tickStyle} allowDecimals={false} />
              <YAxis dataKey="name" type="category" tick={tickStyle} tickFormatter={isMobile ? (name: string) => /^exp\d+/.exec(name)?.[0] ?? name.split(' · ')[0] : undefined} width={isMobile ? 86 : 130} />
              <Tooltip {...chartTooltip} />
              <Bar dataKey="perfect" stackId="a" fill={SCORE_COLORS.perfect} name={NEAR_PERFECT_LABEL} />
              <Bar dataKey="partial" stackId="a" fill={SCORE_COLORS.partial} name="Partial" />
              <Bar dataKey="zero" stackId="a" fill={SCORE_COLORS.zero} name={NEAR_ZERO_LABEL} />
              <Bar dataKey="error" stackId="a" fill={SCORE_COLORS.error} name="No score" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ─── 2. Aggregate Pie ─── */}
      <div className={`grid grid-cols-1 ${hasDisagreement ? 'md:grid-cols-2' : ''} gap-4`}>
        <div className="rounded-xl bg-dash-card border border-dash-border p-4">
          <h3 className="text-sm font-semibold text-dash-text mb-4">Overall Score Breakdown</h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={aggregatePie}
                cx="50%" cy="50%"
                innerRadius={55} outerRadius={90}
                paddingAngle={3}
                dataKey="value"
                label={isMobile ? false : ({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                labelLine={false}
              >
                {aggregatePie.map((d, i) => (
                  <Cell key={i} fill={d.color} />
                ))}
              </Pie>
              <Tooltip {...chartTooltip} />
            </PieChart>
          </ResponsiveContainer>
          {/* A phone has no room for the words around the ring. */}
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-dash-text-secondary md:hidden">
            {aggregatePie.map((part) => <li key={part.name} className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: part.color }} />{part.name}: {part.value}</li>)}
          </ul>
        </div>

        {/* ─── 3. Grader Disagreement (multi-judge only; hidden when all zero) ─── */}
        {hasDisagreement && (
          <div className="rounded-xl bg-dash-card border border-dash-border p-4">
            <div className="flex items-center gap-2 mb-4">
              <AlertCircle className="w-4 h-4 text-dash-accent" />
              <h3 className="text-sm font-semibold text-dash-text flex items-center gap-1">Grader Disagreement <InfoTooltip content={tooltipTexts.grading.graderDisagreement} position="bottom" /></h3>
            </div>
            <div className="space-y-4">
              {disagreementData.filter((d) => d.inconsistent > 0).map((d, i) => (
                <div key={i}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-dash-text-secondary">{d.name}</span>
                    <span className="font-mono font-semibold text-dash-accent">{d.inconsistent} / {d.total} ({d.rate}%)</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-dash-card-hover overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(d.rate, 100)}%` }}
                      transition={{ duration: 0.8, delay: i * 0.1 }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: d.color + 'aa' }}
                    />
                  </div>
                </div>
              ))}
              <p className="text-xs text-dash-text-faint leading-relaxed mt-2">
                Visible only in multi-judge mode (Phase B). Single-judge runs always show 0.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ─── 4. Error Tasks in Grading ─── */}
      {grades.some((g) => g.summary.error_tasks > 0) && (
        <div className="rounded-xl bg-dash-card border border-dash-border p-4">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-dash-warn" />
            <h3 className="text-sm font-semibold text-dash-text">Tasks without a score</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {grades.map((g) => {
              const errorTasks = g.tasks.filter((t) => t.error)
              if (errorTasks.length === 0) return null
              return (
                <div key={g.id} className="space-y-2">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: modelColour(g.inference_model ?? '') }} />
                    <span className="text-xs font-semibold text-dash-text">{g.label}</span>
                    <span className="text-xs text-dash-bad font-mono ml-auto">{errorTasks.length} task{errorTasks.length === 1 ? '' : 's'}</span>
                  </div>
                  <div className="max-h-[160px] overflow-y-auto space-y-1.5">
                    {errorTasks.slice(0, 10).map((t) => (
                      <div key={t.task_id} className="text-xs rounded-lg bg-dash-bad/[0.06] border border-dash-bad/30 px-2.5 py-1.5">
                        <span className="font-mono text-dash-text-secondary">{t.task_id}</span>
                        <p className="text-dash-bad text-xs mt-0.5">{noScoreReason(t)}</p>
                      </div>
                    ))}
                    {errorTasks.length > 10 && (
                      <p className="text-xs text-dash-text-faint text-center">
                        +{errorTasks.length - 10} more
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ─── 5. Quick links to detail pages ─── */}
      <div className="rounded-xl bg-dash-card border border-dash-border p-4">
        <h3 className="text-sm font-semibold text-dash-text mb-3">Detailed Grade Reports</h3>
        <div className="flex flex-wrap gap-2">
          {grades.map((g) => (
            <button
              key={g.id}
              onClick={() => navigate(pageAddress('grades', g.id, debug))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dash-border bg-dash-card hover:bg-dash-card-hover text-dash-text-secondary hover:text-dash-heading transition-all text-xs"
            >
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: modelColour(g.inference_model ?? '') }} />
              {g.label}
              {g.grade_status === 'legacy_dummy' && <span className="text-xs text-dash-text-muted ml-0.5">(demo)</span>}
              <ExternalLink className="w-3 h-3 ml-1" />
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  )
}

/* ─── GradeOverviewCard ─── */
function GradeOverviewCard({ grade, color, subsetNote, onNavigate }: { grade: GradeResult; color: string; subsetNote?: string; onNavigate: () => void }) {
  const debug = useDebug()
  const s = grade.summary
  const range = scoreRange(s)
  const basisNote = scoreBasisNote(grade)
  // exp036's replaced grade (?debug=1) has no score for the marked answer, so the card's words do not fit it.
  const answerKey = isSupersededGrade(grade) ? null : answerKeyNote(grade.experiment_id)
  // A partial grade's own rows are all it has, so `graded/total` read 1/1,
  // 3/3, 10/10 on runs that covered 1, 3 and 10 of 220 tasks.
  const gradedOf =
    grade.coverage?.is_partial_corpus && grade.coverage.corpus_tasks
      ? grade.coverage.corpus_tasks
      : s.total_tasks
  const isLegacyDummy = grade.grade_status === 'legacy_dummy'
  const isOfficial = isOfficialGrade(grade)
  const wow = grade.summary_v1?.wow
  // These two pills sit in a grid of runs read side by side, which is exactly
  // where a `0.0%` invented by an empty denominator does its damage: it ranks.
  const precheckPill = readWowRate(
    wow?.precheck_pass_rate,
    wow?.item_counts?.precheck_items,
    PRECHECK_ITEMS_DESCRIBED,
  )
  const judgePill = readWowRate(
    wow?.judge_pass_rate,
    wow?.item_counts?.judge_items,
    JUDGE_ITEMS_DESCRIBED,
  )
  // And the third pill is the one that coloured itself. `(rate ?? 0) > 0.05`
  // read an absent rate as a measured zero and went emerald — healthy — next
  // to two neighbours printing `—`. Absence gets no colour in either direction.
  const errPill = readJudgeErrorRate(
    wow?.judge_error_rate,
    wow?.item_counts?.judge_items,
  )
  const stats = [
    { icon: Target, label: 'Graded', value: `${s.graded_tasks}/${gradedOf}`, color: 'text-dash-accent bg-dash-accent/10' },
    { icon: Award, label: NEAR_PERFECT_SHORT, value: s.perfect_score, color: 'text-dash-good bg-dash-good/10' },
    { icon: BarChart3, label: 'Partial', value: s.partial_score, color: 'text-dash-warn bg-dash-warn/10' },
    { icon: XCircle, label: NEAR_ZERO_SHORT, value: s.zero_score, color: 'text-dash-bad bg-dash-bad/10' },
    ...(s.inconsistent_grades > 0
      ? [{ icon: AlertCircle, label: 'Disagree', value: s.inconsistent_grades as number | string, color: 'text-dash-accent bg-dash-accent/10' }]
      : []),
    { icon: AlertTriangle, label: 'No score', value: s.error_tasks, color: 'text-dash-warn bg-dash-warn/10' },
  ]

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      className={
        'rounded-xl p-4 hover:border-dash-border-active transition-all cursor-pointer relative overflow-hidden ' +
        (isLegacyDummy
          ? 'bg-dash-card/60 border border-dashed border-dash-border'
          : 'bg-dash-card border border-dash-border')
      }
      onClick={onNavigate}
    >
      <div>
        {/* header */}
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-1 flex min-w-0 items-baseline gap-2">
              <div className="h-2 w-2 flex-shrink-0 rounded-full" style={{ backgroundColor: color }} />
              {/* A long name breaks behind an underscore, not inside a word. */}
              <h4 className="min-w-0 text-sm font-semibold text-dash-text [overflow-wrap:anywhere]">{grade.label.split('_').map((part, at) => <Fragment key={at}>{at > 0 && <>_<wbr /></>}{part}</Fragment>)}</h4>
            </div>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              {isOfficial && (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-dash-good/10 border border-dash-good/30 text-xs font-bold uppercase tracking-wider text-dash-good"
                  title="Curated official baseline run"
                >
                  <Award className="w-2.5 h-2.5" />
                  OFFICIAL
                </span>
              )}
              {isLegacyDummy && (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-dash-text-muted/10 border border-dash-text-muted/30 text-xs font-bold uppercase tracking-wider text-dash-text-muted"
                  title="Legacy demonstration data — not a real graded run"
                >
                  <BookOpen className="w-2.5 h-2.5" />
                  DEMO
                </span>
              )}
              <ProvenanceBadge
                status={grade.source_azure_ai_provenance_status}
                experimentId={grade.experiment_id}
                size="xs"
              />
            </div>
            <div className="text-xs text-dash-text-faint space-y-0.5">
              <div className="flex items-center gap-1">
                <span className="uppercase tracking-wider">Inference</span>
                {grade.inference_model
                  ? <span className="font-mono text-dash-text">{grade.inference_model}</span>
                  : <span className="italic">unknown</span>}
              </div>
              <div className="flex items-center gap-1">
                <span className="uppercase tracking-wider">Judge</span>
                {grade.judge_model
                  ? <span className="font-mono text-dash-accent">{grade.judge_model}</span>
                  : <span className="italic">—</span>}
              </div>
              {grade.composite && (
                <div className="flex flex-wrap items-center gap-1" data-testid="grade-card-parts">
                  <span className="uppercase tracking-wider">Composition</span>
                  {grade.composite.parts.map((p, i) => (
                    <span key={p.grade_id} className="inline-flex items-center gap-1">
                      {i > 0 && <span aria-hidden>·</span>}
                      <Link
                        to={pageAddress('grades', p.grade_id, debug)}
                        onClick={(e) => e.stopPropagation()}
                        className="font-mono text-dash-text hover:underline"
                        title={p.experiment_id}
                      >
                        {roleLabel(p.role)} {shortPartId(p.experiment_id)}
                      </Link>
                    </span>
                  ))}
                  <span aria-hidden>·</span>
                  <span>
                    First attempt {grade.composite.first_attempt.avg_score_pct ?? '—'}% ({grade.composite.first_attempt.graded_tasks})
                  </span>
                </div>
              )}
            </div>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-dash-heading font-mono">
              {s.avg_score_pct == null ? '—' : `${s.avg_score_pct.toFixed(2)}%`}
            </p>
            {range && (
              <p className="text-xs text-dash-text-faint flex items-center gap-0.5 justify-end" data-testid="grade-card-range">
                {range.text}
                {range.isRange && <InfoTooltip content={tooltipTexts.grading.ci} position="left" />}
              </p>
            )}
          </div>
        </div>

        {(basisNote || subsetNote || answerKey) && (
          <div className="text-xs leading-snug mb-2 space-y-0.5">
            {basisNote && (
              <p className="text-dash-text-faint" data-testid="grade-card-score-basis">{basisNote}</p>
            )}
            {subsetNote && (
              <p className="text-dash-warn" data-testid="grade-card-subset-note">{subsetNote}</p>
            )}
            {answerKey && (
              <p className="text-dash-warn" data-testid="grade-card-answer-key">{answerKey.card}</p>
            )}
          </div>
        )}

        {/* Mini-health pills (graded_v1 only) */}
        {grade.grade_status === 'graded_v1' && wow && (
          <div className="flex items-center gap-2 text-xs mt-1 mb-3 font-mono">
            <span
              className={
                errPill.alert
                  ? 'text-dash-bad font-semibold'
                  : errPill.reassuring
                    ? 'text-dash-good'
                    : 'text-dash-text-muted'
              }
              title={
                errPill.caveat
                  ? `${tooltipTexts.health.judgeErrorRate} — ${errPill.caveat}`
                  : tooltipTexts.health.judgeErrorRate
              }
            >
              err {errPill.value}
            </span>
            <span
              className="text-dash-text-muted"
              title={
                judgePill.caveat
                  ? `${tooltipTexts.health.judgePassRate} — ${judgePill.caveat}`
                  : tooltipTexts.health.judgePassRate
              }
            >
              judge {judgePill.fraction === null ? '—' : fmtPct(judgePill.fraction)}
            </span>
            <span
              className="text-dash-text-muted"
              title={
                precheckPill.caveat
                  ? `${tooltipTexts.health.precheckPassRate} — ${precheckPill.caveat}`
                  : tooltipTexts.health.precheckPassRate
              }
            >
              precheck {precheckPill.fraction === null ? '—' : fmtPct(precheckPill.fraction)}
            </span>
          </div>
        )}

        {/* Score bar */}
        <div className="mb-3">
          <div className="flex h-2.5 w-full rounded-full overflow-hidden bg-dash-card-hover">
            {s.perfect_score > 0 && (
              <motion.div initial={{ width: 0 }} animate={{ width: `${(s.perfect_score / s.total_tasks) * 100}%` }}
                transition={{ duration: 0.8 }} className="h-full" style={{ backgroundColor: SCORE_COLORS.perfect }} />
            )}
            {s.partial_score > 0 && (
              <motion.div initial={{ width: 0 }} animate={{ width: `${(s.partial_score / s.total_tasks) * 100}%` }}
                transition={{ duration: 0.8, delay: 0.1 }} className="h-full" style={{ backgroundColor: SCORE_COLORS.partial }} />
            )}
            {s.zero_score > 0 && (
              <motion.div initial={{ width: 0 }} animate={{ width: `${(s.zero_score / s.total_tasks) * 100}%` }}
                transition={{ duration: 0.8, delay: 0.2 }} className="h-full" style={{ backgroundColor: SCORE_COLORS.zero }} />
            )}
          </div>
          <div className="flex justify-between text-xs text-dash-text-faint mt-1">
            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-sm inline-block" style={{ backgroundColor: SCORE_COLORS.perfect }} /> {NEAR_PERFECT_SHORT} {s.perfect_score} <InfoTooltip content={tooltipTexts.grading.perfect} position="bottom" /></span>
            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-sm inline-block" style={{ backgroundColor: SCORE_COLORS.partial }} /> Partial {s.partial_score} <InfoTooltip content={tooltipTexts.grading.partial} position="bottom" /></span>
            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-sm inline-block" style={{ backgroundColor: SCORE_COLORS.zero }} /> {NEAR_ZERO_SHORT} {s.zero_score} <InfoTooltip content={tooltipTexts.grading.zero} position="bottom" /></span>
          </div>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-3 gap-2">
          {stats.map(({ icon: Icon, label, value, color: clr }) => (
            <div key={label} className="flex items-center gap-1.5">
              <div className={`rounded p-1 ${clr}`}><Icon className="w-2.5 h-2.5" /></div>
              <div>
                <div className="text-xs text-dash-text-faint leading-none">{label}</div>
                <div className="text-xs font-semibold text-dash-text font-mono">{value}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  )
}
