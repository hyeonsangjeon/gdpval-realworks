import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { plural } from '../results/readResults'
import { inTime, middle, timeSteps, type RunRow } from './readRun'

const [TOP, FLOOR, HEIGHT] = [22, 212, 236]

/** How long the tasks took, in even steps. The last step takes everything longer. */
export default function TaskTimes({ rows, colour }: { rows: readonly RunRow[]; colour: string }) {
  const steps = useMemo(() => timeSteps(rows), [rows])
  const minutes = steps.length > 0 && (steps[0].to as number) >= 60
  const label = useCallback((seconds: number) => String(minutes ? seconds / 60 : seconds), [minutes])
  const layout = useCallback((width: number): Drawing => {
    const step = (width - 16) / steps.length
    const end = steps[steps.length - 1]
    // Every other name where they would touch, counted from the last one, which says where the longest times begin.
    const every = step > label(end.from).length * 8 + 8 ? 1 : 2
    const named = (index: number) => index === 0 || (steps.length - (end.to === null ? 1 : 0) - index) % every === 0
    const most = Math.max(1, ...steps.map(({ tasks }) => tasks))
    const bars = steps.map((one, index) => { const h = one.tasks ? Math.max(2, (one.tasks / most) * (FLOOR - TOP)) : 0; return { ...one, x: 8 + index * step + 1, y: FLOOR - h, w: step - 2, h } })
    return {
      height: HEIGHT,
      marks: bars.filter(({ tasks }) => tasks).map(({ x, y, w, h, tasks, from, to }) => ({ x, y, w, h, value: plural(tasks, 'task'), name: to === null ? `${inTime(from * 1000)} or longer` : `${from ? inTime(from * 1000) : '0'} to ${inTime(to * 1000)}` })),
      draw: () => (
        <>
          {bars.map(({ x, y, w, h, tasks, from, to }, index) => (
            <g key={from} data-step={tasks}>
              <rect x={x} y={y} width={w} height={h} rx={2} fill={colour} fillOpacity={to === null ? 0.45 : 1} />
              {tasks > 0 && <text x={x + w / 2} y={y - 6} textAnchor="middle" className="fill-dash-heading text-[13px] font-semibold">{tasks}</text>}
              {named(index) && <text x={x - 1} y={FLOOR + 17} textAnchor="middle" className="fill-dash-text-muted text-[12px]">{label(from)}{to === null && step <= 56 && '+'}</text>}
            </g>
          ))}
          <line x1={8} x2={width - 8} y1={FLOOR} y2={FLOOR} className="stroke-dash-border" />
          {(step > 56 || end.to !== null) && <text x={width - 8} y={FLOOR + 17} textAnchor="end" className="fill-dash-text-muted text-[12px]">{end.to === null ? 'longer' : label(end.to)}</text>}
        </>
      ),
    }
  }, [steps, colour, label])
  const timed = rows.filter(({ ms }) => ms !== null)
  if (timed.length < 12) return null
  const longest = timed.reduce((best, row) => ((row.ms as number) > (best.ms as number) ? row : best))
  return (
    <ResultCard
      close
      title="How long did the tasks take?"
      lead={<>Tasks in steps of {inTime((steps[0].to as number) * 1000)}, the scale in {minutes ? 'minutes' : 'seconds'}. Half of them took less than <span className="font-semibold text-dash-text">{inTime(middle(timed.map(({ ms }) => ms)) as number)}</span>.</>}
      note={`The longest took ${inTime(longest.ms as number)}: ${longest.job}, ${longest.sector}. A task that was tried more than once has the time of the try that was kept.${timed.length < rows.length ? ` ${plural(rows.length - timed.length, 'task')} ${rows.length - timed.length === 1 ? 'has' : 'have'} no recorded time.` : ''}`}
      table={{ head: ['Time', 'Tasks'], rows: steps.map(({ from, to, tasks }) => [to === null ? `${inTime(from * 1000)} or longer` : `${from ? inTime(from * 1000) : '0'} to ${inTime(to * 1000)}`, tasks]) }}
    >
      <Plot layout={layout} alt={`The number of tasks in each step of time: ${steps.map(({ from, to, tasks }) => `${to === null ? `from ${inTime(from * 1000)}` : `up to ${inTime(to * 1000)}`} ${tasks}`).join(', ')}.`} keys="Steps of time. Use the arrow keys to go from bar to bar." />
    </ResultCard>
  )
}
