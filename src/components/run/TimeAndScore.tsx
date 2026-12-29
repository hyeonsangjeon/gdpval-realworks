import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { points } from '../results/readResults'
import { inTime, thirds, type RunRow } from './readRun'

const [LEFT, TOP, FLOOR, HEIGHT] = [30, 12, 244, 268]
const TICKS = [1, 5, 10, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200]

/** Every judged task by its time and its score. The scale of time is by factors, or the short ones would lie on top of each other. */
export default function TimeAndScore({ rows, colour }: { rows: readonly RunRow[]; colour: string }) {
  const some = useMemo(() => rows.filter(({ state, ms }) => state === 'judged' && ms !== null).sort((a, b) => (a.ms as number) - (b.ms as number)), [rows])
  const both = useMemo(() => thirds(rows), [rows])
  const layout = useCallback((width: number): Drawing => {
    const [first, last] = [some[0].ms as number, some[some.length - 1].ms as number].map(Math.log)
    const right = width - 10
    const x = (ms: number) => LEFT + 8 + ((Math.log(ms) - first) / Math.max(1e-9, last - first)) * (right - LEFT - 16)
    const y = (score: number) => FLOOR - 6 - (score / 100) * (FLOOR - TOP - 12)
    let end = -Infinity
    const ticks = TICKS.map((seconds) => ({ seconds, at: x(seconds * 1000) })).filter(({ at }) => { const fits = at >= LEFT + 4 && at <= right - 4 && at - end > 48; if (fits) end = at; return fits })
    return {
      height: HEIGHT,
      marks: some.map((row) => ({ x: x(row.ms as number), y: y(row.score as number), r: 4, value: `Score ${(row.score as number).toFixed(1)}, ${inTime(row.ms as number)}`, name: `${row.job}, ${row.sector} (task ${row.id})` })),
      draw: () => (
        <>
          {[0, 25, 50, 75, 100].map((tick) => <g key={tick}><line x1={LEFT} x2={right} y1={y(tick)} y2={y(tick)} className="stroke-dash-border-subtle" /><text x={LEFT - 6} y={y(tick) + 4} textAnchor="end" className="fill-dash-text-muted text-[12px]">{tick}</text></g>)}
          {ticks.map(({ seconds, at }) => <g key={seconds}><line x1={at} x2={at} y1={TOP} y2={FLOOR} className="stroke-dash-border-subtle" /><text x={at} y={FLOOR + 17} textAnchor="middle" className="fill-dash-text-muted text-[12px]">{inTime(seconds * 1000)}</text></g>)}
          {some.map((row) => <circle key={row.id} data-dot cx={x(row.ms as number)} cy={y(row.score as number)} r={4} fill={colour} fillOpacity={0.55} />)}
          {both?.map((third) => <line key={third.from} data-third x1={x(third.from)} x2={x(third.to)} y1={y(third.average)} y2={y(third.average)} strokeWidth={3} className="stroke-dash-heading" />)}
        </>
      ),
    }
  }, [some, both, colour])
  if (!both) return null
  const [quick, slow] = both
  const gap = slow.average - quick.average
  return (
    <ResultCard
      title="Did longer work score better?"
      lead={`Each dot is a judged task: further right took longer, further up scored higher. The two lines are the averages of the quickest and the slowest third.`}
      note={`The quickest third (up to ${inTime(quick.to)}) has ${quick.average.toFixed(1)} on average, the slowest third (${inTime(slow.from)} or more) has ${slow.average.toFixed(1)}: ${Number(Math.abs(gap).toFixed(1)) === 0 ? 'no difference' : `${points(Math.abs(gap))} points ${gap > 0 ? 'more' : 'less'}`}. A task that takes long may also be a hard one, so this does not say that time makes a better answer.`}
      table={{ head: ['Judged tasks', 'Tasks', 'Time', 'Average score'], rows: [['The quickest third', quick.tasks, `${inTime(quick.from)} to ${inTime(quick.to)}`, quick.average.toFixed(1)], ['The slowest third', slow.tasks, `${inTime(slow.from)} to ${inTime(slow.to)}`, slow.average.toFixed(1)]] }}
    >
      <Plot layout={layout} alt={`${some.length} judged tasks by time and score. The quickest third averages ${quick.average.toFixed(1)}, the slowest third ${slow.average.toFixed(1)}.`} keys="The judged tasks from the quickest to the slowest. Use the arrow keys to go from one to the next." />
    </ResultCard>
  )
}
