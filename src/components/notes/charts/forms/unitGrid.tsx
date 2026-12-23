import { max, sum } from 'd3-array'
import { PHONE, say, type ChartView, type State } from '../view'
import { Boxes, Ring, legendOf, type Box } from './looks'
import { LARGE, Lines, STRONG, TEXT, TICK, headOf, narrowest, spatially, spread, textWidth, wrap, type MarkText, type MoreSlots, type TextLine } from './parts'

/*
 * One square for each task. `arrange` says how the grids stand:
 *
 * 'blocks'  (default) one block under the other, as wide as the chart. Two of them stand side by side on a wide screen.
 * 'rows'    (default with `columns`) a grid is one line, such as an industry. Its name stands beside it, on a phone above it.
 * 'beside'  small grids side by side at every width, `columns` squares wide, with a `note` above and a `foot` below.
 * 'widths'  blocks of the same height (`lines`) and of different width, filled from the bottom up. The width is the number of tasks.
 *
 *   unitGrid({
 *     grids: industries.map(({ name, tasks }) => ({ name, tasks: sorted(tasks), cells: sorted(tasks).map(stateOf), end: '5' })),
 *     states: [{ role: 'failed', name: 'Failed both times' }, { role: 'failed', look: 'half', name: 'Failed only in May' }, …],
 *     columns: 25, taskName, mark: { value: '{state}', name: '{task}' }, tableHead: ['Industry', 'Failed both times', …],
 *   })
 *
 * The squares stand in the order they are given in, so sort them first. Give
 * two grids of the same tasks the same order: then the same place is the same task.
 * Gray squares that are not the point are quieter with `look: 'soft'`.
 */

export function unitGrid({ grids, states, taskName, mark, tableHead, columns, arrange = columns ? 'rows' : 'blocks', fill = 'lines', counts, lines: high = 10, line, rings = [], slots, legendTitle }: {
  grids: readonly {
    name: string
    /** The state of each square. */
    cells: readonly number[]
    tasks: readonly number[]
    /** At the right end of the grid's name, or of its row: how many it is about. */
    end?: string
    /** 'Recorded successes 25': above the squares with 'beside', under the name with 'widths'. */
    note?: string
    /** Under the squares, larger. With 'beside'. */
    foot?: string
    /** The states whose squares step back in this grid. */
    faded?: readonly number[]
  }[]
  states: readonly State[]
  taskName: (task: number) => string
  /** {grid} {state} {task}, and what `slots` gives */
  mark: MarkText
  /** What a grid is, then the states. */
  tableHead: readonly string[]
  /** Squares in a line. */
  columns?: number
  arrange?: 'blocks' | 'rows' | 'beside' | 'widths'
  /** 'columns' fills each column from the top down, so that a state is an upright piece. With 'blocks'. */
  fill?: 'lines' | 'columns'
  /** How many are in each state: in a 'line' beside the name (default with 'blocks'), 'over' the first square of the state, or 'none'. */
  counts?: 'line' | 'over' | 'none'
  /** Squares on top of each other with 'widths'. */
  lines?: number
  /** A dashed line before grid `at`, with the names of the two sides over it. With 'widths'. */
  line?: { at: number; names: readonly [string, string] }
  /** Tasks with a frame around their square. */
  rings?: readonly number[]
  slots?: MoreSlots
  legendTitle?: string
}): ChartView {
  const tally = grids.map((grid) => states.map((_, state) => grid.cells.filter((cell) => cell === state).length))
  const shown = counts ?? (arrange === 'blocks' ? 'line' : 'none')
  const ends = grids.map((grid, g) => grid.end ?? (shown === 'line' ? states.map((state, index) => `${state.name} ${tally[g][index]}`).join(' · ') : ''))
  return {
    legend: legendOf(states),
    legendTitle,
    total: sum(grids, (grid) => grid.cells.length),
    table: { head: tableHead, rows: grids.map((grid, index) => [grid.name, ...tally[index]]) },
    layout: (width) => {
      const phone = width < PHONE
      const texts: TextLine[] = []
      /** Of every grid: its corner, the pitch of its squares, and the column and line of each. */
      const places: { x: number; y: number; pitch: number; at: (cell: number) => readonly [number, number] }[] = []
      const byLines = (across: number) => (cell: number) => [cell % across, Math.floor(cell / across)] as const
      let dash: { x: number; y1: number; y2: number } | undefined
      let bottom = 0

      if (arrange === 'blocks') {
        const pair = grids.length === 2 && !phone
        const room = pair ? (width - 32) / 2 : width
        const across = columns ?? (room >= PHONE ? 44 : 22)
        const pitch = Math.min(room / across, 24)
        const heads = grids.map((grid, g) => headOf(grid.name, ends[g], room))
        const numbers = shown === 'over' ? 16 : 0
        let y = bottom
        grids.forEach((grid, g) => {
          const [x, top] = pair ? [g * (room + 32), 0] : [0, y]
          const head = top + (pair ? max(heads, (one) => one.height) ?? 0 : heads[g].height)
          const down = Math.ceil(grid.cells.length / across)
          const at = fill === 'columns' ? (cell: number) => [Math.floor(cell / down), cell % down] as const : byLines(across)
          texts.push(...heads[g].lines.map((one) => ({ ...one, x: one.x + x, y: one.y + top })))
          places.push({ x, y: head + numbers, pitch, at })
          if (numbers) {
            // Where two numbers would touch, they move apart.
            const own = states.flatMap((_, state) => {
              if (!tally[g][state]) return []
              const [text, wide] = [String(tally[g][state]), textWidth(String(tally[g][state]), STRONG)]
              return [{ text, wide, at: x + at(grid.cells.indexOf(state))[0] * pitch + wide / 2, size: wide + 5, className: grid.faded?.includes(state) ? TEXT : STRONG }]
            })
            spread(own, x - 2.5, x + across * pitch + 2.5).forEach((middle, index) => texts.push({ text: own[index].text, className: own[index].className, x: middle - own[index].wide / 2, y: head + 11 }))
          }
          const end = head + numbers + down * pitch
          bottom = Math.max(bottom, end)
          y = end + (grids.length > 2 ? 14 : 22)
        })
      } else if (arrange === 'rows') {
        const across = columns ?? max(grids, (grid) => grid.cells.length) ?? 1
        const endRoom = max(ends, (end) => (end ? textWidth(end, STRONG) + 12 : 0)) ?? 0
        const nameRoom = (max(grids, (grid) => textWidth(grid.name)) ?? 0) + 14
        const beside = !phone && shown === 'none' && nameRoom < width * 0.36
        const room = beside ? width - nameRoom - endRoom : width
        const pitch = Math.min(room / across, 24)
        let y = bottom
        grids.forEach((grid, g) => {
          const down = Math.ceil(grid.cells.length / across)
          const head = beside ? { height: 0, lines: [] } : headOf(grid.name, ends[g], room, shown === 'none' ? STRONG : TEXT, 18)
          if (beside) {
            texts.push({ x: 0, y: y + pitch / 2 + 3, text: grid.name, className: TEXT })
            if (ends[g]) texts.push({ x: nameRoom + across * pitch + endRoom - 2, y: y + pitch / 2 + 3, text: ends[g], className: STRONG, anchor: 'end' })
          }
          texts.push(...head.lines.map((one) => ({ ...one, y: one.y + y })))
          places.push({ x: beside ? nameRoom : 0, y: y + head.height, pitch, at: byLines(across) })
          bottom = y + head.height + down * pitch
          y = bottom + (beside ? 4 : 7)
        })
      } else if (arrange === 'beside') {
        const gap = phone ? 16 : 40
        const room = (width - gap * (grids.length - 1)) / grids.length
        const across = columns ?? 5
        const pitch = Math.min(room / across, 26)
        const most = (all: readonly (readonly string[])[]) => max(all, (one) => one.length) ?? 0
        const names = grids.map((grid) => wrap(grid.name, room, STRONG))
        const notes = grids.map((grid) => (grid.note ? wrap(grid.note, room) : []))
        const feet = grids.map((grid) => (grid.foot ? wrap(grid.foot, room, LARGE) : []))
        const down = max(grids, (grid) => Math.ceil(grid.cells.length / across)) ?? 0
        const top = bottom + (most(names) + most(notes)) * 16 + 6
        grids.forEach((_, g) => {
          const x = g * (room + gap)
          names[g].forEach((text, index) => texts.push({ x, y: bottom + 12 + index * 16, text, className: STRONG }))
          notes[g].forEach((text, index) => texts.push({ x, y: bottom + 12 + (most(names) + index) * 16, text, className: TEXT }))
          feet[g].forEach((text, index) => texts.push({ x, y: top + down * pitch + 18 + index * 18, text, className: LARGE }))
          places.push({ x, y: top, pitch, at: byLines(across) })
        })
        bottom = top + down * pitch + (most(feet) ? most(feet) * 18 + 6 : 0)
      } else {
        const across = grids.map((grid) => Math.ceil(grid.cells.length / high))
        const gaps = grids.map((_, g) => (g === 0 ? 0 : (phone ? 10 : 20) + (g === line?.at ? 10 : 0)))
        // A block needs room for its words: in one line, or in two where that would make the squares much smaller.
        const wordsIn = (least: typeof textWidth) => grids.map((grid, g) => Math.max(least(grid.name, STRONG), grid.note ? least(grid.note, TICK) : 0, line?.at === 1 && g === 0 ? least(line.names[0], STRONG) : 0) + 3)
        const roomsAt = (pitch: number, words: readonly number[]) => across.map((count, g) => Math.max(count * pitch, words[g]))
        const largest = (words: readonly number[]) => {
          let pitch = 24
          while (pitch > 5 && sum(roomsAt(pitch, words)) + sum(gaps) > width) pitch -= 0.1
          return pitch
        }
        const [one, two] = [wordsIn(textWidth), wordsIn(narrowest)]
        const words = largest(one) >= 0.85 * largest(two) ? one : two
        const pitch = largest(words)
        const lefts = grids.map((_, g) => sum(roomsAt(pitch, words).slice(0, g)) + sum(gaps.slice(0, g + 1)))
        const sides = line ? [
          { x: 0, text: wrap(line.names[0], lefts[line.at] - gaps[line.at], STRONG) },
          { x: lefts[line.at], text: wrap(line.names[1], width - lefts[line.at], STRONG) },
        ] : []
        const top = bottom + (line ? (max(sides, (side) => side.text.length) ?? 0) * 16 + 8 : 0)
        const floor = top + high * pitch
        for (const side of sides) side.text.forEach((text, index) => texts.push({ x: side.x, y: bottom + 12 + index * 16, text, className: STRONG }))
        if (line) dash = { x: lefts[line.at] - gaps[line.at] / 2, y1: bottom, y2: floor }
        const rooms = lefts.map((left, g) => (g === grids.length - 1 ? width : lefts[g + 1] - 6) - left)
        const names = grids.map((grid, g) => wrap(grid.name, rooms[g], STRONG))
        const notes = grids.map((grid, g) => (grid.note ? wrap(grid.note, rooms[g], TICK) : []))
        grids.forEach((_, g) => {
          names[g].forEach((text, index) => texts.push({ x: lefts[g], y: floor + 16 + index * 16, text, className: STRONG }))
          notes[g].forEach((text, index) => texts.push({ x: lefts[g], y: floor + 16 + names[g].length * 16 + index * 14, text, className: TICK }))
          places.push({ x: lefts[g], y: top, pitch, at: (cell) => [cell % across[g], high - 1 - Math.floor(cell / across[g])] })
        })
        bottom = floor + (max(grids, (_, g) => names[g].length * 16 + notes[g].length * 14) ?? 0) + 8
      }

      const boxOf = (g: number, cell: number): Box => {
        const { x, y, pitch, at } = places[g]
        const [across, down] = at(cell)
        const size = pitch - Math.min(3, Math.max(1.5, pitch * 0.18))
        return { x: x + across * pitch, y: y + down * pitch, w: size, h: size }
      }
      return {
        height: Math.ceil(bottom),
        marks: spatially(grids.flatMap((grid, g) => grid.cells.map((state, cell) => {
          const own = { grid: grid.name, state: states[state].name, task: taskName(grid.tasks[cell]), ...slots?.(grid.tasks[cell], g) }
          return { ...boxOf(g, cell), same: grid.tasks[cell], value: say(mark.value, own), name: say(mark.name, own) }
        }))),
        draw: () => (
          <>
            {dash && <line x1={dash.x} x2={dash.x} y1={dash.y1} y2={dash.y2} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />}
            <Lines lines={texts} />
            {grids.map((grid, g) => (
              <g key={g}>
                {states.map((state, index) => (
                  <g key={index} data-state={index} data-count={tally[g][index]} opacity={grid.faded?.includes(index) ? 0.22 : undefined}>
                    <Boxes state={state} boxes={grid.cells.flatMap((cell, position) => (cell === index ? [boxOf(g, position)] : []))} />
                  </g>
                ))}
                {grid.tasks.map((task, position) => (rings.includes(task) ? <Ring key={position} box={boxOf(g, position)} /> : null))}
              </g>
            ))}
          </>
        ),
      }
    },
  }
}
