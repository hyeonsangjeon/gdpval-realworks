import { max, sum } from 'd3-array'
import { scaleLinear } from 'd3-scale'
import { PHONE, inkOn, paint, say, textWidth, type ChartView, type Role } from '../view'
import { GAP, boxPath, Hatch, STRONG, TEXT, percent, type MarkText, type Part } from './parts'

/** A whole and its parts, in rows. */
export function stackedRows({ rows, parts, mark, tableHead }: {
  rows: { name: string; parts: readonly number[] }[]
  parts: readonly Part[]
  /** {row} {part} {count} {share} */
  mark: MarkText
  tableHead: readonly string[]
}): ChartView {
  const most = max(rows, (row) => sum(row.parts)) ?? 1
  /** With one part only the rows are plain bars: thinner, and the number stands after the end of the bar. */
  const bars = parts.length === 1
  return {
    legend: bars ? undefined : parts,
    total: sum(rows, (row) => sum(row.parts)),
    table: { head: tableHead, rows: rows.map((row) => [row.name, ...row.parts]) },
    layout: (width) => {
      const phone = width < PHONE
      const names = phone ? 0 : 150
      const tall = bars ? 16 : 28
      const pitch = tall + (phone ? 28 : 12)
      const room = bars ? textWidth(most.toLocaleString('en-US'), 13) + 12 : 0
      const x = scaleLinear().domain([0, most]).range([names, width - room])
      const top = (row: number) => row * pitch + (phone ? 18 : 0)
      const pieces = rows.map((row) => row.parts.map((count, index) => ({ count, role: parts[index].role, name: parts[index].name, x: x(sum(row.parts.slice(0, index))), w: Math.max(0, x(count) - x(0) - GAP) })))
      return {
        height: rows.length * pitch - (phone ? 10 : 12),
        marks: rows.flatMap((row, r) => pieces[r].filter((piece) => piece.count > 0).map((piece) => {
          const slots = { row: row.name, part: piece.name, count: piece.count, share: percent(piece.count, sum(row.parts)) }
          return { x: piece.x, y: top(r), w: Math.max(piece.w, 1.5), h: tall, row: r, value: say(mark.value, slots), name: say(mark.name, slots) }
        })),
        draw: () => (
          <>
            {rows.map((row, r) => (
              <g key={row.name}>
                <text x={0} y={phone ? top(r) - 6 : top(r) + tall / 2 + 4} className={phone ? STRONG : TEXT}>{row.name}</text>
                {pieces[r].filter((piece) => piece.count > 0).map((piece) => {
                  const role = piece.role as Exclude<Role, 'none'>
                  const d = boxPath(piece.x, top(r), piece.w, tall)
                  return (
                    <g key={piece.role} data-count={piece.count}>
                      <rect x={piece.x} y={top(r)} width={piece.w} height={tall} rx={Math.min(4, piece.w / 2)} fill={paint(piece.role)} />
                      <Hatch d={d} role={piece.role} />
                      {bars && <text x={piece.x + piece.w + 7} y={top(r) + tall / 2 + 4.5} className="fill-dash-heading text-[13px] font-semibold">{piece.count.toLocaleString('en-US')}</text>}
                      {!bars && textWidth(String(piece.count), 13) + 12 <= piece.w && <text x={piece.x + 8} y={top(r) + tall / 2 + 5} fill={inkOn(role)} stroke={paint(role)} strokeWidth="5" paintOrder="stroke" className="text-[13px] font-semibold">{piece.count}</text>}
                    </g>
                  )
                })}
              </g>
            ))}
          </>
        ),
      }
    },
  }
}
