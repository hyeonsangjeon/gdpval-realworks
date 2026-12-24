import { max, sum } from 'd3-array'
import { PHONE, say, type ChartView, type Mark, type State } from '../view'
import { Boxes, legendOf, type Box } from './looks'
import { Lines, STRONG, TICK, px, textWidth, wrap, type MarkText, type TextLine } from './parts'

/*
 * Files as columns, page upon page: one column is one file, as high as it has
 * pages, and the pages that were shown are filled from the bottom.
 *
 *   pageColumns({
 *     groups: [{ name: 'PDF', notes: ['82 files', '526 pages'], tallest: '31', files: [[34, 1], [12, 2], …] }, …],     // the task and its pages, from short to long
 *     shown: 1, seen: { role: 'a', name: 'Shown' }, rest: { role: 'context', look: 'soft', name: 'Not shown' },
 *     axis: { ticks: [20, 40, 60, 80], name: 'Pages' }, phoneRows: [[0], [1], [2, 3]],
 *     taskName, mark: { value: '{shown} of {pages} pages', name: '{group} · {task}' }, tableHead: […], row: (group, shown) => […],
 *   })
 *
 * - All groups stand on one floor on a wide screen. On a phone `phoneRows` says
 *   which stand beside each other. A page has the same size everywhere.
 * - The height never depends on `shown`, so a control can move it.
 * - Between two pages runs a thin line in the colour of the page behind, so that
 *   the columns can be read as stacks. Where a page is too low for it there is none.
 * - Table: what `row` gives for each group. Its one number counts the pages.
 */

type PageFile = readonly number[]

/** The least air between two groups, and how much of a column is the gap to the next. */
const BETWEEN = 20
const GAP = 0.2

export function pageColumns({ groups, shown, seen, rest, axis, phoneRows, taskName, mark, tableHead, row }: {
  groups: readonly { name: string; notes: readonly string[]; tallest: string; files: readonly PageFile[] }[]
  /** How many pages of each file are filled. */
  shown: number
  seen: State
  rest: State
  axis: { ticks: readonly number[]; name: string }
  phoneRows: readonly (readonly number[])[]
  taskName: (task: number) => string
  /** {shown} {pages} {group} {task} */
  mark: MarkText
  tableHead: readonly string[]
  row: (group: number, shown: number) => readonly (string | number)[]
}): ChartView {
  const pagesOf = (g: number) => max(groups[g].files, (file) => file[1]) ?? 0
  return {
    legend: legendOf([seen, rest]),
    total: sum(groups, (group) => sum(group.files, (file) => file[1])),
    table: { head: tableHead, rows: groups.map((_, g) => row(g, shown)) },
    layout: (width) => {
      const phone = width < PHONE
      const rows = phone ? phoneRows : [groups.map((_, g) => g)]
      const left = Math.ceil(max(axis.ticks, (at) => textWidth(String(at), TICK)) ?? 0) + 8
      const nameRoom = (g: number) => Math.max(textWidth(groups[g].name, STRONG), ...groups[g].notes.map((note) => textWidth(note, TICK)))
      /** What a row needs when a column is `step` wide: a group is never narrower than its name. */
      const needs = (row: readonly number[], step: number) => sum(row, (g) => Math.max(groups[g].files.length * step, nameRoom(g))) + (row.length - 1) * BETWEEN
      let step = 12
      while (step > 1 && rows.some((row) => needs(row, step) > width - left)) step -= 0.02
      const high = phone ? 2.5 : 3.2

      const texts: TextLine[] = wrap(axis.name, width, TICK).map((text, line) => ({ x: 0, y: 11 + line * 14, text, className: TICK }))
      let y = texts.length * 14 + 10
      const placed = rows.flatMap((row, r) => {
        const floor = y + (max(row, pagesOf) ?? 0) * high
        // On a wide screen the air that is left goes between the groups.
        const air = row.length > 1 && !phone ? BETWEEN + (width - left - needs(row, step)) / (row.length - 1) : BETWEEN
        let x = left
        const own = row.map((g) => {
          const from = x
          const wide = groups[g].files.length * step
          x += Math.max(wide, nameRoom(g)) + air
          texts.push({ x: from, y: floor + 17, text: groups[g].name, className: STRONG })
          // One line under the name, or two where the group is too narrow for it.
          const joined = groups[g].notes.join(' · ')
          const notes = phone || textWidth(joined, TICK) <= Math.max(wide, nameRoom(g)) ? [joined] : groups[g].notes
          notes.forEach((text, line) => texts.push({ x: from, y: floor + 32 + line * 14, text, className: TICK }))
          texts.push({ x: from + wide, y: floor - pagesOf(g) * high - 5, text: groups[g].tallest, className: TICK, anchor: 'end' })
          return { g, r, from, wide, floor, notes: notes.length }
        })
        const end = floor + 32 + (Math.max(...own.map((one) => one.notes)) - 1) * 14 + 6
        y = end + 24
        return own.map((one) => ({ ...one, end }))
      })
      const box = (from: number, floor: number, index: number, low: number, to: number): Box => ({ x: from + index * step, y: floor - to * high, w: step * (1 - GAP), h: (to - low) * high })
      return {
        height: Math.ceil(max(placed, (one) => one.end) ?? 0),
        marks: placed.flatMap(({ g, r, from, floor }) => groups[g].files.map(([task, pages], index): Mark => {
          const slots = { shown: Math.min(shown, pages), pages, group: groups[g].name, task: taskName(task) }
          return { ...box(from, floor, index, 0, pages), row: r, value: say(mark.value, slots), name: say(mark.name, slots) }
        })),
        draw: () => (
          <>
            <g data-back>
              {rows.map((row, r) => {
                const { floor } = placed.find((one) => one.r === r) ?? placed[0]
                const most = max(row, pagesOf) ?? 0
                return axis.ticks.filter((at) => at < most).map((at) => (
                  <g key={`${r} ${at}`}>
                    <line x1={left} x2={width} y1={px(floor - at * high)} y2={px(floor - at * high)} className="stroke-dash-border" />
                    <text x={left - 6} y={px(floor - at * high + 4)} textAnchor="end" className={TICK}>{at}</text>
                  </g>
                ))
              })}
            </g>
            {placed.map(({ g, from, wide, floor }) => {
              const { files } = groups[g]
              const most = pagesOf(g)
              return (
                <g key={g} data-count={sum(files, (file) => file[1])}>
                  <Boxes state={rest} boxes={files.flatMap(([, pages], index) => (pages > shown ? [box(from, floor, index, shown, pages)] : []))} />
                  <Boxes state={seen} boxes={shown > 0 ? files.map(([, pages], index) => box(from, floor, index, 0, Math.min(shown, pages))) : []} />
                  <path
                    d={Array.from({ length: most - 1 }, (_, page) => { const first = files.findIndex((file) => file[1] > page + 1); return `M${px(from + first * step)} ${px(floor - (page + 1) * high)}H${px(from + wide)}` }).join('')}
                    fill="none" strokeWidth="0.6" className="stroke-dash-page"
                  />
                  <path d={`M${px(from)} ${px(floor + 0.5)}h${px(wide)}`} fill="none" className="stroke-dash-text-secondary" />
                </g>
              )
            })}
            <Lines lines={texts} />
          </>
        ),
      }
    },
  }
}
