import { max, sum } from 'd3-array'
import { scaleLinear } from 'd3-scale'
import { area, curveBasis } from 'd3-shape'
import { PHONE, paint, say, type ChartView, type Role } from '../view'
import { STRONG, TICK, type MarkText } from './parts'

/** Every value of a group on one line. */
export function dotStrip({ rows, domain, unit, middle, taskName, mark, tableHead, cloud = false }: {
  rows: { name: string; role: Role; values: readonly (readonly number[])[]; middle: number }[]
  domain: readonly number[]
  unit: string
  /** What the line through the middle is called. */
  middle: string
  taskName: (task: number) => string
  /** {row} {value} {task} */
  mark: MarkText
  tableHead: readonly string[]
  /** A smoothed outline over the dots. Only for values that can lie anywhere, never for whole scores. */
  cloud?: boolean
}): ChartView {
  const print = (value: number) => `${value}${unit}`
  const bounds = Array.from({ length: 10 }, (_, index) => domain[0] + (index * (domain[1] - domain[0])) / 10)
  const inTen = (values: readonly (readonly number[])[]) => bounds.map((bound, index) => values.filter(([, value]) => value >= bound && (index === 9 ? value <= domain[1] : value < bounds[index + 1])).length)
  return {
    total: sum(rows, (row) => row.values.length),
    table: { head: tableHead, rows: [...bounds.map((bound, index) => [`${bound}–${bound + (domain[1] - domain[0]) / 10}${unit}`, ...rows.map((row) => inTen(row.values)[index])]), [middle, ...rows.map((row) => print(row.middle))]] },
    layout: (width) => {
      const r = width < PHONE ? 1.9 : 2.6
      const x = scaleLinear().domain([...domain]).range([r + 1, width - r - 1])
      const packed = rows.map((row) => {
        // Dots go up from the line until they touch no other. The order is fixed, so the picture is too.
        const placed: { x: number; y: number; task: number; value: number }[] = []
        for (const [task, value] of [...row.values].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
          const cx = x(value)
          const near = placed.filter((dot) => cx - dot.x < 2 * r)
          let up = 0
          for (const candidate of [0, ...near.map((dot) => dot.y + Math.sqrt(Math.max(0, 4 * r * r - (cx - dot.x) ** 2)))].sort((a, b) => a - b)) {
            if (near.every((dot) => Math.hypot(dot.x - cx, dot.y - candidate) >= 2 * r - 0.01)) { up = candidate; break }
          }
          placed.push({ x: cx, y: up, task, value })
        }
        return placed
      })
      const [head, cloudTall] = [24, cloud ? 34 : 0]
      const talls = packed.map((dots) => (max(dots, (dot) => dot.y) ?? 0) + 2 * r)
      const bases = rows.map((_, index) => sum(talls.slice(0, index + 1)) + (index + 1) * (head + cloudTall) + index * 14)
      const height = bases[rows.length - 1] + 26
      return {
        height,
        marks: packed.flatMap((dots, row) => dots.map((dot) => {
          const slots = { row: rows[row].name, value: print(dot.value), task: taskName(dot.task) }
          return { x: dot.x, y: bases[row] - dot.y - r, r, row, value: say(mark.value, slots), name: say(mark.name, slots) }
        })),
        draw: () => (
          <>
            {rows.map((row, index) => {
              const top = bases[index] - talls[index]
              const density = cloud ? densityOf(row.values.map(([, value]) => value), domain) : []
              const tall = scaleLinear().domain([0, max(density, ([, d]) => d) ?? 1]).range([0, cloudTall - 6])
              return (
                <g key={row.name}>
                  <text x={0} y={top - cloudTall - 9} className={STRONG}>{row.name}</text>
                  {cloud && <path d={area<number[]>().x(([v]) => x(v)).y0(top - 3).y1(([, d]) => top - 3 - tall(d)).curve(curveBasis)(density) ?? undefined} fill={paint(row.role)} fillOpacity="0.16" />}
                  <line x1={0} x2={width} y1={bases[index] + 0.5} y2={bases[index] + 0.5} className="stroke-dash-border-active" />
                  <g data-count={row.values.length} fill={paint(row.role)}>
                    {packed[index].map((dot) => <circle key={dot.task} cx={dot.x.toFixed(1)} cy={(bases[index] - dot.y - r).toFixed(1)} r={(r - 0.3).toFixed(1)} />)}
                  </g>
                  <line x1={x(row.middle)} x2={x(row.middle)} y1={top - 4} y2={bases[index]} strokeWidth="1.5" className="stroke-dash-heading" />
                  <text x={x(row.middle) - 5} y={top - (cloud ? cloudTall : 0) - 9 + (cloud ? 0 : 0)} textAnchor="end" className={TICK}>{`${middle} ${print(row.middle)}`}</text>
                </g>
              )
            })}
            {x.ticks(5).map((tick, index, all) => <text key={tick} x={x(tick)} y={height - 7} textAnchor={index === 0 ? 'start' : index === all.length - 1 ? 'end' : 'middle'} className={TICK}>{print(tick)}</text>)}
          </>
        ),
      }
    },
  }
}

/** A smoothed count along the axis. It ends where the values can end, so it never promises a score over 100. */
function densityOf(values: readonly number[], domain: readonly number[]): number[][] {
  const [low, high] = domain
  const band = (high - low) / 16
  const kernel = (u: number) => (Math.abs(u) <= 1 ? 0.75 * (1 - u * u) : 0)
  return Array.from({ length: 81 }, (_, index) => {
    const at = low + (index * (high - low)) / 80
    // What would spill over an end is folded back.
    return [at, sum(values, (value) => kernel((at - value) / band) + kernel((at - (2 * low - value)) / band) + kernel((at - (2 * high - value)) / band))]
  })
}
