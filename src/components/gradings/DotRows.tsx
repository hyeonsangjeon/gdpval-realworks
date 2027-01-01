import { useMemo, type ReactNode } from 'react'
import Plot from '../charts/Plot'
import { PHONE, type Drawing } from '../charts/view'
import { swarm } from '../results/readResults'

export interface Dot { at: number; value: string; name: string; same?: string }
/** `line` is where the upright line of the row stands. */
export interface Row { dots: readonly Dot[]; line: number }

interface Layout {
  rows: readonly Row[]
  /** The numbers under the last row. The first and the last are the ends of the scale. */
  ticks: readonly number[]
  unit?: string
  colour: string
  /** Where the scale begins and ends, how high a row of dots is, and what is left free above and below it. */
  left: number
  right: number
  height: number
  above: (row: number) => number
  gap: number
  /** What stands beside a row, or above it. `top` is where its dots begin. */
  words: (row: number, top: number) => ReactNode
}

/** A ring around every dot of one answer, and the lines from ring to ring. */
function wayOf(dots: readonly { x: number; y: number }[], r: number) {
  const rings = dots.map(({ x, y }) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`)
  const lines = dots.slice(1).map((to, at) => {
    const from = dots[at]
    const long = Math.hypot(to.x - from.x, to.y - from.y)
    const [x, y] = [(r * (to.x - from.x)) / long, (r * (to.y - from.y)) / long]
    return `M${from.x + x} ${from.y + y}L${to.x - x} ${to.y - y}`
  })
  return [...rings, ...lines].join('')
}

/** Rows of dots on one scale. All dots have the same size: the one that the fullest row has room for. Dots of the same thing are joined through the rows once one of them is in hand. */
export function dotRows({ rows, ticks, unit, colour, left, right, height, above, gap, words }: Layout): Drawing {
  const most = ticks[ticks.length - 1]
  const part = (value: number) => (100 * value) / most
  const place = (row: Row, largest?: number) => swarm(row.dots.map(({ at }) => part(at)), right - left, height - 4, largest)
  const radius = Math.min(...rows.map((row) => place(row).radius))
  const x = (value: number) => left + radius + (value / most) * (right - left - 2 * radius)
  let bottom = 0
  const lines = rows.map((row, index) => {
    const top = bottom + above(index)
    bottom = top + height + gap
    return { top, dots: place(row, radius).dots.map((dot) => ({ ...dot, x: left + dot.x, y: top + 2 + dot.y })) }
  })
  bottom -= gap
  const marks = rows.flatMap(({ dots }, row) => lines[row].dots.map(({ index, x: across, y }) => ({ x: across, y, r: radius, row, value: dots[index].value, name: dots[index].name, same: dots[index].same })))
  const ways = new Map<string, { x: number; y: number }[]>()
  for (const { same, x: across, y } of marks) if (same) ways.set(same, [...(ways.get(same) ?? []), { x: across, y }])
  const traces = new Map([...ways].map(([same, dots]) => [same, wayOf(dots, radius + 2.5)]))
  return {
    height: bottom + 20,
    follow: true,
    marks: marks.map((mark) => (mark.same ? { ...mark, trace: `${traces.get(mark.same)}${wayOf([mark], radius + 5)}` } : mark)),
    draw: () => (
      <>
        {lines.map(({ top, dots }, row) => (
          <g key={row} data-row={row}>
            {ticks.map((tick) => <line key={tick} x1={x(tick)} x2={x(tick)} y1={top} y2={top + height} className="stroke-dash-border-subtle" />)}
            {dots.map((dot) => <circle key={dot.index} data-dot cx={dot.x} cy={dot.y} r={radius} fill={colour} />)}
            <line data-line x1={x(rows[row].line)} x2={x(rows[row].line)} y1={top + 1} y2={top + height - 1} strokeWidth={2.5} className="stroke-dash-heading" />
            {words(row, top)}
          </g>
        ))}
        {ticks.map((tick, index) => <text key={tick} x={x(tick)} y={bottom + 16} textAnchor={index === 0 ? 'start' : tick === most ? 'end' : 'middle'} className="fill-dash-text-muted text-[12px]">{tick}{tick === most && unit ? ` ${unit}` : ''}</text>)}
      </>
    ),
  }
}

/** One row of dots for each kind of work, with its name and how many dots it has. No model is meant, so the dots are grey. */
export function WorkRows({ rows, ticks, unit, alt, keys }: { rows: readonly (Row & { name: string; count: string })[]; ticks: readonly number[]; unit?: string; alt: string; keys: string }) {
  const layout = useMemo(() => (width: number) => {
    const phone = width < PHONE
    const left = phone ? 0 : 208
    return dotRows({
      rows, ticks, unit, colour: 'hsl(var(--dash-text-muted))', left, right: width, height: phone ? 20 : 30, above: () => (phone ? 17 : 0), gap: phone ? 3 : 4,
      words: (row, top) => (phone
        ? <text y={top - 4} className="fill-dash-text text-[13px]">{rows[row].name}<tspan dx={6} className="fill-dash-text-muted text-[12px]">{rows[row].count}</tspan></text>
        : <><text y={top + 19} className="fill-dash-text text-[13px]">{rows[row].name}</text><text x={left - 12} y={top + 19} textAnchor="end" className="fill-dash-text-muted text-[12px]">{rows[row].count}</text></>),
    })
  }, [rows, ticks, unit])
  return <Plot layout={layout} alt={alt} keys={keys} />
}
