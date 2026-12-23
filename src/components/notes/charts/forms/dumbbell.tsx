import { max } from 'd3-array'
import { scaleLinear } from 'd3-scale'
import { PHONE, change, paint, say, written, type ChartView } from '../view'
import { isHollow, legendOf } from './looks'
import { HALO, STRONG, TEXT, TICK, Words, px, textWidth, wrap, type MarkText, type Part } from './parts'

/*
 * From one value to another, in rows, in the order the rows are given.
 *
 *   dumbbell({
 *     rows: [{ name: 'exp003', note: 'February 26', from: 211, to: 167 }, { name: 'exp013', from: 211, to: 164, strong: true }, …],
 *     from: { role: 'none', name: 'Recorded as a success' }, to: { role: 'success', name: 'Of those, own score 5 or more' },
 *     domain: [120, 220], unit: '', difference: true, axis: { ticks: [120, 140, …], name: 'Tasks' },
 *     mark: { value: '{from} → {to} ({difference})', name: '{row}, {note}' }, tableHead: ['Experiment', 'Date', 'Recorded', 'Own score 5 or more', 'Difference'],
 *   })
 *
 * - An end of role 'none', or with `look: 'outline'`, is a ring: the older or the
 *   merely recorded value.
 * - The two values stand at the outer sides of their dots. `values: false`
 *   leaves them out. `difference` prints what changed, with its sign, at the
 *   right end; a text instead of `true` is printed over that column.
 * - Short row names stand beside the row, long ones over it. `note` is a second,
 *   gray word after the name on a wide screen, such as a date.
 * - `highlight` is the place of a row with a ground behind it: the one picked in
 *   a control outside the drawing.
 * - `zone` shades a part of the axis, such as everything below the pass mark.
 * - For a pair of values in each of many runs, upright and by date, use overTime.
 * - Table: name, (note, if a row has one), from, to, (difference).
 */
export function dumbbell({ rows, from, to, domain, unit, values = true, difference = false, highlight, zone, axis, mark, tableHead }: {
  rows: readonly { name: string; note?: string; from: number; to: number; strong?: boolean }[]
  from: Part
  to: Part
  domain: readonly number[]
  unit: string
  values?: boolean
  difference?: boolean | string
  highlight?: number
  zone?: { from: number; to: number; name: string }
  axis?: { ticks: readonly number[]; name?: string }
  /** {row} {note} {from} {to} {difference} */
  mark: MarkText
  tableHead: readonly string[]
}): ChartView {
  const print = (value: number) => `${written(value)}${unit}`
  const digits = max(rows.flatMap((row) => [row.from, row.to]), (value) => (String(value).split('.')[1] ?? '').length) ?? 0
  const changed = (row: { from: number; to: number }) => `${change(row.to - row.from, digits)}${unit}`
  const noted = rows.some((row) => row.note)
  return {
    legend: legendOf([from, to], 'dot'),
    table: { head: tableHead, rows: rows.map((row) => [row.name, ...(noted ? [row.note ?? ''] : []), print(row.from), print(row.to), ...(difference ? [changed(row)] : [])]) },
    layout: (width) => {
      const phone = width < PHONE
      const nameWidth = max(rows, (row) => textWidth(row.name, row.strong || highlight !== undefined ? STRONG : TEXT)) ?? 0
      const noteWidth = phone || !noted ? 0 : (max(rows, (row) => textWidth(row.note ?? '', TICK)) ?? 0) + 12
      const over = nameWidth + noteWidth > width * 0.36
      const right = difference ? Math.ceil(Math.max(max(rows, (row) => textWidth(changed(row), STRONG)) ?? 0, typeof difference === 'string' ? 34 : 0)) + 10 : 0
      const air = values ? Math.ceil((max(rows.flatMap((row) => [row.from, row.to]), (value) => textWidth(print(value), TICK)) ?? 0) + 14) : 9
      // The picked row has a ground, so its words keep off the edge of it, and the others with them.
      const pad = highlight === undefined ? 0 : 8
      const left = over ? pad : Math.ceil(nameWidth + noteWidth) + 8 + pad
      // A long name over its row may go on in a second line, short of the difference at its end.
      const names = rows.map((row) => (over ? wrap(row.name, width - (difference ? right + 8 : 0) - 2 * pad, STRONG) : [row.name]))
      const nameTall = over ? (max(names, (one) => one.length) ?? 1) * 15 + 1 : 0
      const pitch = over ? nameTall + 28 : rows.length > 12 ? 22 : 30
      const differenceHead = typeof difference === 'string' ? wrap(difference, Math.max(right + 40, 80), TICK, true) : []
      const zoneName = zone ? wrap(zone.name, Math.max(90, width * 0.36), TICK, true) : []
      const top = Math.max(differenceHead.length, zoneName.length) * 13 + (differenceHead.length || zoneName.length ? 6 : 2)
      const x = scaleLinear().domain([...domain]).range([left + air, width - right - air - pad])
      const y = (index: number) => top + index * pitch + (over ? nameTall + 11 : pitch / 2)
      const foot = top + rows.length * pitch
      const slotsOf = (row: typeof rows[number]) => ({ row: row.name, note: row.note ?? '', from: print(row.from), to: print(row.to), difference: changed(row) })
      const axisName = axis?.name ? wrap(axis.name, width, TICK) : []
      const axisLines = axis ? 1 + axisName.length : 0
      return {
        height: Math.ceil(foot + (axis ? 6 + axisLines * 15 : 4)),
        marks: rows.map((row, index) => ({
          x: Math.min(x(row.from), x(row.to)) - 8, y: y(index) - 9, w: Math.abs(x(row.from) - x(row.to)) + 16, h: 18, row: index, value: say(mark.value, slotsOf(row)), name: say(mark.name, slotsOf(row)),
        })),
        draw: () => (
          <>
            <g data-back>
              {highlight !== undefined && rows[highlight] && <rect x={0} y={px(top + highlight * pitch + (over ? 0 : 1))} width={width} height={pitch - 2} rx="4" className="fill-dash-card-active" />}
              {zone && <rect x={px(x(zone.from))} y={top - 2} width={px(x(zone.to) - x(zone.from))} height={px(foot - top + 2)} fill={paint('context')} fillOpacity="0.2" />}
              {axis?.ticks.map((tick) => <line key={tick} x1={px(x(tick))} x2={px(x(tick))} y1={top} y2={px(foot)} className="stroke-dash-border" />)}
            </g>
            {zone && <Words x={x(zone.from) < width / 2 ? x(zone.from) : x(zone.to)} y={11} anchor={x(zone.from) < width / 2 ? 'start' : 'end'} words={zoneName} pitch={13} className={TICK} />}
            {differenceHead.length > 0 && <Words x={width - pad} y={11} anchor="end" words={differenceHead} pitch={13} className={TICK} />}
            {rows.map((row, index) => {
              const ends = [{ value: row.from, part: from }, { value: row.to, part: to }]
              const [low, high] = [...ends].sort((a, b) => a.value - b.value)
              const strong = row.strong || highlight === index
              // The number of a value keeps the line behind its row, or that of the axis, out of its letters. A row with a ground has no such line.
              const numberLook = highlight === index || zone ? { className: TICK } : { ...HALO, className: `${TICK} stroke-dash-page` }
              const nameAt = over ? y(index) - 11 - names[index].length * 15 + 11 : y(index) + 4
              return (
                <g key={index}>
                  {!axis && !zone && highlight !== index && <line x1={left} x2={width - right - pad} y1={px(y(index))} y2={px(y(index))} className="stroke-dash-border" />}
                  <Words x={pad} y={nameAt} words={names[index]} className={strong ? STRONG : TEXT} />
                  {row.note && noteWidth > 0 && !over && <text x={left - 8} y={px(y(index) + 4)} textAnchor="end" className={TICK}>{row.note}</text>}
                  <line x1={px(x(low.value))} x2={px(x(high.value))} y1={px(y(index))} y2={px(y(index))} stroke={paint('context')} strokeWidth="3" />
                  {low.value === high.value
                    ? <><circle cx={px(x(low.value))} cy={px(y(index))} r="7.5" fill={paint(from.role)} /><circle cx={px(x(low.value))} cy={px(y(index))} r="4" fill={paint(to.role)} strokeWidth="1.5" className="stroke-dash-page" /></>
                    : ends.map(({ value, part }, end) => (isHollow(part)
                      ? <circle key={end} cx={px(x(value))} cy={px(y(index))} r="4.5" stroke={paint(part.role)} strokeWidth="2.5" className="fill-dash-page" />
                      : <circle key={end} cx={px(x(value))} cy={px(y(index))} r="5" fill={paint(part.role)} strokeWidth="1.5" className="stroke-dash-page" />))}
                  {values && low.value !== high.value && <text x={px(x(low.value) - 10)} y={px(y(index) + 4)} textAnchor="end" {...numberLook}>{print(low.value)}</text>}
                  {values && <text x={px(x(high.value) + 10)} y={px(y(index) + 4)} {...numberLook}>{print(high.value)}</text>}
                  {difference && <text x={width - pad} y={px(over ? nameAt : y(index) + 4)} textAnchor="end" className={STRONG}>{changed(row)}</text>}
                </g>
              )
            })}
            {axis?.ticks.map((tick) => <text key={tick} x={px(x(tick))} y={foot + 15} textAnchor="middle" className={TICK}>{print(tick)}</text>)}
            {axisName.length > 0 && <Words x={width} y={foot + 30} anchor="end" words={axisName} className={TICK} />}
          </>
        ),
      }
    },
  }
}
