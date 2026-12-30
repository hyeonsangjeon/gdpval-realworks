import { useMemo } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { BookOpen, ExternalLink, EyeOff, Info, ShieldAlert } from 'lucide-react'
import AnswerKeyNote from '../components/AnswerKeyNote'
import NotFound from '../components/NotFound'
import PageFrame, { pageAddress, tabAddress, useDebug } from '../components/PageFrame'
import InfoTooltip from '../components/common/InfoTooltip'
import HowJudged from '../components/grade/HowJudged'
import OwnScores from '../components/grade/OwnScores'
import ScoreLine from '../components/grade/ScoreLine'
import SectorDots from '../components/grade/SectorDots'
import Spread from '../components/grade/Spread'
import TaskTable from '../components/grade/TaskTable'
import Weakest from '../components/grade/Weakest'
import WhyNoScore from '../components/grade/WhyNoScore'
import { headOf, heardBy, ranAs, readGradings, rowsOf, type Gradings } from '../components/grade/readGrade'
import { LIST } from '../components/gradings/readJudging'
import type { Results } from '../components/results/readResults'
import { Title } from '../components/run/RunHead'
import { inTime } from '../components/run/readRun'
import { days } from '../components/runs/readRuns'
import { NEAR_PERFECT_MIN_PCT, NEAR_ZERO_MAX_PCT } from '../data/scoreBands'
import { relatedNoteTitle } from '../data/relatedNoteLabels'
import { JUDGE_IS_SOLVER, tooltipTexts } from '../data/tooltipTexts'
import { useGenerated } from '../hooks/useGenerated'
import { useGradeDetail } from '../hooks/useGradeDetail'
import type { GradeResult } from '../hooks/useGrades'
import { useResults } from '../hooks/useResults'
import {
  GHCP_ROUTE_PROVENANCE_HEADLINE,
  routeProvenanceNotice,
} from '../lib/gradeProvenance.js'
import { modelColour } from '../lib/modelColour'
import { OFFICIAL_GRADE_IDS, composedEntryOfGradeId } from '../lib/officialExperimentScope.js'
import { hiddenGradeReason } from '../lib/officialFilter'
import { averageOverAll, countsEveryTask, scoreBasisNote } from '../lib/scoreBasis.js'
import { scoreRange } from '../lib/scoreRange'

const BOX = 'rounded-md border border-dash-border bg-dash-card'
const LINK = 'text-dash-accent underline underline-offset-4'

/** The short name of a run, which leads to its listed grading. */
const RUN = /^exp\d+[a-z]*$/

/**
 * One grading: the score first, then where the points went, then every task, then how it was judged.
 * Its own file says all about the score, so the page waits for nothing else before it shows that.
 */
export default function GradeDetail() {
  const { gradeId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const run = RUN.test(gradeId)
  const detail = useGradeDetail(run ? undefined : gradeId)
  const { data: gradings, error } = useGenerated('gradings.json', readGradings)
  const { results, error: resultsError } = useResults()

  if (detail.status === 'ready') {
    const { grade } = detail
    return <PageFrame under="grading" title={`${titleOf(grade)} (${shortName(grade)})`}><Grade key={grade.id} grade={grade} gradings={gradings} coming={!gradings && error === null} results={results} pending={!results && !resultsError} /></PageFrame>
  }
  const listed = run && gradings?.runs.find((one) => one.run === gradeId)?.grade
  if (listed) return <PageFrame under="grading"><Navigate replace to={{ pathname: `/grades/${encodeURIComponent(listed)}`, search: searchParams.toString() }} /></PageFrame>
  if (detail.status === 'error' || (run && error !== null)) {
    return (
      <PageFrame under="grading">
        <Way />
        <p role="alert" className="mt-8 text-dash-text" data-testid="grade-load-error">
          Could not load this grade&apos;s data. Reload the page to try again.
        </p>
      </PageFrame>
    )
  }
  // The full address of a grading has up to 300 characters.
  if (detail.status === 'not_found' || (run && gradings)) return <NotFound under="grading" what={`Grade result not found. This site has no grading with the name ${gradeId.length > 24 ? `${gradeId.slice(0, 24)}…` : `${gradeId}.`}`} />
  return <PageFrame under="grading"><Way /><p role="status" className="mt-8 h-[60vh] text-dash-text-secondary">Loading the grading</p></PageFrame>
}

function Way({ here }: { here?: string }) {
  const debug = useDebug()
  return (
    <nav aria-label="Where you are" className="text-sm text-dash-text-secondary">
      <Link to={{ ...tabAddress('grading', debug), hash: `#${LIST}` }} className={LINK}>All gradings</Link>
      <span aria-hidden="true" className="px-2 text-dash-text-muted">·</span>
      <Link to={tabAddress('runs', debug)} className={LINK}>All runs</Link>
      {here && <><span aria-hidden="true" className="px-2 text-dash-text-muted">/</span>{here}</>}
    </nav>
  )
}

/** What a grading without a page of its run is called: the start of its name. */
const shortName = (grade: GradeResult) => grade.run_short_id ?? (grade.grade_status === 'legacy_dummy' ? 'demo' : grade.experiment_id.split('_')[0])
const titleOf = (grade: GradeResult) => (grade.grade_status === 'legacy_dummy' || !grade.inference_model ? grade.label : headOf(grade.inference_model, grade.summary.total_tasks, OFFICIAL_GRADE_IDS.has(grade.id)))

/**
 * `coming` as long as the words about the run are on their way, and `pending` as long as the file of the full runs is.
 * The names of the jobs and the other runs come with that one. Until then the page keeps their places free.
 */
function Grade({ grade, gradings, coming, results, pending }: { grade: GradeResult; gradings: Gradings | null; coming: boolean; results: Results | null; pending: boolean }) {
  const debug = useDebug()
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
  // Where the published average counts a task without a score as 0, the rows say so too.
  const every = useMemo(() => countsEveryTask(grade), [grade])
  const rows = useMemo(() => {
    const marked = new Set([place, otherPlace].flatMap((index) => (index === null || index < 0 ? [] : results?.runs[index].marked ?? [])))
    const found = rowsOf(grade.tasks, results?.tasks ?? [], place, otherPlace, marked)
    return found.map((row, index) => ({ ...row, ...(every && row.state === 'none' ? { state: 'zero' as const, score: 0 } : {}), task: grade.tasks[index] }))
  }, [grade, results, place, otherPlace, every])
  const others = useMemo(() => (place < 0 ? [] : (results?.runs ?? []).filter((_, index) => index !== place).map(({ model, average }) => ({ name: model, value: average, colour: modelColour(model) }))), [results, place])

  const range = scoreRange(s)
  const [all, counted] = every ? [null, s.total_tasks] : [averageOverAll(grade), s.graded_tasks]
  // The published average has two decimals. The one decimal of the page comes from the rows, so that it is not rounded twice.
  const scored = rows.filter(({ state }) => state !== 'none')
  const mean = scored.reduce((sum, { score }) => sum + (score ?? 0), 0) / scored.length
  const average = s.avg_score_pct != null && Math.abs(mean - s.avg_score_pct) < 0.0051 ? mean : s.avg_score_pct
  const own = useMemo(() => ({ name: grade.inference_model ?? 'This run', value: average ?? 0, colour }), [grade.inference_model, average, colour])
  const judged = rows.filter(({ state }) => state === 'judged').length
  const count = (test: (score: number) => boolean) => rows.filter(({ state, score }) => state === 'judged' && test(score as number)).length
  const [top, low] = [count((score) => score >= NEAR_PERFECT_MIN_PCT), count((score) => score <= NEAR_ZERO_MAX_PCT)]
  const listener = grade.judge?.perception?.audio?.model
  const heard = listener ? heardBy(grade.tasks, listener) : 0
  const known = rows.some(({ sector }) => sector)
  const full = OFFICIAL_GRADE_IDS.has(grade.id)
  const run = gradings?.runs.find((one) => one.run === shortName(grade))

  const aboutJudge = <InfoTooltip content={tooltipTexts.grading.judgeVsInference} />
  return (
    <div className="flex flex-col space-y-5">
      <header className="max-md:order-first">
        <Way here={shortName(grade)} />
        <Title id={shortName(grade)}>{titleOf(grade)}</Title>
        {(run || coming) && <p data-testid="grade-run-different" className="mt-3 min-h-6 max-w-[880px] text-base text-dash-text">{run?.different}</p>}
        <p className="mt-2 max-w-[880px] text-base text-dash-text-secondary">
          {run && <span data-testid="grade-run-ran">{ranAs(run, days(run), run.seconds === null ? null : inTime(run.seconds * 1000))} </span>}
          {grade.judge_model ? <>The judge, <span className="whitespace-nowrap">{grade.judge_model}</span>, marked {grade.tasks.some(({ scores }) => scores.length > 1) ? 'the answers' : 'each answer once'} against a checklist, where 100 is full <span className="whitespace-nowrap">marks. {aboutJudge}</span> </> : 'The judge was not recorded. '}
          {grade.judge_model && grade.judge_model === grade.inference_model && <span data-testid="judge-is-solver">{JUDGE_IS_SOLVER} </span>}
          {heard > 0 && <span data-testid="heard-by">On {heard} {heard === 1 ? 'task' : 'tasks'} <span className="whitespace-nowrap">{listener}</span> listened to the sound for it.</span>}
        </p>
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {grade.run_short_id && <Link to={pageAddress('experiments', grade.run_short_id, debug)} data-testid="grade-to-run" className={LINK}>How the run was made: {grade.run_short_id}</Link>}
          {/* The page of a run leads to its answers itself. */}
          {!grade.run_short_id && grade.dataset_url && <a href={grade.dataset_url} data-testid="grade-answers" target="_blank" rel="noopener noreferrer" className={`${LINK} inline-flex items-center gap-1`}>The answers on Hugging Face <ExternalLink aria-hidden="true" className="h-3 w-3" /></a>}
          <Link to="/notes/how-far-to-trust-an-ai-grade" className={LINK}>{relatedNoteTitle('how-far-to-trust-an-ai-grade')}</Link>
        </p>
      </header>

      <Notices grade={grade} other={gradings?.links[grade.id]} />
      <AnswerKeyNote experimentId={grade.experiment_id} className="" />

      <section aria-label="The score" data-testid="grade-score" className={`${BOX} max-md:order-first px-4 pb-4 pt-5 md:px-6`}>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-[auto_auto_minmax(0,1fr)] md:gap-x-14">
          <div>
            <p className="font-serif text-[46px]/[1] font-semibold tabular-nums text-dash-heading md:text-[64px]/[1]">{average == null ? '–' : average.toFixed(1)}</p>
            <p className="mt-2 text-sm text-dash-text">{s.total_tasks === 1 ? 'the score of the one task' : counted === s.total_tasks ? `average of all ${s.total_tasks} tasks` : `published average of ${counted} of ${s.total_tasks} tasks`}{range?.isRange && <span className="block text-dash-text-muted">{range.text} <InfoTooltip content="How far the average could move with other tasks of this kind (95%), in points. It does not cover mistakes of the judge." /></span>}{range && !range.isRange && <span className="block text-dash-text-muted">{range.text}</span>}</p>
          </div>
          {all !== null && (
            <div>
              <p className="font-serif text-[34px]/[1] font-semibold tabular-nums text-dash-heading md:pt-[22px] md:text-[42px]/[1]">{all.toFixed(1)}</p>
              <p className="mt-2 text-sm text-dash-text">with 0 for every task that has no score</p>
            </div>
          )}
          <p className="col-span-2 max-w-[520px] self-end text-sm text-dash-text-secondary empty:hidden md:col-span-1">
            {(s.graded_tasks < s.total_tasks || rows.some(({ state }) => state === 'zero')) && (scoreBasisNote(grade) ?? 'No task has a score.')}
            {(others.length > 0 || (full && pending)) && ' The triangles are the published averages of the other full runs. All got the same 220 tasks, but the averages do not cover the same ones, and some count a task that no judge saw as 0. So this is not a ranking.'}
          </p>
        </div>
        {s.avg_score_pct != null && <div className={`mt-5 ${full && pending ? 'min-h-[112px] sm:min-h-[95px]' : ''}`}><ScoreLine own={own} range={range?.isRange ? s.ci_pct : null} all={all} others={others} /></div>}
      </section>

      {pending && <p role="status" style={{ height: Math.min(1600, 300 + 50 * s.total_tasks) }} className={`${BOX} px-4 py-5 text-sm text-dash-text-secondary md:px-6`}>Loading the tasks</p>}
      {besides.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-dash-text">
          <label htmlFor="beside">Compare with</label>
          <select id="beside" value={beside?.run.run ?? 'none'} onChange={(event) => { const next = new URLSearchParams(searchParams); next.set('with', event.target.value); setSearchParams(next, { replace: true, preventScrollReset: true }) }} className="dash-field">
            {besides.map(({ run }) => <option key={run.run} value={run.run}>{run.model} ({run.run})</option>)}
            <option value="none">nothing</option>
          </select>
          {beside && <span className="text-dash-text-muted">Only tasks that the judge read for both{rows.some(({ marked }) => marked) ? ', without the answers that hold content of the answer key' : ''}. One answer of each model for each task.{beside.run.model === beside.run.judge && ` ${beside.run.judge} is also the judge, so here it marks its own answers.`}</span>}
        </p>
      )}

      {!pending && (judged > 12 || rows.some(({ state }) => state !== 'judged')) && (
        <>
          <h2 className="sr-only">Where the points went</h2>
          <div className="grid gap-5 lg:grid-cols-2 lg:[&>:first-child:nth-last-child(odd)]:col-span-2">
            {judged > 12 && <Spread rows={rows} colour={colour} note={`${top || 'None'} of the judged tasks ${top === 1 ? 'has' : 'have'} ${NEAR_PERFECT_MIN_PCT} or more, and ${low || 'none'} ${low === 1 ? 'has' : 'have'} ${NEAR_ZERO_MAX_PCT} or less.`} />}
            {judged >= 60 && known && <SectorDots rows={rows} model={own.name} colour={colour} beside={other} />}
            {judged > 12 && <Weakest rows={rows} colour={colour} beside={other} run={grade.run_short_id ?? null} />}
            <WhyNoScore rows={rows} />
          </div>
        </>
      )}
      {!pending && <OwnScores rows={rows} model={own.name} colour={colour} />}
      {!pending && <TaskTable rows={rows} colour={colour} beside={other?.model ?? null} experimentId={grade.experiment_id} grading={grade.id} run={grade.run_short_id ?? null} />}
      <HowJudged grade={grade} />
    </div>
  )
}

/** What a reader must know before the first number. `other` is the grading that replaced this one, or the one that it was recomputed from. */
function Notices({ grade, other }: { grade: GradeResult; other: string | undefined }) {
  const debug = useDebug()
  const provenanceNotice = routeProvenanceNotice(
    grade.source_azure_ai_provenance_status,
    grade.experiment_id,
  )
  const owner = composedEntryOfGradeId(grade.id)
  // Why the list of gradings leaves this one out. The demo and the parts have their own lines.
  const hiddenReason = hiddenGradeReason(grade)
  if (!(grade.grade_status === 'legacy_dummy' || hiddenReason || provenanceNotice || owner)) return null
  return (
    <div className="space-y-2 max-md:order-first">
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
            {hiddenReason === 'superseded' && (other ? (
              <>
                A <Link to={pageAddress('grades', other, debug)} title={other} className="underline">later grading</Link> of the same run, with the same judge and checklist, replaced this one.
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
                {other ? (
                  <Link to={pageAddress('grades', other, debug)} title={other} className="underline">the earlier grading</Link>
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
            GitHub Copilot reported how many tokens the model used, but not what they cost.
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
          <span>This grading is one part of <Link to={pageAddress('grades', owner, debug)} className="font-mono underline">{owner}</Link>. The score over all 220 tasks is there.</span>
        </div>
      )}
    </div>
  )
}
