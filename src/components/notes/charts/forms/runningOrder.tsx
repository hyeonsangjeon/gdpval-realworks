import { max, sum } from 'd3-array'
import { PHONE, paint, say, type ChartView, type Mark, type Role } from '../view'
import { thin } from './looks'
import { Lines, STRONG, STRONG_TICK, TEXT, TICK, held, percent, px, textWidth, type MarkText, type TextLine } from './parts'

/*
 * The order in which things run, one row for each group they belong to, and a
 * line where the run stops: what stands behind it was never run. Each thing is
 * a small upright bar at its place in the order, and a few of one kind (a job)
 * run one after the other as a block.
 *
 *   runningOrder({
 *     rows: [{ name: 'Wholesale trade', blocks: [{ name: 'Order clerks', from: 71 }, …] }, …], endOf: (missing, of) => '15 of 25 missing',
 *     total: 220, size: 5, stop: 166, stopName: 'Task 166', actual: { at: 166, name: 'July really stopped here' },
 *     ran: { role: 'context', name: 'Tasks run' }, missing: { role: 'less-2', name: 'Missing tasks' }, sumName: 'Total',
 *     ticks: [1, 50, 100, …], axis: 'Order in which the tasks run', mark: { none: '…', some: '…', all: '…', name: '{block}' }, tableHead: [...],
 *   })
 *
 * - `stop` is what the reader moves. `actual` stays where it is, under the
 *   plot, so that what happened and what is only imagined never mix.
 * - One mark for each block, because a single bar is too thin for a finger.
 *   Its value is `none`, `some` or `all`, by how many of the block are missing.
 * - Neither the height nor the axis depends on `stop`: the end of a row has room for the longest text it can get.
 * - The row that loses the largest share has its number in bold.
 */

/** A colour and a name for one of the two sides of the line. */
interface Side { role: Exclude<Role, 'none'>; name: string }

export function runningOrder({ rows, endOf, total, size, stop, stopName, actual, ran, missing, ticks, axis, sumName, mark, tableHead }: {
  rows: readonly {
    name: string
    /** `from` is the place of its first one, counted from 1. */
    blocks: readonly { name: string; from: number }[]
  }[]
  /** At the right end of a row: how many of it are missing. */
  endOf: (missing: number, of: number) => string
  total: number
  /** How many stand in a block. */
  size: number
  /** The last one that ran. */
  stop: number
  /** Over the line. */
  stopName: string
  actual: { at: number; name: string }
  ran: Side
  missing: Side
  ticks: readonly { at: number; name: string }[]
  axis: string
  /** The last line of the table. */
  sumName: string
  /** {count} (of the block) {missing} {block} {row} {from} {to} */
  mark: { none: string; some: string; all: string } & Pick<MarkText, 'name'>
  /** The row, how many ran, how many are missing, the share of the missing. */
  tableHead: readonly string[]
}): ChartView {
  /** How many of the places from `from` on lie behind the line. */
  const behind = (from: number) => Math.max(0, Math.min(size, from + size - 1 - stop))
  const lost = rows.map((row) => sum(row.blocks, (block) => behind(block.from)))
  const all = rows.map((row) => row.blocks.length * size)
  const share = (index: number) => lost[index] / all[index]
  const most = max(rows, (_, index) => share(index)) ?? 0
  if (sum(all) !== total) throw new Error(`the rows hold ${sum(all)} of ${total}`)
  return {
    legend: [ran, missing].map(({ role, name }) => ({ role: thin(role), name, shape: 'tick' as const })),
    total,
    table: {
      head: tableHead,
      rows: [
        ...rows.map((row, index) => [row.name, all[index] - lost[index], lost[index], percent(lost[index], all[index])]),
        [sumName, String(stop), String(total - stop), percent(total - stop, total)],
      ],
    },
    layout: (width) => {
      const phone = width < PHONE
      const texts: TextLine[] = []
      const nameRoom = phone ? 0 : (max(rows, (row) => textWidth(row.name)) ?? 0) + 14
      const endRoom = phone ? 0 : (max([...new Set(all)], (of) => max(Array.from({ length: of + 1 }, (_, count) => textWidth(endOf(count, of), STRONG)))) ?? 0) + 12
      const wide = width - nameRoom - endRoom
      const block = (wide * size) / total
      // A little more air between two blocks than between the bars of one, so that five are seen as five.
      const air = Math.min(3, block * 0.16)
      const bar = (block - air) / size
      /** The place on the axis after the first `count` have run. */
      const edge = (count: number) => {
        const [full, rest] = [Math.floor(count / size), count % size]
        return nameRoom + full * block + (rest ? air / 2 + rest * bar : 0)
      }

      const top = 20
      const tall = phone ? 15 : 18
      const pitch = phone ? 38 : 27
      const lead = phone ? 18 : 0
      const rowTop = (index: number) => top + 6 + index * pitch + lead
      const floor = rowTop(rows.length - 1) + tall + 8
      rows.forEach((row, index) => {
        const y = phone ? rowTop(index) - 6 : rowTop(index) + tall / 2 + 4
        texts.push({ x: 0, y, text: row.name, className: phone ? STRONG : TEXT }, { x: width, y, text: endOf(lost[index], all[index]), className: most > 0 && share(index) === most ? STRONG : TEXT, anchor: 'end' })
      })

      const line = edge(stop)
      const real = edge(actual.at)
      // On a phone the names and the numbers stand over their rows, and the line may stand anywhere: it leaves out what is written.
      const dashes = phone ? rows.map((_, index) => [rowTop(index) - 3, rowTop(index) + tall + 3]) : [[top - 3, floor]]
      const bars = (side: boolean) => rows.flatMap((row, index) => row.blocks.flatMap(({ from }) => (
        Array.from({ length: size }, (_, place) => place).filter((place) => (from + place > stop) === side).map((place) => `M${px(edge(from - 1) + air / 2 + (place + 0.5) * bar)} ${rowTop(index)}v${tall}`)
      ))).join('')
      const marks: Mark[] = rows.flatMap((row, index) => [...row.blocks].sort((a, b) => a.from - b.from).map((one) => {
        const gone = behind(one.from)
        const slots = { count: size, missing: gone, block: one.name, row: row.name, from: one.from, to: one.from + size - 1 }
        return { x: edge(one.from - 1), y: rowTop(index), w: block, h: tall, row: index, value: say(gone === 0 ? mark.none : gone === size ? mark.all : mark.some, slots), name: say(mark.name, slots) }
      }))
      const plotEnd = nameRoom + wide
      return {
        height: floor + 52,
        marks,
        draw: () => (
          <>
            <g data-back>
              <rect x={px(line)} y={top} width={px(Math.max(0, plotEnd - line))} height={floor - top} fill={paint('context')} fillOpacity="0.2" />
              {rows.map((row, index) => <line key={row.name} x1={nameRoom} x2={px(plotEnd)} y1={rowTop(index) + tall / 2} y2={rowTop(index) + tall / 2} className="stroke-dash-border" />)}
              <line x1={nameRoom} x2={px(plotEnd)} y1={floor} y2={floor} className="stroke-dash-border-active" />
            </g>
            <path data-count={stop} d={bars(false)} fill="none" stroke={paint(thin(ran.role))} strokeWidth={px(bar * 0.62)} />
            <path data-count={total - stop} d={bars(true)} fill="none" stroke={paint(missing.role)} strokeWidth={px(bar * 0.72)} />
            {dashes.map(([from, to]) => <line key={from} x1={px(line)} x2={px(line)} y1={from} y2={to} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />)}
            <text {...held(line, textWidth(stopName, STRONG), width)} y={12} className={STRONG}>{stopName}</text>
            <Lines lines={texts} />
            {ticks.map(({ at, name }) => <text key={at} {...held(edge(at) - bar / 2, textWidth(name, TICK), width)} y={floor + 15} className={TICK}>{name}</text>)}
            <path d={`M${px(real)} ${floor + 3}l4.5 8h-9z`} className="fill-dash-heading" />
            <text {...held(real, textWidth(actual.name, STRONG_TICK), width)} y={floor + 31} className={STRONG_TICK}>{actual.name}</text>
            <text x={px(plotEnd)} y={floor + 47} textAnchor="end" className={TICK}>{axis}</text>
          </>
        ),
      }
    },
  }
}
