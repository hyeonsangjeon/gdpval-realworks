import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import KeepTogether from '../charts/KeepTogether'
import Plot from '../charts/Plot'
import { written } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { inWords, listed, plural } from '../results/readResults'
import { monthName } from '../runs/readRuns'
import { modelColour } from '../../lib/modelColour'
import { dotRows } from './DotRows'
import { inList, stepOf, wrapped, type Judging } from './readJudging'
import { LINK, longDay, pageOf } from './words'

const TICKS = [0, 25, 50, 75, 100]
/** Up to this width the words stand above their row. Beside it they need more room than the short names of other charts. */
const NARROW = 620
/** The columns of words beside a row, and about how wide a letter of the small line is. */
const [LEFT, RIGHT, LETTER] = [300, 92, 6.1]

/** The same answers in every grading that they had, on one scale: how far the judging alone moves a score. */
export default function JudgedAgain({ judging: { again, checklists, gradings, all } }: { judging: Judging }) {
  const { run, model, done, lines, left, answers } = again
  const times = again.gradings.length
  const word = inWords(times).toLowerCase()
  const rows = useMemo(() => {
    const jobs = new Map(checklists.map(({ id, job }) => [id, job]))
    return again.gradings.map((grading, at) => ({
      ...grading,
      name: `${longDay(grading.day)}, ${grading.judge}`,
      step: stepOf(grading.average, again.gradings[at - 1]?.average),
      line: grading.average,
      dots: answers.map(({ id, scores }) => ({ at: scores[at], value: scores[at].toFixed(1), name: `${jobs.get(id)}, task ${id}, judged on ${longDay(grading.day)}`, same: id })),
    }))
  }, [again, answers, checklists])
  const layout = useMemo(() => (width: number) => {
    const narrow = width < NARROW
    const small = rows.map(({ changed }) => wrapped(changed, Math.floor((narrow ? width - 70 : LEFT - 20) / LETTER)))
    const above = (row: number) => (narrow ? 22 + small[row].length * 15 : 0)
    return dotRows({
      rows, ticks: TICKS, colour: modelColour(model), left: narrow ? 0 : LEFT, right: narrow ? width : width - RIGHT, height: narrow ? 46 : 62, above, gap: narrow ? 14 : 10,
      words: (row, top) => {
        const { name, average, step } = rows[row]
        const y = top - above(row)
        return (
          <>
            <text y={y + (narrow ? 13 : 16)} className="fill-dash-heading text-[14px] font-semibold">{name}</text>
            {small[row].map((line, at) => <text key={line} y={y + (narrow ? 29 + at * 15 : 34 + at * 17)} className="fill-dash-text-secondary text-[12px] md:text-[13px]">{line}</text>)}
            <text x={width} y={y + (narrow ? 13 : 32)} textAnchor="end" className={`fill-dash-heading font-serif font-semibold ${narrow ? 'text-[17px]' : 'text-[24px]'}`}>{average.toFixed(1)}</text>
            <text x={width} y={y + (narrow ? 29 : 50)} textAnchor="end" className="fill-dash-text-muted text-[12px] md:text-[13px]">{step}</text>
          </>
        )
      },
    })
  }, [rows, model])

  // The list shows the same answers with another average, because it also counts the tasks without a file of the right type.
  const listedRow = inList(gradings).find((one) => one.run === run)
  const last = rows[times - 1].average.toFixed(1)
  const missing = left.noFile + left.gap + left.aside
  const reasons = [
    ...(left.noFile ? [`${left.noFile} without a file of the right type`] : []),
    ...(left.gap ? [`${left.gap} that the judge read only in May and in the last grading`] : []),
    ...(left.aside ? [`${left.aside} that we set aside before we counted anything`] : []),
  ]
  return (
    <ResultCard
      title="What happens when the same answers are judged again?"
      lead={<>{model} did the {all} tasks once, in {monthName(done)} (<Link to={`/experiments/${run}`} className={LINK}>{run}</Link>), and its answers have been judged {word} times since. Each dot is one of the {answers.length} answers that can be compared in all {word}, and the upright line is their average. Point at a dot to see the same answer in the other rows.</>}
      note={`The checklists were the same all ${word} times. The largest step came with the same judge, when it could open the files itself and got new instructions. These records cannot say which row is nearest to the truth.${listedRow?.average != null && listedRow.zero ? ` In the list below ${run} has ${listedRow.average.toFixed(1)} and not ${last}: there, ${plural(listedRow.zero, 'task')} without a file of the right type ${listedRow.zero === 1 ? 'counts' : 'count'} as 0.` : ''}`}
      table={{
        head: ['Judged', 'Judge', 'What changed', 'Average', 'Middle', 'Answers that moved by more than 10 points'], words: [1, 2],
        about: `Only the checklist lines count that give points and that an AI model marked all ${word} times: ${written(lines[0])} of ${written(lines[1])}. So these averages are not the ones on the pages of the gradings. ${missing} of the ${all} tasks are not drawn: ${listed(reasons)}.`,
        rows: rows.map((row) => [<Link to={pageOf(row)} className={`whitespace-nowrap ${LINK}`}>{longDay(row.day)}</Link>, <KeepTogether>{row.judge}</KeepTogether>, row.changed, row.average.toFixed(1), row.middle.toFixed(1), row.moved ?? '–']),
      }}
    >
      <Plot layout={layout} alt={`${inWords(times)} rows of ${answers.length} dots, one row for each grading of the same answers. The averages are ${listed(rows.map(({ average, day }) => `${average.toFixed(1)} on ${longDay(day)}`))}.`} keys="The same answers in each grading. Use the arrow keys to go from answer to answer and from grading to grading." />
    </ResultCard>
  )
}
