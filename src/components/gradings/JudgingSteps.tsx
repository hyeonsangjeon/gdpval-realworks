import { useId, type ReactNode } from 'react'
import KeepTogether from '../charts/KeepTogether'
import { written } from '../charts/view'
import { ends, inList, plain, shareOfMarks, totalsOf, type Judging } from './readJudging'
import { judgeWords } from './words'

/** How one task is judged, in four steps, each with what it came to over all gradings of the list. */
export default function JudgingSteps({ judging: { gradings, checklists, marks, example, oneChecklist } }: { judging: Judging }) {
  const id = useId()
  const list = inList(gradings)
  const { read, tasks } = totalsOf(list)
  const lines = ends(checklists.map((task) => task.lines))
  const share = shareOfMarks(marks)
  const taking = checklists.reduce((sum, task) => sum + task.taking, 0)
  const all = checklists.reduce((sum, task) => sum + task.lines, 0)
  const [worth, given] = [0, 1].map((at) => (example?.lines ?? []).reduce((sum, line) => sum + line[at], 0))
  return (
    <section aria-labelledby={id} data-card className="rounded-md border border-dash-border bg-dash-card px-4 pb-4 pt-4 md:px-6 md:pt-5">
      <h3 id={id} className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading">How one task is judged</h3>
      <p className="mt-1 text-sm text-dash-text-secondary">The same four steps every time. The first and the third number are counted over the {list.length} gradings in the list below, where the same task can come up more than once. The second is over the {checklists.length} checklists{example && ', and the fourth is one answer'}.</p>
      <ol className="mt-4 md:flex md:gap-3.5">
        <Step number={1} name="The files" figure={`${written(read)} of ${written(tasks)}`} below="tasks had an answer that the judge read">The model hands in files, such as a report, a table or slides. Our program picks the ones that are the answer and lets the judge open them.</Step>
        <Step number={2} name="The checklist" figure={`${lines.least} to ${lines.most}`} below={`lines, ${plain(lines.middle)} in the middle`}>Every task has a checklist of its own{oneChecklist && ', the same for every model'}. The judge goes through it line by line.</Step>
        <Step number={3} name="The marks" figure={`${share.met} of 100`} below={`lines were met, and ${share.partly} partly met`}>A line is met, partly met or not met. Where a line asks how something looks or sounds, an AI looks or listens first and writes down what it finds.</Step>
        <Step number={4} name="The score" last figure={example ? `${plain(given)} of ${worth}` : '0 to 100'} below={example ? `points make ${example.score.toFixed(1)}, as in the example below` : 'the share of the points that were given'}>A line is worth points, mostly 1 or 2. The points given, out of all points on the checklist, make the score from 0 to 100.</Step>
      </ol>
      <p className="mt-3 text-sm text-dash-text-muted"><KeepTogether>{judgeWords(list)}</KeepTogether> Of the {written(all)} lines on all {checklists.length} checklists, {written(taking)} take points away for a mistake. A line that the judge could not mark is left out of the score: {written(marks.open)} of the {written(marks.lines)} lines in these gradings.</p>
    </section>
  )
}

/** Side by side with an arrow to the next one, and on a phone one below the other along a line. */
function Step({ number, name, figure, below, last = false, children }: { number: number; name: string; figure: string; below: string; last?: boolean; children: ReactNode }) {
  return (
    <li data-step={number} className="relative min-w-0 flex-1 border-l-2 border-dash-border-active pb-4 pl-4 last:pb-1 md:flex md:flex-col md:border-0 md:pb-0 md:pl-0 md:pr-6 md:last:pb-0">
      <p aria-hidden="true" className="text-[13px] font-semibold text-dash-text-muted">{number}</p>
      <h4 className="font-serif text-[17px] font-semibold text-dash-heading">{name}</h4>
      <p className="mt-1 text-pretty text-sm text-dash-text-secondary">{children}</p>
      <p className="mt-2 md:mt-auto md:pt-3"><strong className="block whitespace-nowrap font-serif text-[26px]/[1.1] font-semibold tabular-nums text-dash-heading">{figure}</strong><span className="mt-1.5 block text-[13px]/[18px] text-dash-text-muted md:min-h-[36px] xl:min-h-0">{below}</span></p>
      {!last && <span aria-hidden="true" className="absolute right-1 top-[21px] hidden text-dash-text-muted md:block">→</span>}
    </li>
  )
}
