import { scaleLinear } from 'd3-scale'
import { PHONE, paint, say, type ChartView } from '../view'
import { TEXT, TICK, type MarkText, type Part } from './parts'

/** From one value to the next, in rows. */
export function dumbbell({ rows, from, to, domain, unit, mark, tableHead }: {
  rows: { name: string; from: number; to: number }[]
  from: Part
  to: Part
  domain: readonly number[]
  unit: string
  /** {row} {from} {to} */
  mark: MarkText
  tableHead: readonly string[]
}): ChartView {
  const print = (value: number) => `${value}${unit}`
  return {
    legend: [{ ...from, shape: 'dot' }, { ...to, shape: 'dot' }],
    table: { head: tableHead, rows: rows.map((row) => [row.name, print(row.from), print(row.to)]) },
    layout: (width) => {
      const phone = width < PHONE
      const names = phone ? 0 : 158
      const pitch = phone ? 46 : 32
      const room = 44
      const x = scaleLinear().domain([...domain]).range([names + (phone ? 6 : room), width - room])
      const y = (index: number) => index * pitch + (phone ? 31 : pitch / 2)
      return {
        height: rows.length * pitch + 6,
        marks: rows.map((row, index) => {
          const slots = { row: row.name, from: print(row.from), to: print(row.to) }
          return { x: Math.min(x(row.from), x(row.to)) - 8, y: y(index) - 9, w: Math.abs(x(row.from) - x(row.to)) + 16, h: 18, row: index, value: say(mark.value, slots), name: say(mark.name, slots) }
        }),
        draw: () => rows.map((row, index) => {
          const ends = [{ value: row.from, role: from.role }, { value: row.to, role: to.role }]
          const [low, high] = [...ends].sort((a, b) => a.value - b.value)
          return (
            <g key={row.name}>
              <line x1={names} x2={width} y1={y(index)} y2={y(index)} className="stroke-dash-border" />
              <text x={0} y={phone ? y(index) - 15 : y(index) + 4} className={TEXT}>{row.name}</text>
              <line x1={x(low.value)} x2={x(high.value)} y1={y(index)} y2={y(index)} stroke={paint('context')} strokeWidth="3" />
              {low.value === high.value
                ? <><circle cx={x(low.value)} cy={y(index)} r="7.5" fill={paint(from.role)} /><circle cx={x(low.value)} cy={y(index)} r="4" fill={paint(to.role)} strokeWidth="1.5" className="stroke-dash-page" /></>
                : ends.map((end) => <circle key={end.role} cx={x(end.value)} cy={y(index)} r="5" fill={paint(end.role)} strokeWidth="2" className="stroke-dash-page" />)}
              {low.value !== high.value && !phone && <text x={x(low.value) - 10} y={y(index) + 4} textAnchor="end" className={TICK}>{print(low.value)}</text>}
              <text x={x(high.value) + 10} y={y(index) + 4} className={TICK}>{print(high.value)}</text>
              {low.value !== high.value && phone && <text x={width} y={y(index) - 15} textAnchor="end" className={TICK}>{`${print(row.from)} → ${print(row.to)}`}</text>}
            </g>
          )
        }),
      }
    },
  }
}
