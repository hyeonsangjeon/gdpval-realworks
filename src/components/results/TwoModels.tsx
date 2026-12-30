import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard, { Chip } from './ResultCard'
import { better, listed, plural, points, type Results } from './readResults'
import { modelColour } from '../../lib/modelColour'

const INSET = { left: 34, right: 8, top: 28, bottom: 40 }

/** The two newest full runs on the same tasks: the score of one across, of the other up. */
export default function TwoModels({ results: { runs, tasks, pair } }: { results: Results }) {
  const [one, other] = pair.runs
  const [across, up] = [runs[one].model, runs[other].model]
  const both = useMemo(() => tasks.flatMap((task) => {
    const [x, y] = [task.scores[one], task.scores[other]]
    return x === null || y === null ? [] : [{ task, x, y, side: better(x, y), marked: pair.marked.includes(task.id), unknown: pair.neverSearched.includes(task.id) }]
  }), [tasks, one, other, pair])
  const layout = useCallback((width: number): Drawing => {
    const side = Math.min(width - INSET.left - INSET.right, 460)
    const x = (score: number) => INSET.left + (score / 100) * side
    const y = (score: number) => INSET.top + (1 - score / 100) * side * 0.72
    return {
      height: INSET.top + side * 0.72 + INSET.bottom,
      marks: both.map(({ task, x: a, y: b, marked, unknown }) => ({ x: x(a), y: y(b), r: 4, value: `${up} ${b.toFixed(1)}, ${across} ${a.toFixed(1)}`, name: `${task.job}, ${task.sector} (task ${task.id})${marked ? `. ${across}'s answer holds content of the answer key` : unknown ? '. Never searched for the answer key' : ''}` })),
      draw: () => (
        <>
          <path d={`M${x(0)} ${y(5)}L${x(95)} ${y(100)}H${x(100)}V${y(95)}L${x(5)} ${y(0)}H${x(0)}Z`} className="fill-dash-text-muted" fillOpacity={0.14} />
          {[0, 25, 50, 75, 100].map((tick) => (
            <g key={tick} className="fill-dash-text-muted text-[12px]">
              <line x1={x(tick)} x2={x(tick)} y1={y(0)} y2={y(100)} className="stroke-dash-border-subtle" />
              <line x1={x(0)} x2={x(100)} y1={y(tick)} y2={y(tick)} className="stroke-dash-border-subtle" />
              <text x={x(tick)} y={y(0) + 16} textAnchor="middle">{tick}</text>
              <text x={x(0) - 7} y={y(tick) + 4} textAnchor="end">{tick}</text>
            </g>
          ))}
          {[...both].sort((a, b) => Number(a.marked) - Number(b.marked)).map(({ task, x: a, y: b, side: who, marked, unknown }) => (marked
            ? <path key={task.id} data-dot="marked" d={`M${x(a) - 4.5} ${y(b) - 4.5}l9 9m0-9l-9 9`} strokeWidth={2.2} className="stroke-dash-heading" />
            : <g key={task.id} data-dot={who}>
                <circle cx={x(a)} cy={y(b)} r={3.6} fill={who === 'same' ? 'hsl(var(--dash-text-muted))' : modelColour(who === 'other' ? up : across)} className="stroke-dash-card" strokeWidth={0.8} />
                {unknown && <circle cx={x(a)} cy={y(b)} r={7} fill="none" strokeWidth={1.6} strokeDasharray="2.5 2.2" className="stroke-dash-heading" />}
              </g>))}
          <text x={0} y={12} className="fill-dash-text-secondary text-[13px]">Score of {up}</text>
          <text x={x(50)} y={y(0) + 34} textAnchor="middle" className="fill-dash-text-secondary text-[13px]">Score of {across}</text>
        </>
      ),
    }
  }, [both, across, up])
  const crosses = both.filter(({ marked }) => marked)
  const count = (who: string) => both.filter(({ side, marked }) => side === who && !marked).length
  return (
    <ResultCard
      title={`The same task, by ${listed([up, across])}`}
      lead={`One dot for each of the ${pair.tasks} tasks with a score for both.`}
      note={<>{crosses.length > 0 && `Crosses: ${plural(crosses.length, 'answer')} of ${across} that ${crosses.length === 1 ? 'holds' : 'hold'} content of the answer key, so do not compare them. `}{both.some(({ unknown }) => unknown) && 'Dashed ring: a task whose answers we do not open, so we never searched them for the key.'}</>}
      table={{ head: ['Task', across, up, 'Difference'], rows: both.map(({ task, x, y, marked, unknown }) => [`${task.job} (${task.id})${marked ? `. ${across}'s answer holds content of the answer key` : unknown ? '. Never searched for the answer key' : ''}`, x.toFixed(1), y.toFixed(1), marked ? 'do not compare' : points(y - x)]) }}
    >
      <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-dash-text-secondary">
        <li className="flex items-center gap-1.5"><Chip colour={modelColour(up)} />{up} more than 5 points higher: {count('other')}</li>
        <li className="flex items-center gap-1.5"><Chip colour={modelColour(across)} />{across} more than 5 points higher: {count('one')}</li>
        <li className="flex items-center gap-1.5"><Chip colour="hsl(var(--dash-text-muted))" />within 5 points: {count('same')}</li>
      </ul>
      <Plot layout={layout} alt={`The scores of ${listed([across, up])} on the same ${pair.tasks} tasks. ${up} is more than 5 points higher on ${count('other')}, ${across} on ${count('one')}, and ${count('same')} lie within 5 points.${crosses.length ? ` The ${plural(crosses.length, 'crossed answer')} ${crosses.length === 1 ? 'is' : 'are'} not counted.` : ''}`} keys={`${up} against ${across}. Use the arrow keys to go from task to task.`} />
    </ResultCard>
  )
}
