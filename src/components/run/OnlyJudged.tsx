import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageFrame, { pageAddress, useDebug } from '../PageFrame'
import RunLinks from '../common/RunLinks'
import { plural } from '../results/readResults'
import { Title, Way } from './RunHead'
import { inTime, onDays } from './readRun'
import { JUDGE_IS_SOLVER } from '../../data/tooltipTexts'
import type { RunFile } from '../../hooks/useRun'

const LINK = 'inline-flex items-center gap-1.5 text-dash-accent underline underline-offset-4'

/** A run that was judged but left no report of its own on this site. Its address says what the list of all runs knows about it, and leads on to its scores. */
export default function OnlyJudged({ file: { run, about, different, scores, went, part_of: whole } }: { file: RunFile }) {
  const debug = useDebug()
  if (!scores) return null
  // A part without a line of its own only says whose part it is, and the box says that too.
  const line = whole && different?.includes(whole) ? null : different
  return (
    <PageFrame under="runs" title={`${scores.model ?? 'A run'}, ${run}`}>
      <Way here={run} />
      <Title id={run}>{`${scores.model ?? 'A run'} on ${plural(scores.tasks, 'task')}`}</Title>
      {line && <p data-testid="run-different" className="mt-3 max-w-[760px] text-base text-dash-text"><RunLinks>{line}</RunLinks></p>}
      <div data-testid="only-judged" className="mt-6 max-w-[880px] space-y-4 rounded-md border border-dash-border bg-dash-card px-4 py-5 text-base text-dash-text md:px-6">
        {went && <Went went={went} tasks={scores.tasks} />}
        <p>Its answers were judged: {scores.judged === scores.tasks ? (scores.tasks === 1 ? 'the task has a score' : `all ${scores.tasks} tasks have a score`) : `${scores.judged} of ${scores.tasks} tasks have a score`}.{scores.model && scores.model === went?.judge && ` ${JUDGE_IS_SOLVER}`}</p>
        <p><Link to={pageAddress('grades', scores.grade, debug)} data-testid="run-to-grade" className={LINK}>See the scores <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link></p>
        {whole && <p>Its answers are also a part of <Link to={pageAddress('experiments', whole, debug)} data-testid="part-of" className="text-dash-accent underline underline-offset-4">{whole}</Link>, which reads several runs as one.</p>}
        {!scores.listed && <p className="text-sm text-dash-text-secondary">{whole ? `The list of gradings shows ${whole} as a whole, so this part has no line of its own there.` : 'The list of gradings leaves this run out.'}</p>}
        {about && !line && !whole && <p className="text-sm text-dash-text-secondary">Its settings file says: {about}</p>}
        <p className="text-sm text-dash-text-secondary">This site has no report of this run, so there is no more to show.</p>
      </div>
    </PageFrame>
  )
}

/** The line of the run in the list of all runs, as figures. */
function Went({ went: { finished, seconds, from, date, dayOfJudging, score, counted, read, judge }, tasks }: { went: NonNullable<RunFile['went']>; tasks: number }) {
  const zeros = (counted ?? 0) - (read ?? 0)
  return (
    <dl data-testid="run-went" className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
      <Figure name="Finished" value={<>{finished} <Small>of {tasks}</Small></>}>{finished === tasks ? 'Every task ended with an answer.' : `${plural(tasks - finished, 'task')} ended without an answer.`}</Figure>
      {score !== null && <Figure name="Judged score" value={<>{score.toFixed(1)} <Small>of 100</Small></>}>The average of {counted === tasks ? (tasks === 1 ? 'its one task' : `all ${tasks} tasks`) : `${counted} of ${tasks} tasks`}{judge && <>, given by <span className="whitespace-nowrap">{judge}</span></>}.{zeros > 0 && ` ${zeros} of them counted as 0.`}</Figure>}
      <Figure name="Time" value={seconds === null ? '–' : inTime(seconds * 1000)}>{seconds === null ? 'It was not recorded.' : 'From start to end.'}</Figure>
      <Figure name="Date" value={onDays(date)}>{dayOfJudging ? 'The day of the judging. Nobody recorded when the run ran.' : from === date ? 'The day on which it started.' : `It started on ${onDays(from)}.`}</Figure>
    </dl>
  )
}

const Small = ({ children }: { children: ReactNode }) => <span className="text-[max(12px,0.62em)] font-normal text-dash-text-secondary">{children}</span>

function Figure({ name, value, children }: { name: string; value: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-dash-text-secondary">{name}</dt>
      <dd><p className="mt-1 whitespace-nowrap font-serif text-[length:clamp(18px,5.4vw,26px)] font-semibold leading-[1.15] tabular-nums text-dash-heading">{value}</p><p className="mt-1.5 text-sm/[1.45] text-dash-text-secondary">{children}</p></dd>
    </div>
  )
}
