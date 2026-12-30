import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { plural } from '../results/readResults'
import { ownScoresOf, sectorsOfRun, type RunRow } from './readRun'

const [TOP, FLOOR, HEIGHT] = [22, 212, 236]

/** The scores that the model gave its own answers: a bar for each score from 0 to 10. */
export default function OwnOpinion({ rows, model, colour }: { rows: readonly RunRow[]; model: string; colour: string }) {
  const key = ownScoresOf(rows).join()
  const rated = rows.filter(({ own }) => own !== null).length
  const sectors = useMemo(() => sectorsOfRun(rows).filter(({ own }) => own !== null).sort((a, b) => (b.own as number) - (a.own as number)), [rows])
  const layout = useCallback((width: number): Drawing => {
    const counts = key.split(',').map(Number)
    const step = (width - 16) / counts.length
    const most = Math.max(1, ...counts)
    const bars = counts.map((tasks, own) => { const h = tasks ? Math.max(2, (tasks / most) * (FLOOR - TOP)) : 0; return { tasks, own, x: 8 + own * step + 1, y: FLOOR - h, w: step - 2, h } })
    return {
      height: HEIGHT,
      marks: bars.filter(({ tasks }) => tasks).map(({ x, y, w, h, tasks, own }) => ({ x, y, w, h, value: plural(tasks, 'task'), name: `Own score ${own} of 10` })),
      draw: () => (
        <>
          {bars.map(({ x, y, w, h, tasks, own }) => (
            <g key={own} data-own={own}>
              <rect x={x} y={y} width={w} height={h} rx={2} fill={colour} />
              {tasks > 0 && <text x={x + w / 2} y={y - 6} textAnchor="middle" className="fill-dash-heading text-[13px] font-semibold">{tasks}</text>}
              <text x={x + w / 2} y={FLOOR + 17} textAnchor="middle" className="fill-dash-text-muted text-[12px]">{own}</text>
            </g>
          ))}
          <line x1={8} x2={width - 8} y1={FLOOR} y2={FLOOR} className="stroke-dash-border" />
        </>
      ),
    }
  }, [key, colour])
  if (rated < 12) return null
  const counts = key.split(',').map(Number)
  const [best, worst] = [sectors[0], sectors[sectors.length - 1]]
  return (
    <ResultCard
      close
      title="What did the model think of its own answers?"
      lead={`After each answer ${model} gave itself a score from 0 to 10. The bars are numbers of tasks.`}
      note={`This is the model's opinion, not a judged score.${rated < rows.length ? ` ${plural(rows.length - rated, 'task')} ${rows.length - rated === 1 ? 'has' : 'have'} no own score.` : ''}${sectors.length > 1 ? ` By kind of work its average goes from ${(worst.own as number).toFixed(1)} (${worst.name}) to ${(best.own as number).toFixed(1)} (${best.name}).` : ''}`}
      table={{ head: ['Own score', 'Tasks'], rows: counts.map((tasks, own) => [`${own} of 10`, tasks]) }}
    >
      <Plot layout={layout} alt={`The number of tasks for each score the model gave itself: ${counts.map((tasks, own) => `${own}: ${tasks}`).join(', ')}.`} keys="The scores from 0 to 10. Use the arrow keys to go from bar to bar." />
    </ResultCard>
  )
}
