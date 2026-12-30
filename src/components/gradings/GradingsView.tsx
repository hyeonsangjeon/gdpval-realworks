import { Link } from 'react-router-dom'
import { tabAddress } from '../PageFrame'
import KeepTogether from '../charts/KeepTogether'
import { useGenerated } from '../../hooks/useGenerated'
import { relatedNoteTitle } from '../../data/relatedNoteLabels'
import Checklists from './Checklists'
import Experts from './Experts'
import GradingList, { LIST } from './GradingList'
import JudgedAgain from './JudgedAgain'
import JudgingSteps from './JudgingSteps'
import OneAnswer from './OneAnswer'
import OtherMarks from './OtherMarks'
import { inList, mean, readJudging, type Judging } from './readJudging'
import { LINK } from './words'

const NOTE = 'how-far-to-trust-an-ai-grade'
const TITLE = 'font-serif font-semibold tracking-[-0.3px] text-dash-heading text-balance'

/** How the answers were judged, how far a score can be trusted, and every grading in one list. */
export default function GradingsView({ debug }: { debug: boolean }) {
  const { data: judging, error } = useGenerated('judging.json', readJudging)
  return (
    <div className="space-y-5">
      <header className="max-w-[880px]">
        <h2 className={`${TITLE} text-[28px]/[1.15] md:text-[40px]/[1.12]`}>How the answers were judged</h2>
        <p className="mt-3 text-base text-dash-text-secondary">
          The answers are files, too many to check by hand, so an AI model is the judge. It reads the files and marks them against a checklist that OpenAI published with the task. A score of 80 means 80 of every 100 points on that checklist. It does not mean that 80% of the job was done{judging && `: the answers of experts to ${judging.experts.scores.length} of these tasks got ${mean(judging.experts.scores.map(([, score]) => score)).toFixed(1)} on average`}.
        </p>
        <p className="mt-2 text-sm text-dash-text-secondary">
          The scores of the full runs are on <Link to={tabAddress('results', debug)} className={LINK}>Results</Link>, and what was different in each run is on <Link to={tabAddress('runs', debug)} className={LINK}>Runs</Link>.{judging && <> The list of <button type="button" onClick={toList} className={LINK}>all {inList(judging.gradings).length} gradings</button> is at the end of this page.</>}
        </p>
      </header>
      {error && <p role="alert" className="rounded-md border border-dash-border bg-dash-card p-5 text-dash-text">The gradings could not be loaded ({error}). Reload the page to try again.</p>}
      {!judging && !error && <p role="status" className="h-[760px] rounded-md border border-dash-border bg-dash-card p-5 text-dash-text-secondary">Loading the gradings</p>}
      {judging && (
        <>
          <JudgingSteps judging={judging} />
          <div className={`grid gap-5 ${judging.example ? 'lg:grid-cols-2' : ''}`}>
            {judging.example && <OneAnswer example={judging.example} />}
            <Checklists judging={judging} />
          </div>
          <div className="max-w-[880px] pt-3">
            <h2 className={`${TITLE} text-[24px]/[1.15] md:text-[30px]/[1.15]`}>How far can you trust a score?</h2>
            <p className="mt-2 text-base text-dash-text-secondary">Four things can move a score: another judge, a change in our program, another answer, and chance. In the next two charts the answers stay the same, so only the judging can move a score. There is no list of the right marks, so these charts show how steady the judging is, not how often it is right. How much the answers themselves change from run to run is on <Link to={tabAddress('runs', debug)} className={LINK}>Runs</Link>.</p>
          </div>
          <JudgedAgain judging={judging} />
          <div className="grid gap-5 lg:grid-cols-2">
            <OtherMarks changes={judging.changes} />
            <Experts judging={judging} />
          </div>
          <Limits judging={judging} />
          <GradingList gradings={judging.gradings} all={judging.all} debug={debug} />
        </>
      )}
    </div>
  )
}

/** The focus goes along, so that the keyboard goes on from the list. */
function toList() {
  const heading = document.getElementById(LIST)
  heading?.scrollIntoView({ behavior: 'instant' })
  heading?.focus({ preventScroll: true })
}

/** What no number on this page can say. */
function Limits({ judging: { second, setAside } }: { judging: Judging }) {
  return (
    <section aria-labelledby="limits" className="rounded-md border border-dash-border bg-dash-card px-4 pb-4 pt-4 md:px-6 md:pt-5">
      <h3 id="limits" className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading">What these scores cannot tell you</h3>
      <dl className="mt-3 grid gap-x-7 gap-y-3.5 text-sm text-dash-text-secondary md:grid-cols-3">
        <Limit name="Whether the judge is kind to its own model">{`We asked a second judge, ${second.judge}. It gave ${second.own.less.toFixed(1)} points less to ${second.own.answers} answers of gpt-5.6-sol and ${second.other.less.toFixed(1)} less to ${second.other.answers} answers of gpt-6-astra. That is too few to say either way.`}</Limit>
        <Limit name="Whether the judge saw every file">{`It sees only what our program shows it. In at least ${setAside[0]} of ${setAside[1]} answers our program had put aside a file that the task asked for, and the judge counted it as missing.`}</Limit>
        <Limit name="What people would say">The checklist score is our own method. In the official measure of OpenAI people put two results side by side and choose one.</Limit>
      </dl>
      <p className="mt-3 text-sm text-dash-text-secondary">The evidence is in the note <Link to={`/notes/${NOTE}`} className={LINK}>{relatedNoteTitle(NOTE)}</Link></p>
    </section>
  )
}
const Limit = ({ name, children }: { name: string; children: string }) => <div><dt className="font-semibold text-dash-heading">{name}</dt><dd className="mt-0.5"><KeepTogether>{children}</KeepTogether></dd></div>
