import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { GradeResult } from '../hooks/useGrades'
import { averageOverAll, scoreBasisNote } from '../lib/scoreBasis.js'
import { scoreRange } from '../lib/scoreRange'
import { JUDGE_IS_SOLVER, tooltipTexts } from '../data/tooltipTexts'
import InfoTooltip from './common/InfoTooltip'

/**
 * The judge's average, first on the page of a judged run, with what it was
 * averaged over and the way to the grades. Without it exp003's page showed its
 * own score of 6.18 and nowhere that a judge gave its files 57.30%.
 */
export default function JudgedScoreCard({ grade }: { grade: GradeResult }) {
  const s = grade.summary
  if (s.avg_score_pct == null) return null
  const range = scoreRange(s)
  const overAll = averageOverAll(grade)
  const [basis, ...rest] = (scoreBasisNote(grade) ?? '').split(/(?= No judge saw an answer )/)
  return (
    <section
      className="bg-dash-card border border-dash-border rounded-xl p-4 md:p-5 mb-4 md:mb-6 flex flex-wrap items-center gap-x-8 gap-y-3"
      data-testid="run-judged-score"
      aria-labelledby="run-judged-score-title"
    >
      <div>
        <h2 id="run-judged-score-title" className="text-xs text-dash-text-muted">Judged score</h2>
        <p className="text-3xl font-semibold tabular-nums text-dash-heading">{s.avg_score_pct.toFixed(2)}%</p>
        {range && (
          <p className="text-xs text-dash-text-muted flex items-center gap-1">
            {range.text}
            {range.isRange && <InfoTooltip content={tooltipTexts.grading.ci} position="right" />}
          </p>
        )}
      </div>
      <div className="flex-1 min-w-[240px] text-sm text-dash-text-secondary space-y-1">
        <p>
          {basis}
          {overAll != null && ` With a 0 for each of them the average is ${overAll.toFixed(2)}%.`}
          {rest}
        </p>
        {grade.judge_model && (
          <p>
            Marked by <span className="font-mono text-xs">{grade.judge_model}</span>.
            {grade.judge_model === grade.inference_model && ` ${JUDGE_IS_SOLVER}`}
          </p>
        )}
      </div>
      <Link
        to={`/grades/${grade.id}`}
        className="inline-flex items-center gap-1.5 text-sm text-dash-heading underline underline-offset-4 hover:no-underline"
        data-testid="run-to-grade"
      >
        See the score of every task <ArrowRight className="w-4 h-4" aria-hidden />
      </Link>
    </section>
  )
}
