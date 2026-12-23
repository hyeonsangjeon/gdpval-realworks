import { max, sum } from 'd3-array'
import { scaleBand, scaleLinear } from 'd3-scale'
import { PHONE, paint, say, type ChartView, type Role } from '../view'
import { Hatch, STRONG, TICK, type MarkText } from './parts'

/** How many have which score. */
export function histogram({ bins, series, line, roleOf, mark, axis, tableHead }: {
  bins: readonly string[]
  series: { name: string; counts: readonly number[] }[]
  /** Drawn before bin `at`. */
  line?: { at: number; name: string }
  roleOf: (bin: number) => Role
  /** {bin} {count} {series} */
  mark: MarkText
  axis: string
  tableHead: readonly string[]
}): ChartView {
  return {
    total: sum(series, (one) => sum(one.counts)),
    table: { head: tableHead, rows: bins.map((name, index) => [name, ...series.map((one) => one.counts[index])]) },
    layout: (width) => {
      const panel = width < PHONE ? 104 : 118
      const head = 24
      const foot = 34
      const x = scaleBand<number>().domain(bins.map((_, index) => index)).range([0, width]).paddingInner(0.18).paddingOuter(0.1)
      const thick = Math.min(24, x.bandwidth())
      const y = scaleLinear().domain([0, max(series.flatMap((one) => one.counts)) ?? 1]).range([0, panel - 18])
      const left = (index: number) => (x(index) ?? 0) + (x.bandwidth() - thick) / 2
      const base = (row: number) => row * (panel + head) + head + panel
      const lineAt = line ? (x(line.at) ?? 0) - (x.step() - x.bandwidth()) / 2 : 0
      return {
        height: series.length * (panel + head) + foot,
        aim: 'x',
        marks: series.flatMap((one, row) => bins.map((name, index) => {
          const slots = { bin: name, count: one.counts[index], series: one.name }
          const tall = y(one.counts[index])
          // Even a score nobody got can be pointed at: its place on the axis answers.
          return { x: left(index), y: base(row) - Math.max(tall, 10), w: thick, h: Math.max(tall, 10), row, value: say(mark.value, slots), name: say(mark.name, slots) }
        })),
        draw: () => (
          <>
            {series.map((one, row) => (
              <g key={one.name}>
                <text x={0} y={base(row) - panel - 8} className={STRONG}>{one.name}</text>
                <line x1={0} x2={width} y1={base(row) + 0.5} y2={base(row) + 0.5} className="stroke-dash-border-active" />
                {bins.map((name, index) => {
                  const tall = y(one.counts[index])
                  if (!tall) return null
                  const round = Math.min(4, tall)
                  const d = `M${left(index)} ${base(row)}v${-(tall - round)}q0 ${-round} ${round} ${-round}h${thick - 2 * round}q${round} 0 ${round} ${round}v${tall - round}z`
                  return (
                    <g key={name} data-count={one.counts[index]}>
                      <path d={d} fill={paint(roleOf(index))} />
                      <Hatch d={d} role={roleOf(index)} />
                      <text x={left(index) + thick / 2} y={base(row) - tall - 5} textAnchor="middle" className={TICK}>{one.counts[index]}</text>
                    </g>
                  )
                })}
              </g>
            ))}
            {line && (
              <>
                <line x1={lineAt} x2={lineAt} y1={4} y2={base(series.length - 1)} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />
                <text x={lineAt + 6} y={13} className={TICK}>{line.name}</text>
              </>
            )}
            {bins.map((name, index) => (
              <text key={name} x={left(index) + thick / 2} y={base(series.length - 1) + 15} textAnchor="middle" className={TICK}>{name}</text>
            ))}
            <text x={width} y={base(series.length - 1) + 30} textAnchor="end" className={TICK}>{axis}</text>
          </>
        ),
      }
    },
  }
}
