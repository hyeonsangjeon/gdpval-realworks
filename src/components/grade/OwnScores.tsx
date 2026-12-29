import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { plural, swarm } from '../results/readResults'
import { ownScores, type Row } from './readGrade'

const [ROW, LEFT] = [44, 74]

/** Does a model know how good its work is? A row for every score it gave itself, a dot for every task, at the score of the judge. */
export default function OwnScores({ rows, model, colour }: { rows: readonly Row[]; model: string; colour: string }) {
  const groups = useMemo(() => ownScores(rows), [rows])
  const layout = useCallback((width: number): Drawing => {
    const span = width - LEFT - 6
    const top = (row: number) => 4 + row * ROW
    const drawn = groups.map(({ judged }) => swarm(judged, span, ROW - 8, 3))
    const x = (score: number) => LEFT + 3 + (score / 100) * (span - 6)
    return {
      height: 4 + groups.length * ROW + 22,
      marks: groups.flatMap(({ own, average, judged }, row) => [{ x: x(average) - 2, y: top(row) + 4, w: 4, h: ROW - 8, row, value: `${average.toFixed(1)} from the judge`, name: `Average of the ${plural(judged.length, 'task')} that ${model} gave ${own} of 10` }]),
      draw: () => (
        <>
          {[0, 25, 50, 75, 100].map((tick) => (
            <g key={tick}>
              <line x1={x(tick)} x2={x(tick)} y1={4} y2={4 + groups.length * ROW} className="stroke-dash-border-subtle" />
              <text x={x(tick)} y={groups.length * ROW + 20} textAnchor={tick === 100 ? 'end' : 'middle'} className="fill-dash-text-muted text-[12px]">{tick}</text>
            </g>
          ))}
          {groups.map(({ own, average, judged }, row) => (
            <g key={own} data-own={own}>
              <text x={0} y={top(row) + ROW / 2 - 1} className="fill-dash-heading text-[13px] font-semibold">{own} of 10</text>
              <text x={0} y={top(row) + ROW / 2 + 14} className="fill-dash-text-muted text-[12px]">{plural(judged.length, 'task')}</text>
              {drawn[row].dots.map(({ index, x: at, y }) => <circle key={index} cx={LEFT + at} cy={top(row) + 4 + y} r={drawn[row].radius} fill={colour} fillOpacity={0.75} />)}
              <line x1={x(average)} x2={x(average)} y1={top(row) + 4} y2={top(row) + ROW - 4} strokeWidth={2.4} className="stroke-dash-heading" />
            </g>
          ))}
        </>
      ),
    }
  }, [groups, model, colour])
  if (groups.length < 2) return null
  const [first, last] = [groups[0], groups[groups.length - 1]]
  return (
    <ResultCard
      title="Does the model know how good its work is?"
      lead={`After each task ${model} gave its own work a score from 0 to 10. Each dot is a task at the score of the judge, the line is the average.`}
      note={`Where it gave itself ${first.own}, the judge gave ${first.average.toFixed(0)} on average. Where it gave itself ${last.own}, the judge gave ${last.average.toFixed(0)}.`}
      table={{ head: ['Own score', 'Tasks', 'Average of the judge'], rows: groups.map(({ own, judged, average }) => [`${own} of 10`, judged.length, average.toFixed(1)]) }}
    >
      <Plot layout={layout} alt={`The average of the judge for each score that the model gave itself: ${groups.map(({ own, average }) => `${own} of 10: ${average.toFixed(0)}`).join(', ')}.`} keys="A row for each score the model gave itself. Use the up and down keys." />
    </ResultCard>
  )
}
