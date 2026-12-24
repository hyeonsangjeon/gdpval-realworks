import { max, sum } from 'd3-array'
import { PHONE, paint, say, written, type ChartView, type Look, type State } from '../view'
import { Boxes, type Box } from './looks'
import { LARGE, Lines, STRONG, TEXT, boxPath, px, spatially, textWidth, widestWord, wrap, type MarkText, type Part, type TextLine } from './parts'

/*
 * One square for each thing, sorted by why it happened, and the causes put
 * together under whose they are: a group has a heading with its sum, and under
 * it a row for each of its causes. So the parts can be seen adding up.
 *
 *   causeRows({
 *     groups: [
 *       { name: 'The model guessed wrong about a file', state: { role: 'a', … }, rows: [{ name: 'such as the name of an Excel column', items: [{ task: 34, slots: { run: 'exp013' } }, …] }] },
 *       { name: 'Our side', state: { role: 'b', … }, rows: [{ name: 'The code was cut off in the middle', items: … }, …] },
 *     ],
 *     taskName, mark: { value: '{cause}', name: '{task} · {run}' },
 *     table: { head: ['Cause', 'Errors'], rows: … },
 *   })
 *
 * A group of one cause needs no sum of its own, so its row has no number. On a
 * wide screen the names and numbers stand beside the squares, on a phone above
 * them. With one square in hand the other squares of the same task are framed.
 * An item may have a `look` of its own, such as a frame around those that lost
 * points; the legend for it is the chart's to give.
 */

/** A short text that a table may not break: a date, five numbers. */
export const unbroken = (text: string) => text.replace(/ /g, '\u00a0')

/** The strip at the left that holds a group together, and the air after it. */
const STRIP = 3
const INDENT = 15
/** From one line of a name to the next. */
const LEAD = 15

export function causeRows({ groups, taskName, mark, table }: {
  groups: readonly {
    name: string
    state: Part & State
    rows: readonly { name: string; items: readonly { task: number; look?: Look; slots?: Readonly<Record<string, string | number>> }[] }[]
  }[]
  taskName: (task: number) => string
  /** {cause}: the name of the row, {group} {task}, and what the item's own `slots` give */
  mark: MarkText
  table: ChartView['table']
}): ChartView {
  const rows = groups.flatMap((group, g) => group.rows.map((row, r) => ({ ...row, g, r, count: row.items.length })))
  return {
    total: sum(rows, (row) => row.count),
    table,
    layout: (width) => {
      const phone = width < PHONE
      const numbers = groups.map((group) => written(sum(group.rows, (row) => row.items.length)))
      const numberRoom = max(numbers, (number) => textWidth(number, LARGE)) ?? 0
      const names = groups.flatMap((group) => [{ text: group.name, className: LARGE }, ...group.rows.map((row) => ({ text: row.name, className: TEXT }))])
      // Beside the squares a name gets what the longest needs, but not much more than a third of the width.
      const nameRoom = phone ? width - INDENT - numberRoom - 12
        : Math.ceil(Math.max(Math.min(max(names, (name) => textWidth(name.text, name.className)) ?? 0, width * 0.3), max(names, (name) => widestWord(name.text, name.className)) ?? 0))
      const numbersTo = phone ? width : INDENT + nameRoom + 12 + numberRoom
      const from = phone ? INDENT : numbersTo + 16
      // 108 squares are three full lines of 36, or four of 27 where those would be too small.
      const across = phone ? Math.max(17, Math.floor((width - from) / 15.5)) : (width - from) / 36 >= 13.5 ? 36 : 27
      const pitch = Math.min((width - from) / across, 20)
      const size = pitch - Math.max(1.5, pitch * 0.16)

      const texts: TextLine[] = []
      const strips: { y: number; h: number }[] = []
      const squares: { box: Box; g: number; row: number; item: number }[] = []
      let y = 0
      groups.forEach((group, g) => {
        if (g) y += phone ? 20 : 22
        const top = y
        const alone = group.rows.length === 1
        const heading = wrap(group.name, nameRoom, LARGE, true)
        heading.forEach((text, line) => texts.push({ x: INDENT, y: y + 13 + line * 17, text, className: LARGE }))
        texts.push({ x: numbersTo, y: y + 13, text: numbers[g], className: LARGE, anchor: 'end' })
        y += heading.length * 17 + (alone ? 3 : 7)
        group.rows.forEach((row, r) => {
          const words = wrap(row.name, nameRoom, TEXT, true)
          words.forEach((text, line) => texts.push({ x: INDENT, y: y + 12 + line * LEAD, text, className: TEXT }))
          if (!alone) texts.push({ x: numbersTo, y: y + 12, text: written(row.items.length), className: STRONG, anchor: 'end' })
          // One cause alone has its squares beside its heading too.
          const start = phone ? y + words.length * LEAD + 6 : alone ? top + 1 : y + Math.max(0, (LEAD + 1 - size) / 2)
          row.items.forEach((_, item) => squares.push({ box: { x: from + (item % across) * pitch, y: start + Math.floor(item / across) * pitch, w: size, h: size }, g, row: rows.findIndex((one) => one.g === g && one.r === r), item }))
          const bottom = Math.max(y + words.length * LEAD, start + (Math.ceil(row.items.length / across) - 1) * pitch + size)
          y = bottom + (r === group.rows.length - 1 ? 1 : phone ? 9 : 8)
        })
        strips.push({ y: top, h: y - top })
      })

      return {
        height: Math.ceil(y),
        marks: spatially(squares.map(({ box, g, row, item }) => {
          const { name, items } = rows[row]
          const slots = { cause: name, group: groups[g].name, task: taskName(items[item].task), ...items[item].slots }
          return { ...box, same: items[item].task, value: say(mark.value, slots), name: say(mark.name, slots) }
        })),
        draw: () => (
          <>
            {strips.map((strip, g) => <path key={g} d={boxPath(0, px(strip.y), STRIP, px(strip.h))} fill={paint(groups[g].state.role)} />)}
            {rows.map(({ g, count }, row) => (
              <g key={row} data-count={count}>
                {[...new Set(rows[row].items.map((item) => item.look))].map((look) => <Boxes key={look ?? 'own'} state={look ? { ...groups[g].state, look } : groups[g].state} boxes={squares.filter((square) => square.row === row && rows[row].items[square.item].look === look).map((square) => square.box)} />)}
              </g>
            ))}
            <Lines lines={texts} />
          </>
        ),
      }
    },
  }
}
