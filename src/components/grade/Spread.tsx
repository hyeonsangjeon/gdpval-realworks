import { useCallback } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { Lost } from '../results/ScoreDots'
import { plural } from '../results/readResults'
import { median, steps, type Row } from './readGrade'

const [TOP, FLOOR, HEIGHT] = [22, 232, 256]
const [SIZE, STEP] = [9, 12]

/** How the scores of the tasks are spread, in steps of ten points, with a square for every task that the judge gave no score. */
export default function Spread({ rows, colour, note }: { rows: readonly Row[]; colour: string; note: string }) {
  const counts = steps(rows)
  const judged = counts.reduce((sum, count) => sum + count, 0)
  const zero = rows.filter(({ state }) => state === 'zero').length
  const none = rows.filter(({ state }) => state === 'none').length
  const middle = median(rows)
  const key = counts.join()
  const layout = useCallback((width: number): Drawing => {
    const bars = key.split(',').map(Number)
    const across = width < 420 ? 4 : 6
    const side = zero + none ? Math.max(across * STEP, 62) + 18 : 0
    const step = (width - side - 16) / 10
    const most = Math.max(1, ...bars)
    const box = bars.map((count, index) => { const h = count ? Math.max(2, (count / most) * (FLOOR - TOP)) : 0; return { count, x: 8 + index * step + 1, y: FLOOR - h, w: step - 2, h, from: index * 10 } })
    const from = width - side + 14
    return {
      height: HEIGHT,
      marks: box.filter(({ count }) => count).map(({ count, x, y, w, h, from: low }) => ({ x, y, w, h, value: plural(count, 'task'), name: low === 90 ? '90 to 100 points' : `${low} to just under ${low + 10} points` })),
      draw: () => (
        <>
          {box.map(({ count, x, y, w, h, from: low }) => (
            <g key={low}>
              <rect data-step={count} x={x} y={y} width={w} height={h} rx={2} fill={colour} />
              {count > 0 && <text x={x + w / 2} y={y - 6} textAnchor="middle" className="fill-dash-heading text-[13px] font-semibold">{count}</text>}
            </g>
          ))}
          <line x1={8} x2={8 + 10 * step} y1={FLOOR} y2={FLOOR} className="stroke-dash-border" />
          {Array.from({ length: 11 }, (_, tick) => (step > 24 || tick % 5 === 0) && <text key={tick} x={8 + tick * step} y={FLOOR + 17} textAnchor="middle" className="fill-dash-text-muted text-[12px]">{tick * 10}</text>)}
          {Array.from({ length: zero + none }, (_, index) => <Lost key={index} x={from + (index % across) * STEP} y={FLOOR - SIZE - Math.floor(index / across) * STEP} size={SIZE} zero={index < zero} />)}
          {zero + none > 0 && <text x={from} y={FLOOR + 17} className="fill-dash-text-muted text-[12px]">not judged</text>}
        </>
      ),
    }
  }, [key, zero, none, colour])
  return (
    <ResultCard
      title="How are the scores spread?"
      lead={`Tasks in steps of ten points.${middle === null ? '' : ` The middle score of the ${judged} judged tasks is ${middle.toFixed(1)}.`}`}
      note={<>{note}{zero > 0 && ` A crossed square counts as 0 without the judge${none ? ', an empty one was left out of the average' : ''}.`}{!zero && none > 0 && (none === 1 ? ' The square is the task that was left out of the average.' : ' The squares are the tasks that were left out of the average.')}</>}
      table={{ head: ['Points', 'Tasks'], rows: [...counts.map((count, index) => [index === 9 ? '90 to 100' : `${index * 10} to ${index * 10 + 10}`, count]), ['0 without the judge', zero], ['No score', none]] }}
    >
      <Plot layout={layout} alt={`The number of tasks in each step of ten points: ${counts.map((count, index) => `${index * 10} to ${index * 10 + 10}: ${count}`).join(', ')}. ${zero + none} have no judged score.`} keys="Steps of ten points. Use the arrow keys to go from bar to bar." />
    </ResultCard>
  )
}
