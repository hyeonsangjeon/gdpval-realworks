import { sum } from 'd3-array'
import { PHONE, amount, paint, paintAmount, say, type ChartView } from '../view'
import { GAP, TEXT, TICK, textWidth, type MarkText } from './parts'

/*
 * A grid of amounts: the stronger a cell, the more. For states there is
 * stateMap. The list page draws the flat twin of its blocks with it.
 *
 *   heatMap({
 *     rows: industries.map((one) => one.name), columns: runs.map((run) => run.id), values: [[9, 10, null, …], …], most: 13,
 *     kinds: runs.map((run) => ({ name: 'March', short: 'Mar' })), scale: { low: 'none', high: '{most} tasks' },
 *     mark: { value: '{value} tasks', name: '{column} · {row}' }, tableHead: ['Industry', …],
 *   })
 */
export function heatMap({ rows, columns, kinds = [], values, most, mark, scale, tableHead, rowHeight = 22 }: {
  rows: readonly string[]
  columns: readonly string[]
  /** What each column belongs to, such as its model. Neighbours of one kind share a name over them. */
  kinds?: readonly { name: string; short?: string }[]
  values: readonly (readonly (number | null)[])[]
  most: number
  /** {row} {column} {value} */
  mark: MarkText
  /** What the palest and the darkest mean. `{most}` is the darkest cell, filled in here so that it cannot be another number. */
  scale: { low: string; high: string }
  tableHead: readonly string[]
  /** The height of a row on a wide screen. */
  rowHeight?: number
}): ChartView {
  const groups = kinds.reduce<{ name: string; short?: string; span: number }[]>((found, kind) => {
    const last = found[found.length - 1]
    if (last?.name === kind.name) last.span += 1
    else found.push({ ...kind, span: 1 })
    return found
  }, [])
  return {
    total: sum(values.flat(), (value) => value ?? 0),
    table: { head: tableHead, rows: rows.map((name, index) => [name, ...values[index]]) },
    layout: (width) => {
      const phone = width < PHONE
      const names = phone ? 0 : 128
      const head = 22
      const cell = (width - names) / columns.length
      const tall = phone ? 18 : rowHeight
      const pitch = tall + (phone ? 20 : GAP)
      const top = (row: number) => head + row * pitch + (phone ? 16 : 0)
      const printed = cell >= 26
      const height = head + rows.length * pitch + 34
      return {
        height,
        marks: rows.flatMap((row, r) => columns.map((column, c) => {
          const value = values[r][c]
          const slots = { row, column, value: value ?? '–' }
          return { x: names + c * cell, y: top(r), w: cell - GAP, h: tall, row: r, value: say(mark.value, slots), name: say(mark.name, slots) }
        })),
        draw: () => {
          let start = 0
          /** Where the last name that fits over its columns ends. */
          let used = 0
          return (
            <>
              {groups.map(({ name, short = '', span }) => {
                const x = names + start * cell
                start += span
                const wide = span * cell - 6
                const fitting = [name, short].find((one) => one && textWidth(one, TICK) <= wide)
                if (fitting) used = x + textWidth(fitting, TICK)
                // The last one says where the row of names leads to, so it may reach back over its neighbours if they have none.
                const last = !fitting && start === columns.length ? [name, short].find((one) => one && width - textWidth(one, TICK) > used + 8) : undefined
                return (
                  <g key={name + x}>
                    <line x1={x} x2={x + span * cell - GAP} y1={head - 5.5} y2={head - 5.5} className="stroke-dash-border-active" />
                    {fitting && <text x={x} y={head - 10} className={TICK}>{fitting}</text>}
                    {last && <text x={width - GAP} y={head - 10} textAnchor="end" className={TICK}>{last}</text>}
                  </g>
                )
              })}
              {rows.map((row, r) => (
                <g key={row}>
                  <text x={0} y={phone ? top(r) - 5 : top(r) + tall / 2 + 4} className={TEXT}>{row}</text>
                  {columns.map((column, c) => {
                    const value = values[r][c]
                    const x = names + c * cell
                    if (value === null) return <line key={column} x1={x + cell / 2 - 4} x2={x + cell / 2 + 2} y1={top(r) + tall / 2} y2={top(r) + tall / 2} stroke={paint('none')} strokeWidth="1.5" />
                    const step = amount(value / most)
                    return (
                      <g key={column} data-count={value}>
                        <rect x={x} y={top(r)} width={cell - GAP} height={tall} rx="2" fill={paintAmount(step)} />
                        {printed && <text x={x + (cell - GAP) / 2} y={top(r) + tall / 2 + 4} textAnchor="middle" className={`text-[11px] chart-amount-${step}`}>{value}</text>}
                      </g>
                    )
                  })}
                </g>
              ))}
              {/* The scale: what the palest and the darkest mean. */}
              {Array.from({ length: 7 }, (_, step) => <rect key={step} x={names + step * 18} y={height - 14} width="16" height="10" rx="2" fill={paintAmount(step)} />)}
              <text x={names + 7 * 18 + 6} y={height - 5} className={TICK}>{`${scale.low} → ${say(scale.high, { most })}`}</text>
            </>
          )
        },
      }
    },
  }
}
