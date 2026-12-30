import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import Plot from '../charts/Plot'
import { written } from '../charts/view'
import { pageAddress, tabAddress } from '../PageFrame'
import ResultCard from '../results/ResultCard'
import { inWords, listed, plural } from '../results/readResults'
import { monthName } from '../runs/readRuns'
import { useIsMobile } from '../../hooks/useIsMobile'
import { modelColour } from '../../lib/modelColour'
import { dotRows } from './DotRows'
import { inList, stepOf, wrapped, type Judging } from './readJudging'
import { LINK, longDay } from './words'

const TICKS = [0, 25, 50, 75, 100]
/** Up to this width the words stand above their row. Beside it they need more room than the short names of other charts. */
const NARROW = 620
/** The columns of words beside a row, and about how wide a letter of the small line is. */
const [LEFT, RIGHT, LETTER] = [300, 128, 6.1]

/** The same answers in every grading that they had, on one scale: how far the judging alone moves a score. */
export default function JudgedAgain({ judging: { again, checklists, gradings, all }, debug }: { judging: Judging; debug: boolean }) {
  const { run, model, done, lines, left, fitted, answers } = again
  const phone = useIsMobile()
  const times = again.gradings.length
  const word = inWords(times).toLowerCase()
  const rows = useMemo(() => {
    const jobs = new Map(checklists.map(({ id, job }) => [id, job]))
    const days = again.gradings.map(({ day }) => longDay(day))
    // The box of a dot can cover the other rows, so it has the scores of all of them.
    const every = new Map(answers.map(({ id, scores }) => [id, scores.map((score, at) => `${score.toFixed(1)} on ${days[at]}`)]))
    return again.gradings.map((grading, at) => ({
      ...grading,
      name: `${longDay(grading.day)}, ${grading.judge}`,
      step: stepOf(grading.average, again.gradings[at - 1]?.average),
      line: grading.average,
      dots: answers.map(({ id, scores }) => ({ at: scores[at], value: `${scores[at].toFixed(1)} on ${days[at]}`, name: `${jobs.get(id)}, task ${id}. All ${times} scores: ${listed(every.get(id) as string[])}`, same: id })),
    }))
  }, [again, answers, checklists, times])
  const layout = useMemo(() => (width: number) => {
    const narrow = width < NARROW
    const small = rows.map(({ changed }, row) => wrapped(changed, Math.floor((narrow ? width - (row === 1 ? 156 : 100) : LEFT - 20) / LETTER)))
    const above = (row: number) => (narrow ? 22 + small[row].length * 15 : 0)
    return dotRows({
      rows, ticks: TICKS, colour: modelColour(model), left: narrow ? 0 : LEFT, right: narrow ? width : width - RIGHT, height: narrow ? 46 : 62, above, gap: narrow ? 14 : 16,
      words: (row, top) => {
        const { name, average, step } = rows[row]
        const y = top - above(row)
        return (
          <>
            <text y={y + (narrow ? 13 : 16)} className="fill-dash-heading text-[14px] font-semibold">{name}</text>
            {small[row].map((line, at) => <text key={line} y={y + (narrow ? 29 + at * 15 : 34 + at * 17)} className="fill-dash-text-secondary text-[12px] md:text-[13px]">{line}</text>)}
            <text x={width} y={y + (narrow ? 13 : 32)} textAnchor="end" className={`fill-dash-heading font-serif font-semibold ${narrow ? 'text-[17px]' : 'text-[24px]'}`}>{average.toFixed(1)}</text>
            <text x={width} y={y + (narrow ? 29 : 50)} textAnchor="end" className="fill-dash-text-muted text-[12px] md:text-[13px]">{step}{narrow && row === 1 && ' than above'}</text>
            {!narrow && row === 1 && <text x={width} y={y + 66} textAnchor="end" className="fill-dash-text-muted text-[12px] md:text-[13px]">than the row above</text>}
          </>
        )
      },
    })
  }, [rows, model])

  // The list shows the same answers with another average, because it also counts the tasks whose answer the judge did not read.
  const listedRow = inList(gradings).find((one) => one.run === run)
  const last = rows[times - 1].average.toFixed(1)
  const missing = left.notRead + left.gap + left.aside
  const reasons = [
    ...(left.notRead ? [`${left.notRead} that count as 0 in the last grading, because the judge read no answer to them`] : []),
    ...(left.gap ? [`${left.gap} that the judge read only in May and in the last grading`] : []),
    ...(left.aside ? [`${left.aside} that we set aside before we counted anything`] : []),
  ]
  return (
    <ResultCard
      title="What happens when the same answers are judged again?"
      lead={<>{model} did the {all} tasks once, in {monthName(done)} (<Link to={pageAddress('experiments', run, debug)} className={LINK}>{run}</Link>), and its answers have been judged in full {word} times since. Each dot is one of the {answers.length} answers that can be compared in all {word}, and the upright line is their average. Point at a dot to follow its answer through all rows.</>}
      note={<>The checklists were the same all {word} times. The largest step came with the same judge, when three things had changed at once: our program now picked the files that are the answer, the judge opened them itself, and it had new instructions. These records cannot say which row is nearest to the truth.{listedRow?.average != null && listedRow.zero > 0 && <> In the list below {run} has {listedRow.average.toFixed(1)} and not {last}: there, {plural(listedRow.zero, 'task')} {listedRow.zero === 1 ? 'counts' : 'count'} as 0 because the judge read no answer to {listedRow.zero === 1 ? 'it' : 'them'}. <Link to={tabAddress('results', debug)} className={LINK}>Results</Link> says why.</>}</>}
      table={{
        head: phone ? ['Judged', 'Average', 'Middle', 'Moved by over 10'] : ['Judged', 'What changed', 'Average', 'Middle', 'Moved by over 10'], words: phone ? [] : [1],
        about: [
          `Only the checklist lines count that give points and that an AI model marked all ${word} times: ${written(lines[0])} of ${written(lines[1])}. So these averages are not the ones on the pages of the gradings.`,
          'The last column is how many answers moved by more than 10 points from the row above.',
          ...again.gradings.flatMap(({ day, with: others }) => (others ? [`On ${longDay(day)} two more models marked: ${others}.`] : [])),
          `${missing} of the ${all} tasks are not drawn: ${listed(reasons)}.`,
          ...(fitted ? [`For ${fitted.answers} of the ${left.notRead} the files fitted the task. The judge read them on ${listed(fitted.days.map(longDay))} and gave ${Math.round(fitted.least)} to ${Math.round(fitted.most)} points. Since then our program has put them aside by mistake.`] : []),
        ].join(' '),
        rows: rows.map((row) => [<><Link to={pageAddress('grades', row.grade, debug)} className={`whitespace-nowrap ${LINK}`}>{longDay(row.day)}</Link><span className="block text-dash-text-muted">{row.judge}</span></>, ...(phone ? [] : [row.changed]), row.average.toFixed(1), row.middle.toFixed(1), row.moved ?? '–']),
      }}
    >
      <Plot layout={layout} alt={`${inWords(times)} rows of ${answers.length} dots, one row for each grading of the same answers. The averages are ${listed(rows.map(({ average, day }) => `${average.toFixed(1)} on ${longDay(day)}`))}.`} keys="The same answers in each grading. The left and right keys go from answer to answer, and up and down to the same answer in another grading." />
    </ResultCard>
  )
}
