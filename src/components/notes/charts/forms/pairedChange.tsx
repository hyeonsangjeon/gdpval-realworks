import { scaleBand, scaleLinear } from 'd3-scale'
import { PHONE, paint, say, type ChartView, type Role } from '../view'
import { TICK, type MarkText } from './parts'

/** What changed for each task. */
export function pairedChange({ pairs, domain, line, names, taskName, mark, tableHead }: {
  pairs: readonly (readonly number[])[]
  domain: readonly number[]
  line?: { at: number; name: string }
  names: { up: string; down: string; same: string }
  taskName: (task: number) => string
  /** {before} {after} {task} */
  mark: MarkText
  tableHead: readonly string[]
}): ChartView {
  const sorted = [...pairs].sort((a, b) => (a[2] - a[1]) - (b[2] - b[1]) || a[1] - b[1] || a[0] - b[0])
  const steps = [...new Set(sorted.map(([, before, after]) => after - before))].sort((a, b) => a - b)
  const roleOf = (change: number): Role => (change > 0 ? 'more' : change < 0 ? 'less' : 'context')
  return {
    legend: [{ role: 'less', name: names.down, shape: 'line' }, { role: 'context', name: names.same, shape: 'dot' }, { role: 'more', name: names.up, shape: 'line' }, ...(line ? [{ role: 'context' as const, name: line.name, shape: 'rule' as const }] : [])],
    total: pairs.length,
    table: { head: tableHead, rows: steps.map((change) => [change > 0 ? `+${change}` : String(change).replace('-', '−'), sorted.filter(([, before, after]) => after - before === change).length]) },
    layout: (width) => {
      const height = width < PHONE ? 220 : 240
      const left = 26
      const x = scaleBand<number>().domain(sorted.map((_, index) => index)).range([left, width - 3]).paddingInner(0.3)
      const y = scaleLinear().domain([...domain]).range([height - 12, 12])
      const thick = Math.max(1, Math.min(3, x.bandwidth()))
      const at = (index: number) => (x(index) ?? 0) + x.bandwidth() / 2
      const dot = Math.max(1.3, Math.min(3, x.step() * 0.55))
      return {
        height,
        aim: 'x',
        marks: sorted.map(([task, before, after], index) => {
          const slots = { before, after, task: taskName(task) }
          return { x: at(index) - x.step() / 2, y: Math.min(y(before), y(after)) - 3, w: x.step(), h: Math.abs(y(before) - y(after)) + 6, value: say(mark.value, slots), name: say(mark.name, slots) }
        }),
        draw: () => (
          <>
            {y.ticks(5).map((tick) => (
              <g key={tick}>
                <line x1={left} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-dash-border" />
                <text x={left - 6} y={y(tick) + 4} textAnchor="end" className={TICK}>{tick}</text>
              </g>
            ))}
            {(['less', 'context', 'more'] as const).map((role) => {
              const own = sorted.flatMap(([, before, after], index) => (roleOf(after - before) === role ? [[index, before, after]] : []))
              return (
                <g key={role} data-count={own.length}>
                  <path d={own.map(([index, before, after]) => `M${at(index).toFixed(1)} ${y(before).toFixed(1)}V${y(after).toFixed(1)}`).join('')} stroke={paint(role)} strokeWidth={thick} fill="none" />
                  <path d={own.map(([index, , after]) => `M${(at(index) - dot).toFixed(1)} ${y(after).toFixed(1)}a${dot} ${dot} 0 1 0 ${2 * dot} 0a${dot} ${dot} 0 1 0 ${-2 * dot} 0`).join('')} fill={paint(role)} />
                </g>
              )
            })}
            {/* Its name is in the legend: among so many lines no place for it is free. */}
            {line && <line x1={left} x2={width} y1={y(line.at)} y2={y(line.at)} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />}
          </>
        ),
      }
    },
  }
}
