import { plural } from '../results/readResults'
import { deniesSecondTries, plainText } from './readRun'
import type { Again } from '../../hooks/useRun'
import type { Narrative } from '../../types/report'

const PARTS = [['overview', 'What happened'], ['quality_analysis', 'About the quality'], ['failure_patterns', 'About the failures'], ['recommendations', 'What it recommends']] as const
/** Another page can link to the texts: /experiments/exp025#ai-text opens them. */
export const AI_TEXT = 'ai-text'
export const hasText = (narrative: Partial<Narrative> | undefined) => PARTS.some(([field]) => narrative?.[field])

/** The texts of the report. An AI wrote them, so what it got wrong about the scores is said before them. */
export default function WrittenByAI({ narrative, score, again }: { narrative: Partial<Narrative>; score: number | null; again: Again }) {
  const texts = PARTS.map(([field, title]) => ({ field, title, text: narrative[field] ?? '' })).filter(({ text }) => text)
  // It read a missing score as 0 (exp030, exp031), and it calls the model's own score "LLM-evaluated quality", which reads as the judge's.
  const misread = score === null && texts.some(({ text }) => /(^|[^\d.])0(\.0)?\/10/.test(text))
  const named = score !== null && texts.some(({ text }) => /LLM-evaluated|Self-QA/i.test(text))
  // The record that it read counts only whole rounds, not the tries inside a run (exp034).
  const denied = again !== null && again.tasks > 0 && texts.some(({ text }) => deniesSecondTries(text))
  return (
    <div id={AI_TEXT} className="max-w-[820px] space-y-5 text-sm leading-relaxed">
      <p className="text-dash-text-secondary" data-testid="about-the-text" data-misread={misread || undefined}>
        An AI wrote these texts from the figures of the run. Read its reasons and its advice as its opinion.
        {misread && ' This run never scored itself: where a text gives a Self-QA score of 0, there was no score.'}
        {denied && <span data-testid="tries-denied"> Where a text says that no task was tried again, it is wrong: {plural(again.tasks, 'task was', 'tasks were')} tried again inside the run, and {again.finished} of them finished then.</span>}
        {named && ' "LLM-evaluated quality" and "Self-QA" mean the score that the model gave its own answers.'}
      </p>
      {texts.map(({ field, title, text }) => (
        <section key={field}>
          <h3 className="mb-1 font-semibold text-dash-heading">{title}</h3>
          <p className="whitespace-pre-line text-dash-text [overflow-wrap:anywhere]">{plainText(text)}</p>
        </section>
      ))}
    </div>
  )
}
