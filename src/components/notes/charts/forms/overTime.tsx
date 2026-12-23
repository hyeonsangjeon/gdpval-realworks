import { scaleLinear, scalePoint } from 'd3-scale'
import { PHONE, paint, say, type ChartView, type Role } from '../view'
import { TICK, type MarkText, type Part } from './parts'

/**
 * One value for each run, in the order the runs were made. The runs stand at
 * equal steps, because most of them were made within a few days, and no line
 * joins them: they are separate experiments, not one thing that was measured
 * again and again. A change of the rules is a line between two runs.
 */
export function overTime({ runs, kinds, domain, unit, breaks = [], axis, mark, tableHead }: {
  runs: { name: string; day: string; value: number; kind: string }[]
  /** The colour and the name of each kind, such as the model. */
  kinds: Readonly<Record<string, Part>>
  domain: readonly number[]
  unit: string
  /** Drawn before the run `at`. */
  breaks?: readonly { at: number; name: string }[]
  axis: string
  /** {run} {day} {value} {kind} */
  mark: MarkText
  /** The run, its day, its kind, its value. */
  tableHead: readonly string[]
}): ChartView {
  const print = (value: number) => `${value}${unit}`
  const roleOf = (kind: string): Role => kinds[kind].role
  return {
    legend: Object.values(kinds).map((kind) => ({ ...kind, shape: 'dot' as const })),
    table: { head: tableHead, rows: runs.map((run) => [run.name, run.day, kinds[run.kind].name, print(run.value)]) },
    layout: (width) => {
      const height = width < PHONE ? 236 : 264
      const [left, foot, top] = [38, 40, 26]
      const x = scalePoint<number>().domain(runs.map((_, index) => index)).range([left + 12, width - 12])
      const y = scaleLinear().domain([...domain]).range([height - foot, top])
      const at = (index: number) => x(index) ?? 0
      const r = Math.min(5, x.step() / 2 - 1)
      const [low, high] = [Math.min(...runs.map((run) => run.value)), Math.max(...runs.map((run) => run.value))]
      const named = [runs.findIndex((run) => run.value === low), runs.findIndex((run) => run.value === high)]
      return {
        height,
        aim: 'x',
        marks: runs.map((run, index) => {
          const slots = { run: run.name, day: run.day, value: print(run.value), kind: kinds[run.kind].name }
          return { x: at(index), y: y(run.value), r, value: say(mark.value, slots), name: say(mark.name, slots) }
        }),
        draw: () => (
          <>
            {y.ticks(4).map((tick) => (
              <g key={tick}>
                <line x1={left} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-dash-border" />
                <text x={left - 6} y={y(tick) + 4} textAnchor="end" className={TICK}>{print(tick)}</text>
              </g>
            ))}
            {breaks.map((line) => {
              const between = (at(line.at - 1) + at(line.at)) / 2
              return (
                <g key={line.name}>
                  <line x1={between} x2={between} y1={18} y2={height - foot} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />
                  <text x={between > width / 2 ? width : between} y={12} textAnchor={between > width / 2 ? 'end' : 'start'} className={TICK}>{line.name}</text>
                </g>
              )
            })}
            {runs.map((run, index) => <circle key={run.name} data-run={run.name} cx={at(index).toFixed(1)} cy={y(run.value).toFixed(1)} r={r} fill={paint(roleOf(run.kind))} strokeWidth="1.5" className="stroke-dash-page" />)}
            {/* Only the lowest and the highest carry their number. */}
            {named.map((index, end) => {
              // Beside a change of the rules the number moves off the line.
              const close = breaks.some((line) => { const gap = at(index) - (at(line.at - 1) + at(line.at)) / 2; return gap > 0 && gap < 26 })
              return <text key={end} x={close ? at(index) - r : at(index)} y={y(runs[index].value) + (end ? -r - 6 : r + 15)} textAnchor={close ? 'start' : at(index) > width - 30 ? 'end' : 'middle'} className="fill-dash-heading text-[12px] font-semibold">{print(runs[index].value)}</text>
            })}
            <line x1={left} x2={width} y1={height - foot + 0.5} y2={height - foot + 0.5} className="stroke-dash-border-active" />
            <text x={at(0) - r} y={height - foot + 17} className={TICK}>{runs[0].day}</text>
            <text x={width} y={height - foot + 17} textAnchor="end" className={TICK}>{runs[runs.length - 1].day}</text>
            <text x={width} y={height - 5} textAnchor="end" className={TICK}>{axis}</text>
          </>
        ),
      }
    },
  }
}
