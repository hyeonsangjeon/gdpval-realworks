import { max, sum } from 'd3-array'
import { PHONE, say, type ChartView, type State } from '../view'
import { Boxes, legendOf, type Box } from './looks'
import { Lines, STRONG, TEXT, px, spatially, textWidth, type MarkText, type MoreSlots, type TextLine } from './parts'

/*
 * The same tasks twice, a square for each, sorted into groups, and over them a
 * bracket around the groups that count. Another rule moves the end of the
 * bracket and nothing else, so a reader sees what a rule takes in.
 *
 *   countedSquares({
 *     blocks: [{ name: 'March', states: [2, 0, …], upTo: 2, counted: '211 successes' }, { name: 'May', …, upTo: 1, … }],
 *     groups: [{ role: 'success', name: 'Passed on the first try' }, …, { role: 'error', name: 'Error' }],
 *     taskName, mark: { value: '{block}: {group}', name: '{task}' }, tableHead: ['Month', 'Passed on the first try', …],
 *   })
 *
 * - `states` has the group of every task, by its place in the task list. The
 *   groups stand apart and in the order given, each with its number under it.
 * - `upTo` is the last group that counts. Those after it step back.
 * - Only the integrity note counts one thing in several ways, so this form
 *   belongs to it. Table: a block, then how many are in each group.
 */
const LINES = 10
const FADED = 0.28

export function countedSquares({ blocks, groups, taskName, mark, slots, tableHead }: {
  blocks: readonly { name: string; states: readonly number[]; upTo: number; counted: string }[]
  groups: readonly State[]
  taskName: (task: number) => string
  /** {block} {group} {task}, and what `slots` gives */
  mark: MarkText
  slots?: MoreSlots
  tableHead: readonly string[]
}): ChartView {
  const sorted = blocks.map(({ states }) => groups.map((_, group) => states.flatMap((state, task) => (state === group ? [task] : []))))
  const across = sorted.map((own) => own.map((tasks) => Math.ceil(tasks.length / LINES)))
  return {
    legend: legendOf(groups),
    total: sum(blocks, (block) => block.states.length),
    table: { head: tableHead, rows: blocks.map((block, b) => [block.name, ...sorted[b].map((tasks) => tasks.length)]) },
    layout: (width) => {
      const pair = blocks.length === 2 && width >= PHONE
      const between = 32
      const room = pair ? (width - between) / 2 : width
      const gap = width < PHONE ? 7 : 9
      const pitch = Math.min(22, (room - gap * (groups.length - 1)) / (max(across, (own) => sum(own)) ?? 1))
      const size = pitch - Math.min(3, Math.max(1.5, pitch * 0.18))
      const head = 30
      const tall = head + LINES * pitch + 19
      const placed = blocks.map((block, b) => {
        const [left, top] = pair ? [b * (room + between), 0] : [0, b * (tall + 14)]
        const lefts = groups.map((_, g) => left + sum(across[b].slice(0, g)) * pitch + g * gap)
        const rights = groups.map((_, g) => lefts[g] + across[b][g] * pitch - (pitch - size))
        // Down each column, then on to the next one, so that a group is a piece of its own.
        const boxes = sorted[b].map((tasks, g) => tasks.map((_, place): Box => ({ x: lefts[g] + Math.floor(place / LINES) * pitch, y: top + head + (place % LINES) * pitch, w: size, h: size })))
        return { block, left, top, lefts, rights, boxes }
      })
      const texts = placed.flatMap(({ block, left, top, lefts, rights }, b): TextLine[] => [
        { x: left, y: top + 12, text: block.name, className: STRONG },
        { x: rights[block.upTo], y: top + 12, text: block.counted, className: STRONG, anchor: 'end' },
        ...groups.flatMap((_, g): TextLine[] => {
          const text = String(sorted[b][g].length)
          // The number of a very small group may be wider than the group, but not leave the drawing.
          const middle = Math.min((lefts[g] + rights[g]) / 2, left + room - textWidth(text, STRONG) / 2)
          return [{ x: middle, y: top + head + LINES * pitch + 13, text, className: g <= block.upTo ? STRONG : TEXT, anchor: 'middle' }]
        }),
      ])
      return {
        height: Math.ceil(pair ? tall : blocks.length * tall + (blocks.length - 1) * 14),
        marks: spatially(placed.flatMap(({ block, boxes }, b) => boxes.flatMap((own, g) => own.map((box, place) => {
          const task = sorted[b][g][place]
          const known = { block: block.name, group: groups[g].name, task: taskName(task), ...slots?.(task, b) }
          return { ...box, same: task, value: say(mark.value, known), name: say(mark.name, known) }
        })))),
        draw: () => (
          <>
            {placed.map(({ block, left, top, rights, boxes }, b) => (
              <g key={b}>
                <path d={`M${px(left + 0.75)} ${top + head - 5}v-6H${px(rights[block.upTo] - 0.75)}v6`} fill="none" strokeWidth="1.5" className="stroke-dash-heading" />
                {boxes.map((own, g) => (
                  <g key={g} data-count={own.length} opacity={g <= block.upTo ? undefined : FADED}><Boxes state={groups[g]} boxes={own} /></g>
                ))}
              </g>
            ))}
            <Lines lines={texts} />
          </>
        ),
      }
    },
  }
}
