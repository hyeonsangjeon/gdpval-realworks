import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { points, span, way } from '../results/readResults'
import { endOfScale, gapOfThirds, inTime, thirds, type RunRow } from './readRun'

const [LEFT, TOP, FLOOR, HEIGHT] = [30, 12, 244, 268]
/** The room beside the scale for the few tasks that took much longer than all others: a dot and its time. */
const BESIDE = 92
const LINE = 15
const TICKS = [1, 5, 10, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200]
/** For a run whose times all lie close together. */
const FINE = [1, 2, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300, 450, 600, 900, 1200, 1800, 2700, 3600, 7200]

/** Every judged task by its time and its score. The scale of time is by factors, or the short ones would lie on top of each other. */
export default function TimeAndScore({ rows, colour }: { rows: readonly RunRow[]; colour: string }) {
  const some = useMemo(() => rows.filter(({ state, ms }) => state === 'judged' && ms !== null).sort((a, b) => (a.ms as number) - (b.ms as number)), [rows])
  const both = useMemo(() => thirds(rows), [rows])
  const end = useMemo(() => (some.length ? endOfScale(some.map(({ ms }) => ms as number)) : 0), [some])
  const beyond = some.filter(({ ms }) => (ms as number) > end)
  const layout = useCallback((width: number): Drawing => {
    const [first, last] = [some[0].ms as number, end].map(Math.log)
    const edge = width - 10
    const right = some[some.length - 1].ms as number > end ? edge - BESIDE : edge
    const x = (ms: number) => (ms > end ? edge - 8 : LEFT + 8 + ((Math.log(ms) - first) / Math.max(1e-9, last - first)) * (right - LEFT - 16))
    const y = (score: number) => FLOOR - 6 - (score / 100) * (FLOOR - TOP - 12)
    const fitting = (scale: readonly number[]) => { let taken = -Infinity; return scale.filter((seconds) => seconds * 1000 <= end).map((seconds) => ({ seconds, at: x(seconds * 1000) })).filter(({ at }) => { const fits = at >= LEFT + 4 && at <= right - 4 && at - taken > 48; if (fits) taken = at; return fits }) }
    const few = fitting(TICKS)
    const ticks = few.length < 3 ? fitting(FINE) : few
    // Two of the longest with nearly the same score: the time of the lower one moves down until it can be read.
    let free = -Infinity
    const times = some.filter(({ ms }) => (ms as number) > end).sort((a, b) => (b.score as number) - (a.score as number)).map((row) => { const at = Math.max(y(row.score as number) + 4, free); free = at + LINE; return { id: row.id, at, ms: row.ms as number } })
    return {
      height: HEIGHT,
      marks: some.map((row) => ({ x: x(row.ms as number), y: y(row.score as number), r: 4, value: `Score ${(row.score as number).toFixed(1)}, ${inTime(row.ms as number)}`, name: `${row.job}, ${row.sector} (task ${row.id})` })),
      draw: () => (
        <>
          {[0, 25, 50, 75, 100].map((tick) => <g key={tick}><line x1={LEFT} x2={edge} y1={y(tick)} y2={y(tick)} className="stroke-dash-border-subtle" /><text x={LEFT - 6} y={y(tick) + 4} textAnchor="end" className="fill-dash-text-muted text-[12px]">{tick}</text></g>)}
          {ticks.map(({ seconds, at }) => <g key={seconds}><line x1={at} x2={at} y1={TOP} y2={FLOOR} className="stroke-dash-border-subtle" /><text x={at} y={FLOOR + 17} textAnchor="middle" className="fill-dash-text-muted text-[12px]">{inTime(seconds * 1000)}</text></g>)}
          {right < edge && (
            <g data-beyond={times.length}>
              <line x1={right + 6} x2={right + 6} y1={TOP} y2={FLOOR} strokeDasharray="3 3" className="stroke-dash-border-active" />
              <text x={edge} y={FLOOR + 17} textAnchor="end" className="fill-dash-text-muted text-[12px]">longer</text>
              {times.map(({ id, at, ms }) => <text key={id} x={edge - 18} y={at} textAnchor="end" className="fill-dash-text text-[12px] tabular-nums">{inTime(ms)}</text>)}
            </g>
          )}
          {some.map((row) => <circle key={row.id} data-dot cx={x(row.ms as number)} cy={y(row.score as number)} r={4} fill={colour} fillOpacity={0.55} />)}
          {both?.map((third) => <line key={third.from} data-third x1={x(third.from)} x2={x(Math.min(third.to, end))} y1={y(third.average)} y2={y(third.average)} strokeWidth={3} className="stroke-dash-heading" />)}
        </>
      ),
    }
  }, [some, both, end, colour])
  if (!both) return null
  const [quick, slow] = both
  const { gap, range, chance } = gapOfThirds(both)
  return (
    <ResultCard
      close
      title="Did longer work score better?"
      lead={`Each dot is a judged task: further right took longer, further up scored higher. The two lines are the averages of the quickest and the slowest third.${beyond.length ? ` ${beyond.length === 1 ? 'One task took' : `${beyond.length} tasks took`} much longer than the others and ${beyond.length === 1 ? 'stands' : 'stand'} at the right edge.` : ''}`}
      note={`The quickest third (up to ${inTime(quick.to)}) has ${quick.average.toFixed(1)} on average, the slowest third (${inTime(slow.from)} or more) has ${slow.average.toFixed(1)}: ${Number(points(gap)) === 0 ? 'no difference' : way(gap)}. ${chance ? 'A gap of this size can be chance.' : `The 95% range is ${span(range)}. It covers only chance in the choice of the tasks.`} A task that takes long may also be a hard one, so this does not say that time makes a better answer.`}
      table={{ head: ['Judged tasks', 'Tasks', 'Time', 'Average score'], rows: [['The quickest third', quick.tasks, `${inTime(quick.from)} to ${inTime(quick.to)}`, quick.average.toFixed(1)], ['The slowest third', slow.tasks, `${inTime(slow.from)} to ${inTime(slow.to)}`, slow.average.toFixed(1)]] }}
    >
      <Plot layout={layout} alt={`${some.length} judged tasks by time and score. The quickest third averages ${quick.average.toFixed(1)}, the slowest third ${slow.average.toFixed(1)}.`} keys="The judged tasks from the quickest to the slowest. Use the arrow keys to go from one to the next." />
    </ResultCard>
  )
}
