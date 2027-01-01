import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import InfoTooltip from '../common/InfoTooltip'
import ScoreLine from '../grade/ScoreLine'
import { pageAddress, useDebug } from '../PageFrame'
import { JUDGE_IS_SOLVER } from '../../data/tooltipTexts'
import type { GradeIndexRow } from '../../hooks/useGrades'
import { modelColour } from '../../lib/modelColour'
import { isHiddenGrade } from '../../lib/officialFilter'
import { averageOverAll, scoreBasisNote } from '../../lib/scoreBasis.js'
import { scoreRange } from '../../lib/scoreRange'

const NOTHING: never[] = []

/** What the judge gave, first on the page of a run that was judged, with what the average covers and the way to the grading. */
export default function RunScore({ grade }: { grade: GradeIndexRow }) {
  const s = grade.summary
  const average = s.avg_score_pct
  const model = grade.inference_model ?? 'This run'
  const debug = useDebug()
  const own = useMemo(() => ({ name: model, value: average ?? 0, colour: modelColour(model) }), [model, average])
  const range = scoreRange(s)
  const all = averageOverAll(grade)
  const toGrade = <Link to={pageAddress('grades', grade.id, debug)} data-testid="run-to-grade" className="inline-flex items-center gap-1.5 text-dash-accent underline underline-offset-4">See how each task was judged <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
  if (average == null || isHiddenGrade(grade)) {
    return <p data-testid="run-judged-in-part" className="text-sm text-dash-text-secondary">A judge read {s.graded_tasks} of the {s.total_tasks} answers in a trial that is not in the list of gradings. {toGrade}</p>
  }
  const missing = s.graded_tasks < s.total_tasks
  return (
    <section aria-labelledby="run-score" data-testid="run-judged-score" className="rounded-md border border-dash-border bg-dash-card px-4 pb-4 pt-4 md:px-6 md:pt-5">
      <h2 id="run-score" className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading">How good are the answers?</h2>
      <p className="mt-1 text-sm text-dash-text-secondary">
        {grade.judge_model ? `${grade.judge_model} read the files and gave each task 0 to 100 points against a checklist.` : 'A judge read the files. Its name was not recorded.'}
        {grade.judge_model && grade.judge_model === grade.inference_model && ` ${JUDGE_IS_SOLVER}`}
      </p>
      <div className="mt-4 grid gap-x-12 gap-y-5 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex flex-wrap gap-x-10 gap-y-4">
          <div>
            <p className="font-serif text-[46px]/[1] font-semibold tabular-nums text-dash-heading md:text-[56px]/[1]">{average.toFixed(1)}</p>
            <p className="mt-2 max-w-[270px] text-sm text-dash-text">{missing ? `published average of ${s.graded_tasks} of ${s.total_tasks} tasks` : `average of all ${s.total_tasks} tasks`}{range && <span className="block text-dash-text-muted">{range.text}{range.isRange && <> <InfoTooltip content="How far the average could move with other tasks of this kind (95%), in points. It does not cover mistakes of the judge." /></>}</span>}</p>
          </div>
          {all !== null && missing && (
            <div>
              <p className="font-serif text-[34px]/[1] font-semibold tabular-nums text-dash-heading md:pt-[16px] md:text-[40px]/[1]">{all.toFixed(1)}</p>
              <p className="mt-2 max-w-[170px] text-sm text-dash-text">with 0 for every task that has no score</p>
            </div>
          )}
        </div>
        <div className="min-w-0 self-center"><ScoreLine own={own} range={range?.isRange ? s.ci_pct : null} all={missing ? all : null} others={NOTHING} /></div>
      </div>
      <p className="mt-3 text-sm text-dash-text-secondary">{scoreBasisNote(grade)} {toGrade}</p>
    </section>
  )
}
