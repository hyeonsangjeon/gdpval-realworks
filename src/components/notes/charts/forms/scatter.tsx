import { scaleLinear } from 'd3-scale'
import { PHONE, paint, say, type ChartView, type Role } from '../view'
import { TICK, type MarkText } from './parts'

/** Two measures of the same tasks. */
export function scatter({ points, x: across, y: up, role, taskName, mark, bands }: {
  /** [task, x, y] */
  points: readonly (readonly number[])[]
  x: { domain: readonly number[]; name: string; whole?: boolean }
  y: { domain: readonly number[]; name: string; unit: string }
  role: Role
  taskName: (task: number) => string
  /** {x} {y} {task} */
  mark: MarkText
  /** Bands of y for the table: the bounds between them. */
  bands: readonly number[]
}): ChartView {
  const columns = [...new Set(points.map(([, value]) => value))].sort((a, b) => a - b)
  const inBand = (value: number) => bands.filter((bound) => value >= bound).length
  const bounds = [up.domain[0], ...bands, up.domain[1]]
  return {
    total: points.length,
    table: { head: [across.name, ...bounds.slice(1).map((bound, index) => `${up.name} ${bounds[index]}–${bound}${up.unit}`)], rows: columns.map((value) => [value, ...Array.from({ length: bands.length + 1 }, (_, band) => points.filter(([, x, y]) => x === value && inBand(y) === band).length)]) },
    layout: (width) => {
      const height = width < PHONE ? 290 : 320
      const [left, foot] = [38, 40]
      const x = scaleLinear().domain([across.domain[0] - 0.5, across.domain[1] + 0.5]).range([left, width - 2])
      const y = scaleLinear().domain([...up.domain]).range([height - foot, 12])
      const r = width < PHONE ? 2.6 : 3.4
      // Whole numbers stand on top of each other, so the dots of one score are set side by side: never by chance, always the same.
      const room = across.whole ? (x(1) - x(0)) / 2 - r : 0
      const placed: { x: number; y: number; task: number; at: number; value: number }[] = []
      for (const [task, at, value] of [...points].sort((a, b) => a[2] - b[2] || a[0] - b[0])) {
        const cy = y(value)
        const near = placed.filter((dot) => dot.at === at && Math.abs(dot.y - cy) < 2 * r)
        let cx = x(at)
        for (let turn = 1; room > 0 && turn < 40 && near.some((dot) => Math.hypot(dot.x - cx, dot.y - cy) < 2 * r - 0.2); turn += 1) {
          const shift = Math.ceil(turn / 2) * (r * 1.1) * (turn % 2 ? 1 : -1)
          if (Math.abs(shift) > room) break
          cx = x(at) + shift
        }
        placed.push({ x: cx, y: cy, task, at, value })
      }
      const order = [...placed].sort((a, b) => a.at - b.at || a.value - b.value)
      return {
        height,
        marks: order.map((dot) => {
          const slots = { x: dot.at, y: `${dot.value}${up.unit}`, task: taskName(dot.task) }
          return { x: dot.x, y: dot.y, r, row: -inBand(dot.value), value: say(mark.value, slots), name: say(mark.name, slots) }
        }),
        draw: () => (
          <>
            {y.ticks(5).map((tick) => (
              <g key={tick}>
                <line x1={left} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-dash-border" />
                <text x={left - 6} y={y(tick) + 4} textAnchor="end" className={TICK}>{tick}{up.unit}</text>
              </g>
            ))}
            {x.ticks(across.domain[1] - across.domain[0]).filter(Number.isInteger).map((tick) => <text key={tick} x={x(tick)} y={height - foot + 17} textAnchor="middle" className={TICK}>{tick}</text>)}
            <text x={width} y={height - 5} textAnchor="end" className={TICK}>{across.name}</text>
            <text x={left} y={height - 5} className={TICK}>{up.name}</text>
            <g data-count={order.length} fill={paint(role)} strokeWidth="1" className="stroke-dash-page">
              {order.map((dot) => <circle key={dot.task} cx={dot.x.toFixed(1)} cy={dot.y.toFixed(1)} r={r} />)}
            </g>
          </>
        ),
      }
    },
  }
}
