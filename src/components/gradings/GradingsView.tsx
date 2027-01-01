import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { tabAddress } from '../PageFrame'
import KeepTogether from '../charts/KeepTogether'
import { useGenerated } from '../../hooks/useGenerated'
import { cameBack } from '../../hooks/useKeptPlace'
import { relatedNoteTitle } from '../../data/relatedNoteLabels'
import Checklists from './Checklists'
import Experts from './Experts'
import GradingList from './GradingList'
import JudgedAgain from './JudgedAgain'
import JudgingSteps from './JudgingSteps'
import OneAnswer from './OneAnswer'
import ScoreMoves from './ScoreMoves'
import { LIST, inList, readJudging, steadiness, type Judging } from './readJudging'
import { LINK, NOTE, longDay } from './words'

const TITLE = 'font-serif font-semibold tracking-[-0.3px] text-dash-heading text-balance'

/** How the answers were judged, how far a score can be trusted, and every grading in one list. */
export default function GradingsView({ debug }: { debug: boolean }) {
  const { data: judging, error } = useGenerated('judging.json', readJudging)
  // The page of a grading leads back to the list. The cards above it would push it away, so this waits for them.
  const { hash } = useLocation()
  const drawn = judging !== null
  useEffect(() => { if (drawn && hash === `#${LIST}` && !cameBack()) toList() }, [drawn, hash])
  return (
    <div className="space-y-5">
      <header className="max-w-[880px]">
        <h2 className={`${TITLE} text-[28px]/[1.15] md:text-[40px]/[1.12]`}>How the answers were judged</h2>
        <p className="mt-3 text-base text-dash-text-secondary">
          The answers are files, too many to check by hand, so an AI model is the judge. It reads the files and marks them against a checklist that OpenAI published with the task. A score of 80 means 80 of every 100 points on that checklist. It does not mean that 80% of the job was done.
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
            {judging.example && <OneAnswer example={judging.example} debug={debug} />}
            <Checklists judging={judging} />
          </div>
          <div className="max-w-[880px] pt-3">
            <h2 className={`${TITLE} text-[24px]/[1.15] md:text-[30px]/[1.15]`}>How far can you trust a score?</h2>
            <Trust judging={judging} debug={debug} />
          </div>
          <JudgedAgain judging={judging} debug={debug} />
          <ScoreMoves changes={judging.changes} />
          <div className="grid gap-5 lg:grid-cols-2">
            <Experts judging={judging} />
            <Limits judging={judging} />
          </div>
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

/** The answer in short, before the charts that show it: how far a score moves with the same judge, with anything else, and with another answer. */
function Trust({ judging: { changes, redone }, debug }: { judging: Judging; debug: boolean }) {
  const { near, again, other } = steadiness(changes)
  return (
    <>
      <p className="mt-2 text-base text-dash-text-secondary">Give or take a few points. When the same judge marked the same answers again, {near} of 100 scores moved by 2 points or less, the others by up to {again.one.toFixed(1)}, and the averages by less than {Math.ceil(again.average)}. With another judge, or after a larger change in our program, an average moved by up to {Math.round(other.average)} points and a single score by up to {Math.round(other.one)}.</p>
      <p className="mt-2 text-sm text-dash-text-secondary">The next two charts show this for answers that stayed the same. A new answer moves a score too: <KeepTogether>{redone.model}</KeepTogether> did the same {redone.tasks} tasks twice, and its two scores were {redone.middle.toFixed(1)} points apart in the middle, and more than 10 points for {redone.far} tasks (<Link to={`/notes/${NOTE}`} className={LINK}>our note on this</Link>). How far six runs over the same five tasks lie apart is on <Link to={tabAddress('runs', debug)} className={LINK}>Runs</Link>.</p>
    </>
  )
}

/** What no number on this page can say. */
function Limits({ judging: { second, setAside } }: { judging: Judging }) {
  return (
    <section aria-labelledby="limits" className="flex flex-col rounded-md border border-dash-border bg-dash-card px-4 pb-4 pt-4 md:px-6 md:pt-5">
      <h3 id="limits" className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading text-balance">What these scores cannot tell you</h3>
      <dl className="mt-3 grid gap-x-7 gap-y-4 text-sm text-dash-text-secondary md:grid-cols-2 lg:grid-cols-1 lg:gap-y-5">
        <Limit name="Whether a mark is right">There is no list of the right marks. The charts above show how steady the judging is, not how often it is right.</Limit>
        <Limit name="Whether the judge is kind to its own model">{`We asked a second judge, ${second.judge}. To ${second.own.answers} answers of gpt-5.6-sol it gave ${second.own.less.toFixed(1)} points less than gpt-5.6-sol had given, and ${second.other.less.toFixed(1)} less to ${second.other.answers} answers of gpt-6-astra. That is too few to say either way.`}</Limit>
        <Limit name="Whether the judge saw every file">{`It sees only what our program shows it. Of ${setAside.answers} answers that it graded between ${longDay(setAside.from)} and ${longDay(setAside.to)}, those of the experts included, at least ${setAside.files} had a file that the task asked for but that our program had put aside. The judge counted it as missing.`}</Limit>
        <Limit name="What people would say">The checklist score is our own method. In the official measure of OpenAI people put two results side by side and choose one.</Limit>
      </dl>
      <p className="mt-4 text-sm text-dash-text-secondary lg:mt-auto lg:border-t lg:border-dash-border-subtle lg:pt-3">The evidence is in the note <Link to={`/notes/${NOTE}`} className={LINK}>{relatedNoteTitle(NOTE)}</Link></p>
    </section>
  )
}
const Limit = ({ name, children }: { name: string; children: string }) => <div><dt className="font-semibold text-dash-heading">{name}</dt><dd className="mt-0.5"><KeepTogether>{children}</KeepTogether></dd></div>
