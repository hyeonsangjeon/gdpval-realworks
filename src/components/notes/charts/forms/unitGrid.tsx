import { sum } from 'd3-array'
import { PHONE, paint, say, textWidth, type ChartView, type Mark } from '../view'
import { Hatch, STRONG, TEXT, type MarkText, type Part } from './parts'

/** One square for each task. */
export function unitGrid({ grids, states, taskName, mark, tableHead, columns: wanted }: {
  grids: { name: string; cells: readonly number[]; tasks: readonly number[] }[]
  states: readonly Part[]
  taskName: (task: number) => string
  /** {grid} {state} {task} */
  mark: MarkText
  tableHead: readonly string[]
  /** Squares in a row, when each grid is a row of its own, such as one industry. */
  columns?: number
}): ChartView {
  const counts = grids.map((grid) => states.map((_, state) => grid.cells.filter((cell) => cell === state).length))
  return {
    legend: states,
    total: sum(grids, (grid) => grid.cells.length),
    table: { head: tableHead, rows: grids.map((grid, index) => [grid.name, ...counts[index]]) },
    layout: (width) => {
      const beside = width >= PHONE && grids.length === 2 && !wanted
      const gridWidth = beside ? (width - 32) / 2 : width
      const columns = wanted ?? (gridWidth >= PHONE ? 44 : 22)
      const pitch = Math.min(gridWidth / columns, wanted ? 22 : gridWidth)
      const size = pitch - Math.min(3, pitch * 0.2)
      const line = (g: number) => states.map((state, index) => `${state.name} ${counts[g][index]}`).join(' · ')
      const oneLine = grids.every((grid, g) => textWidth(grid.name, 12) * 1.06 + textWidth(line(g), 12) + 14 <= gridWidth)
      const head = oneLine ? (wanted ? 20 : 26) : 42
      const heightOf = (grid: { cells: readonly number[] }) => head + Math.ceil(grid.cells.length / columns) * pitch
      const tops = grids.map((_, index) => (beside ? 0 : sum(grids.slice(0, index), (grid) => heightOf(grid) + (wanted ? 8 : 22))))
      const lefts = grids.map((_, index) => (beside ? index * (gridWidth + 32) : 0))
      const box = (grid: number, cell: number) => ({ x: lefts[grid] + (cell % columns) * pitch, y: tops[grid] + head + Math.floor(cell / columns) * pitch })
      const marks: Mark[] = grids.flatMap((grid, g) => grid.cells.map((state, cell) => {
        const slots = { grid: grid.name, state: states[state].name, task: taskName(grid.tasks[cell]) }
        return { ...box(g, cell), w: size, h: size, row: g * 100 + Math.floor(cell / columns), value: say(mark.value, slots), name: say(mark.name, slots) }
      }))
      return {
        height: Math.ceil(Math.max(...grids.map((grid, index) => tops[index] + heightOf(grid)))),
        marks,
        draw: () => (
          <>
            {grids.map((grid, g) => (
              <g key={grid.name}>
                <text x={lefts[g]} y={13} dy={tops[g]} className={STRONG}>{grid.name}</text>
                <text x={oneLine ? lefts[g] + gridWidth : lefts[g]} y={oneLine ? 13 : 30} dy={tops[g]} textAnchor={oneLine ? 'end' : 'start'} className={TEXT}>{line(g)}</text>
                {states.map((state, index) => {
                  // One path for all the squares of a state: 220 squares are three nodes.
                  const inset = state.role === 'none' ? 0.75 : 0
                  const d = grid.cells.flatMap((cell, position) => {
                    if (cell !== index) return []
                    const { x, y } = box(g, position)
                    return [`M${(x + inset).toFixed(1)} ${(y + inset).toFixed(1)}h${(size - 2 * inset).toFixed(1)}v${(size - 2 * inset).toFixed(1)}h${(2 * inset - size).toFixed(1)}z`]
                  }).join('')
                  return (
                    <g key={state.role} data-state={state.role} data-count={counts[g][index]}>
                      <path d={d} strokeLinejoin="round" {...(state.role === 'none' ? { fill: 'none', stroke: paint('none'), strokeWidth: 1.5 } : { fill: paint(state.role) })} />
                      <Hatch d={d} role={state.role} />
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
