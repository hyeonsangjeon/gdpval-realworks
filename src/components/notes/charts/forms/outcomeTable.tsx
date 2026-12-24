import { max } from 'd3-array'
import { PHONE, inkOn, paint, say, type ChartView, type Mark, type Role } from '../view'
import { Boxes, legendOf, strengthOf, type Box } from './looks'
import { Lines, STRONG, STRONG_TICK, TEXT, TICK, boxPath, px, textWidth, wrap, type MarkText, type Part, type TextLine } from './parts'

/*
 * What became of a few tasks a reader can picture, one after the other: a line
 * for each with its own name, and a cell for each run. For twenty lines, not for
 * two hundred: that is `stateMap`.
 *
 *   outcomeTable({
 *     columns: [{ name: 'May server', role: 'a' }, { name: 'July sandbox', role: 'c', picked: true }, …],
 *     states: [{ role: 'success', name: 'Success' }, { role: 'failed', look: 'soft', … }, { role: 'error', look: 'outline', … }],
 *     groups: [{
 *       name: 'Asks for program code: 3', short: 'Program code', end: 'Failed both times on the server too: 3', ended: 3,
 *       rows: [{ name: 'Query for highway map data', cells: [{ state: 2, text: 'Error', says: 'Error: …' }, …] }],
 *     }, …],
 *     mark: { value: '{outcome}', name: '{column}, {row}' }, tableHead: ['Task', 'Kind of task', 'May server', …],
 *   })
 *
 * - The names and the cells stay close together: on a wide screen the drawing
 *   takes only what they need. What is left at the right goes to `end`, which
 *   says something of the last `ended` lines of its group beside a bracket. On
 *   a phone it stands over these lines instead.
 * - A column's `role` is a bar under its name. The one that is `picked` stands
 *   on a pale ground: the tasks were chosen by it, so it can hold no surprise.
 * - A place beside the cells answers too: the cell of that line which is nearest.
 */
export function outcomeTable({ columns, states, groups, mark, tableHead }: {
  columns: readonly { name: string; role: Exclude<Role, 'none'>; picked?: boolean }[]
  states: readonly Part[]
  groups: readonly {
    name: string
    /** What the table calls it, without a count. */
    short: string
    end?: string
    /** How many lines, counted from the last, `end` is about. */
    ended?: number
    rows: readonly { name: string; cells: readonly { state: number; /** What is printed in the cell. */ text: string; /** What its mark says. */ says: string }[] }[]
  }[]
  /** {outcome} {column} {row} {group} */
  mark: MarkText
  /** The line, its group, then the columns. */
  tableHead: readonly string[]
}): ChartView {
  const rows = groups.flatMap((group) => group.rows)
  return {
    legend: legendOf(states),
    table: { head: tableHead, rows: groups.flatMap((group) => group.rows.map((row) => [row.name, group.short, ...row.cells.map((cell) => cell.says)])) },
    layout: (width) => {
      const phone = width < PHONE
      const tall = phone ? 20 : 21
      const air = phone ? 3 : 4
      const widest = max(rows, (row) => textWidth(row.name, TEXT)) ?? 0
      // On a phone the cells take what a score needs and the names the rest. A name that is still too long goes on in a second line.
      const least = Math.max(38, (max(rows.flatMap((row) => row.cells), (cell) => textWidth(cell.text, STRONG_TICK)) ?? 0) + 10)
      const cell = phone ? Math.max(least, Math.min(52, (width - widest - 12) / columns.length - air)) : 77
      const nameRoom = phone ? width - columns.length * (cell + air) - 8 : Math.min(widest, 260)
      const left = Math.ceil(nameRoom + (phone ? 8 : 18))
      const x = (column: number) => left + column * (cell + air)
      const right = x(columns.length - 1) + cell
      const beside = !phone && width - right > 120

      const texts: TextLine[] = []
      const heads = columns.map((column) => wrap(column.name, cell + 2, STRONG_TICK, true))
      const headTall = (max(heads, (lines) => lines.length) ?? 1) * 14
      heads.forEach((lines, column) => lines.forEach((text, line) => texts.push({ x: x(column) + cell / 2, y: headTall - (lines.length - 1 - line) * 14 - 3, text, className: STRONG_TICK, anchor: 'middle' })))
      const bar = headTall + 2
      let y = bar + (phone ? 12 : 16)

      const placed: { box: Box; row: { y: number; tall: number }; group: number; line: number; column: number }[] = []
      const brackets: { from: number; to: number }[] = []
      const rules: number[] = []
      groups.forEach((group, g) => {
        if (g > 0) { rules.push(y + (phone ? 6 : 8)); y += phone ? 14 : 18 }
        // The name of a group stands over its lines, and only there may it run on over the empty cells beside it.
        const name = wrap(group.name, width, STRONG)
        name.forEach((text, line) => texts.push({ x: 0, y: y + 12 + line * 15, text, className: STRONG }))
        y += name.length * 15 + 3
        y += 3
        const tops = group.rows.map((row, line) => {
          // Where there is no room for a bracket, what it says stands over the lines it is about.
          if (!beside && group.end && group.ended && line === group.rows.length - group.ended) {
            if (line > 0) y += 5
            const end = wrap(group.end, left - 8, STRONG_TICK, true)
            end.forEach((text, index) => texts.push({ x: 0, y: y + 11 + index * 14, text, className: STRONG_TICK }))
            y += end.length * 14 + 4
          }
          const words = wrap(row.name, nameRoom, TEXT, true)
          const own = Math.max(tall, words.length * 14 + 1)
          const top = y
          words.forEach((text, index) => texts.push({ x: 0, y: top + own / 2 + 4.2 + (index - (words.length - 1) / 2) * 14, text, className: TEXT }))
          row.cells.forEach((_, column) => placed.push({ box: { x: x(column), y: top + (own - tall) / 2, w: cell, h: tall }, row: { y: top, tall: own }, group: g, line, column }))
          y += own + (words.length > 1 ? 4 : 3)
          return { top, foot: top + own }
        })
        if (beside && group.end && group.ended) {
          const [from, to] = [tops[tops.length - group.ended].top + 1, tops[tops.length - 1].foot - 1]
          brackets.push({ from, to })
          const words = wrap(group.end, width - right - 26, STRONG, true)
          words.forEach((text, line) => texts.push({ x: right + 22, y: (from + to) / 2 + 4.5 + (line - (words.length - 1) / 2) * 15, text, className: STRONG }))
        }
      })
      const height = Math.ceil(y + 2)

      const of = ({ group, line, column }: { group: number; line: number; column: number }) => groups[group].rows[line].cells[column]
      const marks: Mark[] = placed.map((one, index) => {
        const { box, row, group, line, column } = one
        const slots = { outcome: of(one).says, column: columns[column].name, row: groups[group].rows[line].name, group: groups[group].name }
        return { ...box, row: Math.floor(index / columns.length), value: say(mark.value, slots), name: say(mark.name, slots), trace: boxPath(-3, px(row.y - 2), px(right + 6), px(row.tall + 4)) + boxPath(px(box.x - 1), px(box.y - 1), px(box.w + 2), px(box.h + 2)) }
      })
      return {
        height,
        marks,
        find: (atX, atY) => {
          const line = placed.findIndex(({ row }) => atY >= row.y - 2 && atY <= row.y + row.tall + 2)
          if (line < 0 || atX > right + 14) return -1
          return line + Math.max(0, Math.min(columns.length - 1, Math.floor((atX - left + air / 2) / (cell + air))))
        },
        draw: () => (
          <>
            {columns.map(({ role, picked }, column) => (
              <g key={column}>
                {picked && <rect x={px(x(column) - air / 2 - 1)} y={bar} width={px(cell + air + 2)} height={px(height - bar)} rx="3" fill={paint(role)} fillOpacity="0.1" />}
                <rect x={px(x(column))} y={bar} width={px(cell)} height="3" rx="1.5" fill={paint(role)} />
              </g>
            ))}
            {/* The ground of the page under each cell, so that a pale one has the same shade in every column. */}
            <path d={placed.filter((one) => columns[one.column].picked).map(({ box }) => boxPath(px(box.x), px(box.y), px(box.w), box.h)).join('')} className="fill-dash-page" />
            {rules.map((at) => <line key={at} x1={0} x2={px(right)} y1={at} y2={at} className="stroke-dash-border" />)}
            {states.map((state, index) => {
              const own = placed.filter((one) => of(one).state === index)
              return (
                <g key={index} data-count={own.length}>
                  <Boxes state={state} boxes={own.map(({ box }) => box)} numbered />
                  {own.map((one) => <text key={`${one.group} ${one.line} ${one.column}`} data-inside x={px(one.box.x + one.box.w / 2)} y={px(one.box.y + one.box.h / 2 + 4)} textAnchor="middle" {...(strengthOf(state) === 1 && state.role !== 'none' ? { fill: inkOn(state.role), className: 'text-[12px] font-semibold' } : { className: state.look === 'outline' ? TICK : STRONG })}>{of(one).text}</text>)}
                </g>
              )
            })}
            {brackets.map(({ from, to }) => <path key={from} d={`M${px(right + 8)} ${px(from)}h6V${px(to)}h-6`} fill="none" strokeWidth="1.5" className="stroke-dash-text-secondary" />)}
            <Lines lines={texts} />
          </>
        ),
      }
    },
  }
}
