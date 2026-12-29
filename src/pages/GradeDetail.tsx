import { useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { BookOpen, ExternalLink, EyeOff, Info, ShieldAlert } from 'lucide-react'
import AnswerKeyNote from '../components/AnswerKeyNote'
import PageFrame, { tabAddress } from '../components/PageFrame'
import InfoTooltip from '../components/common/InfoTooltip'
import HowJudged from '../components/grade/HowJudged'
import OwnScores from '../components/grade/OwnScores'
import ScoreLine from '../components/grade/ScoreLine'
import SectorDots from '../components/grade/SectorDots'
import Spread from '../components/grade/Spread'
import TaskTable from '../components/grade/TaskTable'
import Weakest from '../components/grade/Weakest'
import WhyNoScore from '../components/grade/WhyNoScore'
import { heardBy, rowsOf } from '../components/grade/readGrade'
import { monthOf, type Results } from '../components/results/readResults'
import { NEAR_PERFECT_MIN_PCT, NEAR_ZERO_MAX_PCT } from '../data/scoreBands'
import { JUDGE_IS_SOLVER, tooltipTexts } from '../data/tooltipTexts'
import { useGradeDetail } from '../hooks/useGradeDetail'
import { useGrades, type GradeIndexRow, type GradeResult } from '../hooks/useGrades'
import { useResults } from '../hooks/useResults'
import {
  GHCP_ROUTE_PROVENANCE_HEADLINE,
  routeProvenanceNotice,
} from '../lib/gradeProvenance.js'
import { modelColour } from '../lib/modelColour'
import { composedEntryOfGradeId } from '../lib/officialExperimentScope.js'
import { derivedSourceFor, hiddenGradeReason, successorGradeFor } from '../lib/officialFilter'
import { answerKeyNote, averageOverAll, scoreBasisNote } from '../lib/scoreBasis.js'
import { scoreRange } from '../lib/scoreRange'

const BOX = 'rounded-md border border-dash-border bg-dash-card'

/** One grading: the score first, then where the points went, then every task, then how it was judged. */
export default function GradeDetail() {
  const { gradeId } = useParams()
  const { grades, loading, error: gradesError } = useGrades()
  // The index says whether the grade exists; its own file carries the item
  // rows (`tasks_v1`) the index leaves out. Asking the index first keeps "not
  // found" meaning what it meant before: no such grade on this dashboard.
  const indexed = grades.some((g) => g.id === gradeId)
  const detail = useGradeDetail(indexed ? gradeId : undefined)
  const { results, error: resultsError } = useResults()
  const waiting = loading || (indexed && (detail.status === 'idle' || detail.status === 'loading')) || (!results && !resultsError)

  if (detail.status === 'error' || gradesError !== null) {
    return (
      <PageFrame under="grading">
        <Way />
        <p className="mt-8 text-dash-text" data-testid="grade-load-error">
          Could not load this grade&apos;s data. Reload the page to try again.
        </p>
      </PageFrame>
    )
  }
  if (waiting) return <PageFrame under="grading"><Way /><p role="status" className="mt-8 h-[60vh] text-dash-text-secondary">Loading the grading</p></PageFrame>
  if (detail.status !== 'ready') return <PageFrame under="grading"><Way /><h1 className="mt-8 font-serif text-2xl font-semibold text-dash-heading">Grade result not found</h1></PageFrame>
  return <PageFrame under="grading" title={`${detail.grade.inference_model ?? detail.grade.label}, grading`}><Grade key={detail.grade.id} grade={detail.grade} grades={grades} results={results} /></PageFrame>
}

function Way({ here }: { here?: string }) {
  const [searchParams] = useSearchParams()
  return (
    <nav aria-label="Where you are" className="text-sm text-dash-text-secondary">
      <Link to={tabAddress('grading', searchParams.get('debug') === '1')} className="text-dash-accent underline underline-offset-4">All gradings</Link>
      {here && <><span aria-hidden="true" className="px-2 text-dash-text-muted">/</span>{here}</>}
    </nav>
  )
}

function Grade({ grade, grades, results }: { grade: GradeResult; grades: GradeIndexRow[]; results: Results | null }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const s = grade.summary
  const runs = results?.runs ?? []
  const place = runs.findIndex((run) => run.grade === grade.id)
  // Side by side stand only full runs that the same judge read. At first it is the one that shares the most judged tasks.
  const besides = place < 0 ? [] : runs.map((run, index) => ({ run, index })).filter(({ run, index }) => index !== place && run.judge === grade.judge_model)
  const asked = searchParams.get('with')
  const common = (index: number) => (results?.tasks ?? []).filter(({ states }) => states[place] === 'judged' && states[index] === 'judged').length
  const beside = asked === 'none' ? null : besides.find(({ run }) => run.run === asked) ?? [...besides].sort((a, b) => common(b.index) - common(a.index))[0] ?? null
  const colour = modelColour(grade.inference_model ?? '')
  const other = useMemo(() => (beside ? { model: beside.run.model, colour: modelColour(beside.run.model) } : null), [beside?.run.model]) // eslint-disable-line react-hooks/exhaustive-deps
  const otherPlace = beside?.index ?? null
  const rows = useMemo(() => {
    const marked = new Set([place, otherPlace].flatMap((index) => (index === null || index < 0 ? [] : results?.runs[index].marked ?? [])))
    const found = rowsOf(grade.tasks, results?.tasks ?? [], place, otherPlace, marked)
    return found.map((row, index) => ({ ...row, task: grade.tasks[index] }))
  }, [grade, results, place, otherPlace])
  const others = useMemo(() => (place < 0 ? [] : (results?.runs ?? []).filter((_, index) => index !== place).map(({ model, average }) => ({ name: model, value: average, colour: modelColour(model) }))), [results, place])

  const range = scoreRange(s)
  const all = averageOverAll(grade)
  const own = useMemo(() => ({ name: grade.inference_model ?? 'This run', value: s.avg_score_pct ?? 0, colour }), [grade.inference_model, s.avg_score_pct, colour])
  const judged = rows.filter(({ state }) => state === 'judged').length
  const count = (test: (score: number) => boolean) => rows.filter(({ state, score }) => state === 'judged' && test(score as number)).length
  const [top, low] = [count((score) => score >= NEAR_PERFECT_MIN_PCT), count((score) => score <= NEAR_ZERO_MAX_PCT)]
  const listener = grade.judge?.perception?.audio?.model
  const heard = listener ? heardBy(grade.tasks, listener) : 0
  const known = rows.some(({ sector }) => sector)
  const title = grade.grade_status === 'legacy_dummy' || !grade.inference_model ? grade.label : `${grade.inference_model} on ${place >= 0 ? 'all ' : ''}${s.total_tasks} ${s.total_tasks === 1 ? 'task' : 'tasks'}`

  return (
    <div className="space-y-5">
      <header>
        <Way here={grade.run_short_id ?? shortName(grade)} />
        <h1 className="mt-3 font-serif text-[28px]/[1.15] font-semibold tracking-[-0.3px] text-dash-heading text-balance md:text-[40px]/[1.12]">{title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-base text-dash-text-secondary">
          {place >= 0 && `Solved until ${monthOf(runs[place].date)}. `}
          {grade.judge_model ? `Judged by ${grade.judge_model}${grade.tasks.some(({ scores }) => scores.length > 1) ? '' : ', each answer once'}.` : 'The judge was not recorded.'}
          {grade.judge_model && grade.judge_model === grade.inference_model && <span data-testid="judge-is-solver">{JUDGE_IS_SOLVER}</span>}
          {heard > 0 && <span data-testid="heard-by">On {heard} {heard === 1 ? 'task' : 'tasks'} {listener} listened to the sound for it.</span>}
          <InfoTooltip content={tooltipTexts.grading.judgeVsInference} />
        </p>
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {grade.run_short_id && <Link to={`/experiments/${grade.run_short_id}`} data-testid="grade-to-run" className="text-dash-accent underline underline-offset-4">How the run was made: {grade.run_short_id}</Link>}
          {grade.dataset_url && <a href={grade.dataset_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-dash-accent underline underline-offset-4">The answers on Hugging Face <ExternalLink aria-hidden="true" className="h-3 w-3" /></a>}
        </p>
      </header>

      <Notices grade={grade} grades={grades} />

      <section aria-label="The score" data-testid="grade-score" className={`${BOX} px-4 pb-4 pt-5 md:px-6`}>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-[auto_auto_minmax(0,1fr)] md:gap-x-14">
          <div>
            <p className="font-serif text-[46px]/[1] font-semibold tabular-nums text-dash-heading md:text-[64px]/[1]">{s.avg_score_pct == null ? '–' : s.avg_score_pct.toFixed(1)}</p>
            <p className="mt-2 text-sm text-dash-text">{s.graded_tasks === s.total_tasks ? 'average of ' : 'published average of '}{s.graded_tasks} of {s.total_tasks} tasks{range?.isRange && <span className="block text-dash-text-muted">{range.text} <InfoTooltip content="How far the average could move with other tasks of this kind (95%), in points. It does not cover mistakes of the judge." /></span>}{range && !range.isRange && <span className="block text-dash-text-muted">{range.text}</span>}</p>
          </div>
          {all !== null && s.graded_tasks < s.total_tasks && (
            <div>
              <p className="font-serif text-[34px]/[1] font-semibold tabular-nums text-dash-heading md:pt-[22px] md:text-[42px]/[1]">{all.toFixed(1)}</p>
              <p className="mt-2 text-sm text-dash-text">with 0 for every task that has no score</p>
            </div>
          )}
          <p className="col-span-2 max-w-[520px] self-end text-sm text-dash-text-secondary md:col-span-1">
            {scoreBasisNote(grade) ?? 'Every task has a score.'}
            {others.length > 0 && ' The triangles are the published averages of the other full runs. All were given the same 220 tasks, but each average covers others of them, and some count tasks that no judge saw as 0. So the picture is not a ranking.'}
          </p>
        </div>
        {s.avg_score_pct != null && <div className="mt-5"><ScoreLine own={own} range={range?.isRange ? s.ci_pct : null} all={s.graded_tasks < s.total_tasks ? all : null} others={others} /></div>}
      </section>

      {besides.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-dash-text">
          <label htmlFor="beside">Compare with</label>
          <select id="beside" value={beside?.run.run ?? 'none'} onChange={(event) => { const next = new URLSearchParams(searchParams); next.set('with', event.target.value); setSearchParams(next, { replace: true, preventScrollReset: true }) }} className="h-9 rounded-md border border-dash-border-active bg-dash-card px-2.5 text-sm text-dash-text">
            {besides.map(({ run }) => <option key={run.run} value={run.run}>{run.model} ({run.run})</option>)}
            <option value="none">nothing</option>
          </select>
          {beside && <span className="text-dash-text-muted">Only tasks that the judge read for both{rows.some(({ marked }) => marked) ? ', without the answers that hold content of the answer key' : ''}. One answer of each model for each task.{beside.run.model === beside.run.judge && ` ${beside.run.judge} is also the judge, so here it marks its own answers.`}</span>}
        </p>
      )}

      <h2 className="sr-only">Where the points went</h2>
      <div className="grid gap-5 lg:grid-cols-2">
        {judged > 12 && <Spread rows={rows} colour={colour} note={`Of the judged tasks ${top} ${top === 1 ? 'has' : 'have'} ${NEAR_PERFECT_MIN_PCT} or more, and ${low} ${low === 1 ? 'has' : 'have'} ${NEAR_ZERO_MAX_PCT} or less.`} />}
        {judged >= 60 && known && <SectorDots rows={rows} model={own.name} colour={colour} beside={other} />}
        {judged > 0 && <Weakest rows={rows} colour={colour} beside={other} />}
        <WhyNoScore rows={rows} />
      </div>
      <OwnScores rows={rows} model={own.name} colour={colour} />
      <TaskTable rows={rows} colour={colour} beside={other?.model ?? null} experimentId={grade.experiment_id} />
      <HowJudged grade={grade} />
    </div>
  )
}

/** What a grading without a page of its run is called on the way back: the start of its name. */
const shortName = (grade: GradeResult) => (grade.grade_status === 'legacy_dummy' ? 'demo' : grade.experiment_id.split('_')[0])

/** What a reader must know before the first number. */
function Notices({ grade, grades }: { grade: GradeResult; grades: GradeIndexRow[] }) {
  const provenanceNotice = routeProvenanceNotice(
    grade.source_azure_ai_provenance_status,
    grade.experiment_id,
  )
  const owner = composedEntryOfGradeId(grade.id)
  // Why the list of gradings leaves this one out. The demo and the parts have their own lines.
  const hiddenReason = hiddenGradeReason(grade)
  const successor = hiddenReason === 'superseded' ? successorGradeFor(grade, grades) : undefined
  const derivedSource = hiddenReason === 'derived' ? derivedSourceFor(grade, grades) : undefined
  if (!(grade.grade_status === 'legacy_dummy' || hiddenReason || provenanceNotice || owner || answerKeyNote(grade.experiment_id))) return null
  return (
    <div className="space-y-2">
      {grade.grade_status === 'legacy_dummy' && (
        <div className="flex items-start gap-2 rounded-md border border-dash-text-muted/30 bg-dash-text-muted/10 px-3 py-1.5 text-sm text-dash-text">
          <BookOpen className="mt-0.5 h-4 w-4 flex-shrink-0" />
          Legacy demo grades: this page shows demonstration data, not a real grading.
        </div>
      )}
      {hiddenReason && hiddenReason !== 'demo' && hiddenReason !== 'composed_part' && (
        <div
          className="flex items-start gap-2 bg-dash-text-muted/10 text-dash-text-muted border border-dash-text-muted/30 px-3 py-1.5 rounded-md text-sm"
          data-testid="grade-hidden-reason"
          data-reason={hiddenReason}
        >
          <EyeOff className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <span>
            <span className="font-semibold">Not in the list of gradings.</span>{' '}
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
        <div className="flex items-start gap-2 bg-dash-accent/10 text-dash-accent border border-dash-accent/30 px-3 py-1.5 rounded-md text-sm">
          <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <span>
            <span className="font-bold">{GHCP_ROUTE_PROVENANCE_HEADLINE}</span>{' '}
            {provenanceNotice.description}
          </span>
        </div>
      )}
      {provenanceNotice?.kind === 'unverified' && (
        <div className="flex items-start gap-2 bg-dash-warn/10 text-dash-warn border border-dash-warn/30 px-3 py-1.5 rounded-md text-sm">
          <ShieldAlert className="h-4 w-4 mt-0.5 flex-shrink-0" />
          <span>{provenanceNotice.description}</span>
        </div>
      )}
      {owner && (
        <div className="flex items-start gap-2 rounded-md border border-dash-accent/30 bg-dash-accent/10 px-3 py-1.5 text-sm text-dash-accent" data-testid="grade-part-of">
          <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>This grading is one part of <Link to={`/grades/${owner}`} className="font-mono underline">{owner}</Link>. The score over all 220 tasks is there.</span>
        </div>
      )}
      <AnswerKeyNote experimentId={grade.experiment_id} className="" />
    </div>
  )
}
