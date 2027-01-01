import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { pageAddress, useDebug } from '../PageFrame'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard from './ResultCard'
import { plural, points, span, unreadInPair, way, type Results } from './readResults'
import { modelColour } from '../../lib/modelColour'
import { answerKeyNote } from '../../lib/scoreBasis.js'

/** Where the first card leads. */
export const APART = 'apart'
const [TOP, FLOOR, HEIGHT] = [20, 316, 356]

/** What the record of a comparison says about its gap, by the two runs. A new pair says only what its numbers say. */
const RECORDS: Record<string, { said: string; href: string }> = {
  'exp042 exp059': {
    said: 'Almost all of the gap lies on tasks where gpt-6-astra wrote that it could not reach the web. As far as our records show, neither model could reach it, so web access is very likely not the difference. An earlier test on 42 tasks went the other way. And we had set no threshold beforehand.',
    href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/main/batch-runner/docs/run_records/astra220_readout_20261224.md',
  },
  'exp059 exp065': {
    said: 'By our rules these tasks do not show a gap between the two, and that does not prove that there is none. When a task that a model lost counts as 0, the gap points the other way, so we call neither model higher. One 0 of gpt-6.2-astra is a fault of our own grader: the task allows a PDF, and the grader looked for a Word file.',
    href: 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/main/batch-runner/docs/run_records/astra62_220_readout_20270102.md',
  },
}

/** How far the two newest full runs lie apart, task by task. */
export default function GapBars({ results }: { results: Results }) {
  const debug = useDebug()
  const { runs, pair } = results
  const [across, up] = pair.runs.map((index) => runs[index].model)
  const layout = useCallback((width: number): Drawing => {
    const step = width / (pair.spread.length + 0.6)
    const left = (width - step * pair.spread.length) / 2
    const most = Math.max(...pair.spread.map(({ tasks }) => tasks))
    // Two long names do not fit side by side on the smallest phone.
    const short = (model: string) => (width < 300 ? model.replace('gpt-', '') : model)
    const bars = pair.spread.map(({ from, to, tasks }, index) => {
      const h = tasks ? Math.max(2, (tasks / most) * (FLOOR - TOP)) : 0
      const who = from >= 5 ? up : to <= -5 ? across : null
      return { x: left + index * step + 1, y: FLOOR - h, w: step - 2, h, tasks, from, to, who }
    })
    return {
      height: HEIGHT,
      marks: bars.filter(({ tasks }) => tasks > 0).map(({ x, y, w, h, tasks, from, to, who }) => ({ x, y, w, h, value: plural(tasks, 'task'), name: who ? `${who} was ${Math.min(Math.abs(from), Math.abs(to))} to ${Math.max(Math.abs(from), Math.abs(to))} points higher` : 'Within 5 points of each other' })),
      draw: () => (
        <>
          {bars.map(({ x, y, w, h, tasks, from, who }) => (
            <g key={from}>
              <rect data-bar={tasks} x={x} y={y} width={w} height={h} rx={2} fill={who ? modelColour(who) : 'hsl(var(--dash-text-muted))'} />
              {tasks > 0 && <text x={x + w / 2} y={y - 6} textAnchor="middle" className="fill-dash-heading text-[13px] font-semibold">{tasks}</text>}
            </g>
          ))}
          <line x1={left} x2={left + step * bars.length} y1={FLOOR} y2={FLOOR} className="stroke-dash-border" />
          {pair.spread.map(({ from }, index) => ((index % 2 === (bars.findIndex((bar) => bar.from === -5) % 2)) || step > 34) && <text key={from} x={left + index * step} y={FLOOR + 17} textAnchor="middle" className="fill-dash-text-muted text-[12px]">{points(from, 0)}</text>)}
          {step > 34 && <text x={left + step * bars.length} y={FLOOR + 17} textAnchor="middle" className="fill-dash-text-muted text-[12px]">{points(pair.spread[pair.spread.length - 1].to, 0)}</text>}
          <text x={left} y={FLOOR + 36} className="fill-dash-text-secondary text-[13px]">← {short(across)} higher</text>
          <text x={left + step * bars.length} y={FLOOR + 36} textAnchor="end" className="fill-dash-text-secondary text-[13px]">{short(up)} higher →</text>
        </>
      ),
    }
  }, [pair, across, up])
  const { without, marked } = pair
  // What our rules want in the same sentence as the gap.
  const beside = answerKeyNote(runs[pair.runs[1]].grade.split('__')[0])?.gap
  const record = RECORDS[pair.runs.map((index) => runs[index].run).join(' ')]
  const middle = pair.spread.find(({ from }) => from === -5)?.tasks ?? 0
  const unread = unreadInPair(results)
  const zeros = [
    ...(unread.both ? [`${unread.both} of the ${without.tasks} ${unread.both === 1 ? 'counts' : 'count'} as 0 for both, because the judge read neither answer.`] : []),
    ...(unread.one ? [`${unread.one} of the ${without.tasks} ${unread.one === 1 ? 'counts' : 'count'} as 0 for one of them, because the judge did not read that answer.`] : []),
  ]
  return (
    <ResultCard
      id={APART}
      title={`How far apart are ${up} and ${across}?`}
      lead={<><strong className="font-semibold text-dash-heading">This comparison does not say which model is better.</strong> On average {up} is {way(without.mean)} over {without.tasks} tasks{marked.length > 0 && `, without the ${plural(marked.length, 'crossed answer')}`}{beside && `${Math.abs(without.mean) < 1 ? ', a gap that a change of the judge can make too' : ''}, and ${beside}`}. The 95% range is {span(without.range)}. On {middle} of the tasks the two lie within 5 points.</>}
      note={<>
        The range covers only chance in the choice of the tasks.{marked.length > 0 && ` With the crossed answers ${up} is ${way(pair.mean)}.`} {zeros.join(' ')}
        {record && <> {record.said} <a className="text-dash-accent underline underline-offset-4" href={record.href} target="_blank" rel="noopener noreferrer">The record</a>.</>}
        {runs.length > 2 && <> To set two other models side by side, open <Link className="text-dash-accent underline underline-offset-4" to={pageAddress('grades', runs[pair.runs[1]].grade, debug)}>the grading of one</Link> and choose the other under &quot;Compare with&quot;.</>}
      </>}
      table={{ head: [`${up} minus ${across}`, 'Tasks'], rows: pair.spread.map(({ from, to, tasks }) => [from === -5 ? 'within 5 points' : `${points(from, 0)} to ${points(to, 0)}`, tasks]) }}
    >
      <Plot layout={layout} alt={`How many tasks have which gap between ${up} and ${across}. The highest bar, ${middle} tasks, is the one within 5 points.`} keys="Gaps between the two models. Use the arrow keys to go from bar to bar." />
    </ResultCard>
  )
}
