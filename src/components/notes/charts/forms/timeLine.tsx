import { scaleLinear } from 'd3-scale'
import { PHONE, inkOn, paint, say, textWidth, type ChartView } from '../view'
import { GAP, STRONG, TICK, type MarkText, type Part } from './parts'

/** When, and for how long. */
export function timeLine({ lanes, kinds, marks: lines, domain, unit, mark, tableHead }: {
  lanes: { name: string; spans: readonly { from: number; to: number; kind: string }[] }[]
  kinds: Readonly<Record<string, Part>>
  marks: readonly { at: number; name: string }[]
  domain: readonly number[]
  unit: string
  /** {lane} {kind} {from} {to} {length} */
  mark: MarkText
  tableHead: readonly string[]
}): ChartView {
  return {
    legend: Object.values(kinds),
    table: { head: tableHead, rows: lanes.flatMap((lane) => lane.spans.map((span) => [lane.name, kinds[span.kind].name, span.from, span.to])) },
    layout: (width) => {
      const tall = 24
      const pitch = 56
      const top = (lane: number) => 34 + lane * pitch
      const x = scaleLinear().domain([...domain]).range([0, width - 1])
      const height = 34 + lanes.length * pitch + 14
      const rule = height - 24
      return {
        height,
        marks: lanes.flatMap((lane, row) => lane.spans.map((span) => {
          const slots = { lane: lane.name, kind: kinds[span.kind].name, from: span.from, to: span.to, length: span.to - span.from }
          return { x: x(span.from), y: top(row), w: x(span.to) - x(span.from) - GAP, h: tall, row, value: say(mark.value, slots), name: say(mark.name, slots) }
        })),
        draw: () => (
          <>
            {lanes.map((lane, row) => (
              <g key={lane.name}>
                <text x={0} y={top(row) - 7} className={STRONG}>{lane.name}</text>
                {lane.spans.map((span) => {
                  const wide = x(span.to) - x(span.from) - GAP
                  const label = `${span.to - span.from}${unit}`
                  const role = kinds[span.kind].role
                  return (
                    <g key={span.from} data-count={span.to - span.from}>
                      <rect x={x(span.from)} y={top(row)} width={wide} height={tall} rx="4" fill={paint(role)} />
                      {role !== 'none' && textWidth(label, 12) + 14 <= wide && <text x={x(span.from) + 8} y={top(row) + 16} fill={inkOn(role)} className="text-[12px] font-semibold">{label}</text>}
                    </g>
                  )
                })}
              </g>
            ))}
            {lines.map((line) => (
              <g key={line.name}>
                <line x1={x(line.at)} x2={x(line.at)} y1={20} y2={rule} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />
                <text x={x(line.at)} y={13} textAnchor={x(line.at) > width * 0.6 ? 'end' : 'start'} className={TICK}>{line.name}</text>
              </g>
            ))}
            <line x1={0} x2={width} y1={rule} y2={rule} className="stroke-dash-border-active" />
            {x.ticks(width < PHONE ? 4 : 7).map((tick, index, all) => <text key={tick} x={x(tick)} y={rule + 16} textAnchor={index === 0 ? 'start' : index === all.length - 1 && x(tick) > width - 20 ? 'end' : 'middle'} className={TICK}>{tick}{unit}</text>)}
          </>
        ),
      }
    },
  }
}
