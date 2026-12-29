import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageFrame from '../PageFrame'
import { Title, Way } from './RunHead'
import type { RunFile } from '../../hooks/useRun'

const LINK = 'inline-flex items-center gap-1.5 text-dash-accent underline underline-offset-4'

/** A run that was judged but left no report of its own on this site. Its address leads on to what there is. */
export default function OnlyJudged({ file: { run, about, different, scores, part_of: whole } }: { file: RunFile }) {
  if (!scores) return null
  return (
    <PageFrame under="runs" title={`${scores.model ?? 'A run'}, ${run}`}>
      <Way here={run} />
      <Title id={run}>{`${scores.model ?? 'A run'} on ${scores.tasks} ${scores.tasks === 1 ? 'task' : 'tasks'}`}</Title>
      {different && <p data-testid="run-different" className="mt-3 max-w-[760px] text-base text-dash-text">{different}</p>}
      <div data-testid="only-judged" className="mt-6 max-w-[720px] space-y-4 rounded-md border border-dash-border bg-dash-card px-4 py-5 text-base text-dash-text md:px-6">
        <p>This site has no report of this run, so it cannot show how the run went. Its answers were judged: {scores.judged === scores.tasks ? (scores.tasks === 1 ? 'the task has a score' : `all ${scores.tasks} tasks have a score`) : `${scores.judged} of ${scores.tasks} tasks have a score`}.</p>
        <p><Link to={`/grades/${encodeURIComponent(scores.grade)}`} data-testid="run-to-grade" className={LINK}>See the scores <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link></p>
        {whole && <p>Its answers are also a part of <Link to={`/experiments/${whole}`} data-testid="part-of" className="text-dash-accent underline underline-offset-4">{whole}</Link>, which reads several runs as one.</p>}
        {!scores.listed && <p className="text-sm text-dash-text-secondary">{whole ? `The list of gradings shows ${whole} as a whole, so this part has no line of its own there.` : 'The list of gradings leaves this run out.'}</p>}
        {about && !different && <p className="text-sm text-dash-text-secondary">Its settings file says: {about}</p>}
      </div>
    </PageFrame>
  )
}
