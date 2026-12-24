import { max, sum } from 'd3-array'
import { PHONE, say, type ChartView } from '../view'
import { Dot } from './looks'
import { LARGE, Lines, STRONG, TEXT, px, textWidth, wrap, type MarkText, type Part, type TextLine } from './parts'

/*
 * What went one way and what went the other: a dot for each task, to the left
 * or to the right of one line down the middle. For the same things measured
 * twice, where the question is whether the two sides balance.
 *
 *   bothWays({
 *     rows: [{ name: 'Nothing changed', note: 'long → the same long', left: [2, 12, …], right: [1, 4, …] }, …], after: 1,
 *     left: { role: 'none', name: 'Got better', note: 'failed → succeeded' }, right: { role: 'less', name: 'Got worse', note: 'succeeded → failed' },
 *     taskName, mark: { value: '{side} ({means})', name: '{task}' }, table: { head: […], rows: [[…], …] },
 *   })
 *
 * - The first dots stand at the line, so an arm is as long as its number. The
 *   number stands at the end of the arm.
 * - `after` leaves more room after that many rows: what comes before is the
 *   measure for what follows.
 * - The two sides are told apart by their place, and by one of them being hollow.
 * - Table: the chart's own. Its numbers have to add up to the dots; write what
 *   is no dot as text.
 */
export function bothWays({ rows, left, right, after = 0, taskName, mark, table }: {
  /** `left` and `right` are the tasks on each side. */
  rows: readonly { name: string; note: string; left: readonly number[]; right: readonly number[] }[]
  /** `note` stands behind the name at the head of the side. */
  left: Part & { note: string }
  right: Part & { note: string }
  after?: number
  taskName: (task: number) => string
  /** {side}, {means}: its note, {row} {note} {task} */
  mark: MarkText
  table: ChartView['table']
}): ChartView {
  return {
    total: sum(rows, (row) => row.left.length + row.right.length),
    table,
    layout: (width) => {
      const phone = width < PHONE
      const high = phone ? 4 : 2
      const centre = phone ? 14 : 22
      const count = Math.max(...rows.flatMap((row) => [textWidth(String(row.left.length), LARGE), textWidth(String(row.right.length), LARGE)])) + (phone ? 7 : 12)
      const across = (tasks: readonly number[]) => Math.ceil(tasks.length / high)
      const [most, least] = [max(rows, (row) => across(row.right)) ?? 1, max(rows, (row) => across(row.left)) ?? 1]
      const pitch = Math.min(18, (width - centre - 2 * count) / (most + least))
      const r = pitch * 0.5 - (phone ? 1.1 : 1.4)
      // The whole stands in the middle of a wide drawing, but the names of the rows begin at its edge.
      const middle = (width - (most + least) * pitch - centre - 2 * count) / 2 + count + least * pitch + centre / 2
      const start = { left: middle - centre / 2 - pitch / 2, right: middle + centre / 2 + pitch / 2 }

      const texts: TextLine[] = []
      // The heads of the two sides, each against the line: the name, and under it what it means.
      const heads = ([['left', left, middle - centre / 2], ['right', right, width - middle - centre / 2]] as const).map(([side, own, room]) => ({
        side, names: wrap(own.name, room, STRONG), notes: wrap(own.note, room, TEXT),
      }))
      const headTall = (max(heads, (head) => head.names.length + head.notes.length) ?? 0) * 15
      for (const { side, names, notes } of heads) {
        const place = side === 'left' ? { x: middle - centre / 2, anchor: 'end' as const } : { x: middle + centre / 2, anchor: 'start' as const }
        names.forEach((text, line) => texts.push({ ...place, y: 12 + line * 15, text, className: STRONG }))
        notes.forEach((text, line) => texts.push({ ...place, y: 12 + (names.length + line) * 15, text, className: TEXT }))
      }

      let y = headTall + 12
      const placed = rows.map((row, index) => {
        if (index > 0) y += index === after ? (phone ? 24 : 28) : phone ? 14 : 16
        const inOne = textWidth(row.name, STRONG) + 8 + textWidth(row.note, TEXT) <= width
        const notes = wrap(row.note, width, TEXT)
        if (!inOne) notes.forEach((text, line) => texts.push({ x: 0, y: y + 27 + line * 15, text, className: TEXT }))
        const nameAt = y + 12
        const nameTall = (inOne ? 1 : 1 + notes.length) * 15 + 7
        const top = y + nameTall
        y = top + high * pitch
        const arm = (side: 'left' | 'right') => row[side].map((task, place) => ({
          task, side, x: start[side] + Math.floor(place / high) * pitch * (side === 'left' ? -1 : 1), y: top + ((place % high) + 0.5) * pitch,
        }))
        const end = (side: 'left' | 'right') => (side === 'left' ? middle - centre / 2 - across(row.left) * pitch - (phone ? 3 : 6) : middle + centre / 2 + across(row.right) * pitch + (phone ? 3 : 6))
        texts.push(
          { x: end('left'), y: top + (high * pitch) / 2 + 5, text: String(row.left.length), className: LARGE, anchor: 'end' },
          { x: end('right'), y: top + (high * pitch) / 2 + 5, text: String(row.right.length), className: LARGE },
        )
        return { row, index, top, nameAt, inOne, dots: [...arm('left').reverse(), ...arm('right')] }
      })
      return {
        height: Math.ceil(y + 4),
        marks: placed.flatMap(({ row, index, dots }) => dots.map(({ task, side, x, y: cy }) => {
          const { name, note } = side === 'left' ? left : right
          const own = { side: name, means: note, row: row.name, note: row.note, task: taskName(task) }
          return { x, y: cy, r, row: index, same: task, value: say(mark.value, own), name: say(mark.name, own) }
        })),
        draw: () => (
          <>
            {placed.map(({ index, top }) => <line key={index} x1={px(middle)} x2={px(middle)} y1={px(top - 3)} y2={px(top + high * pitch + 3)} strokeWidth="1.5" className="stroke-dash-text-secondary" />)}
            {placed.map(({ row, index, dots }) => (['left', 'right'] as const).map((side) => (
              <g key={`${index} ${side}`} data-count={row[side].length}>
                {dots.filter((dot) => dot.side === side).map((dot) => <Dot key={dot.task} state={side === 'left' ? left : right} x={dot.x} y={dot.y} r={r} />)}
              </g>
            )))}
            {/* One text for the name and what was done, so that they stand close whatever the font. */}
            {placed.map(({ row, index, nameAt, inOne }) => <text key={index} x={0} y={px(nameAt)} className={STRONG}>{row.name}{inOne && <tspan dx="8" className="fill-dash-text-secondary font-normal">{row.note}</tspan>}</text>)}
            <Lines lines={texts} />
          </>
        ),
      }
    },
  }
}
