import { max, sum } from 'd3-array'
import { PHONE, paint, say, textWidth, type ChartView } from '../view'
import { STRONG, TEXT, type MarkText, type Part } from './parts'

/** Where each group went. */
export function flow({ from, to, links, heads, mark, tableHead }: {
  from: readonly Part[]
  to: readonly Part[]
  /** [index in from, index in to, tasks] */
  links: readonly (readonly number[])[]
  heads: readonly [string, string]
  /** {from} {to} {count} */
  mark: MarkText
  tableHead: readonly string[]
}): ChartView {
  const out = from.map((_, index) => sum(links.filter(([i]) => i === index), ([, , count]) => count))
  const into = to.map((_, index) => sum(links.filter(([, j]) => j === index), ([, , count]) => count))
  return {
    legend: from,
    total: sum(links, ([, , count]) => count),
    table: { head: tableHead, rows: links.map(([i, j, count]) => [from[i].name, to[j].name, count]) },
    layout: (width) => {
      const phone = width < PHONE
      const longest = max([...from, ...to], (part) => textWidth(part.name, 12)) ?? 0
      const side = Math.min(width * 0.38, longest + (phone ? 10 : 44))
      const head = 26
      const gap = phone ? 22 : 12
      const body = 250
      const unit = (body - gap * (Math.max(from.length, to.length) - 1)) / sum(out)
      const stack = (sizes: number[]) => sizes.map((_, index) => head + sum(sizes.slice(0, index), (size) => size * unit) + index * gap)
      const [lefts, rights] = [stack(out), stack(into)]
      const [x0, x1] = [side + 10, width - side - 10]
      const bend = (x0 + x1) / 2
      const ribbons = links.map(([i, j, count]) => {
        const y0 = lefts[i] + unit * sum(links.filter(([a, b]) => a === i && b < j), ([, , n]) => n)
        const y1 = rights[j] + unit * sum(links.filter(([a, b]) => b === j && a < i), ([, , n]) => n)
        const thick = Math.max(1.5, count * unit)
        return { i, j, count, y0, y1, thick, d: `M${x0} ${y0}C${bend} ${y0} ${bend} ${y1} ${x1} ${y1}V${y1 + thick}C${bend} ${y1 + thick} ${bend} ${y0 + thick} ${x0} ${y0 + thick}Z` }
      })
      const node = (part: Part, count: number, y: number, x: number, left: boolean) => (
        <g key={`${left}${part.role}`}>
          <rect x={x} y={y} width="10" height={Math.max(1.5, count * unit)} rx="2" fill={paint(part.role)} />
          <text x={left ? x - 8 : x + 18} y={y + Math.max(phone ? 8 : 12, (count * unit) / 2 + (phone ? -3 : 4))} textAnchor={left ? 'end' : 'start'} className={TEXT}>
            {part.name}{phone ? '' : ' '}<tspan className="fill-dash-heading font-semibold" {...(phone ? { x: left ? x - 8 : x + 18, dy: 14 } : {})}>{count}</tspan>
          </text>
        </g>
      )
      return {
        height: head + body + gap + 8,
        marks: ribbons.map(({ i, j, count, y0, y1, thick }) => {
          const slots = { from: from[i].name, to: to[j].name, count }
          return { x: bend - 14, y: (y0 + y1) / 2 - 2, w: 28, h: thick + 4, row: i, value: say(mark.value, slots), name: say(mark.name, slots) }
        }),
        draw: () => (
          <>
            <text x={x0} y={13} textAnchor="end" className={STRONG}>{heads[0]}</text>
            <text x={x1} y={13} className={STRONG}>{heads[1]}</text>
            {ribbons.map((ribbon) => <path key={`${ribbon.i}-${ribbon.j}`} data-count={ribbon.count} d={ribbon.d} fill={paint(from[ribbon.i].role)} fillOpacity="0.32" />)}
            {from.map((part, index) => node(part, out[index], lefts[index], x0 - 10, true))}
            {to.map((part, index) => node(part, into[index], rights[index], x1, false))}
          </>
        ),
      }
    },
  }
}
