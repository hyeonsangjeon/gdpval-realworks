import { max } from 'd3-array'
import { inkOn, say, type ChartView, type State } from '../view'
import { Boxes, Ring, legendOf, lookOf, strengthOf, type Box } from './looks'
import { Lines, STRONG, STRONG_TICK, TEXT, TICK, spatially, textWidth, wrap, type MarkText, type MoreSlots, type TextLine } from './parts'

/*
 * The tasks of every job, five in a line, in blocks of three by three
 * industries. A chart to look something up in, so the groups and the jobs keep
 * one fixed order: that of `common.industries`.
 *
 *   jobCells({
 *     groups: industries.map(({ name, jobs }) => ({ name, jobs: jobs.map(({ name, short, tasks }) => ({
 *       name, short, cells: tasks.map((task) => ({ task, state: stateOf(task), text: '7' })),
 *     })) })),
 *     states: [{ role: 'success', look: 'soft', name: 'Success' }, { role: 'failed', look: 'round', … }, { role: 'error', look: 'cross', … }],
 *     mark: { value: '{state} {text}', name: '{job}: {all}' }, tableHead: ['Job', 'Industry', 'Scores'],
 *   })
 *
 * On a wide screen the name of a job stands beside its cells; where one of the
 * names would take more than two lines, all of them are the `short` ones. On a
 * phone there is no room for 44 names: the blocks stay three by three, and a
 * cell says which job it belongs to when it is pointed at. `hint` stands under
 * them there and says so. The table has all of them.
 *
 * A cell is drawn as its `state` says, also as a step of the ramp (`amount`) for
 * "how often". Its `text`, such as a score, is printed in it.
 */
export function jobCells({ groups, states, rings = [], legendTitle, hint, taskName, mark, slots, tableHead }: {
  groups: readonly {
    name: string
    jobs: readonly {
      name: string
      short?: string
      /** From left to right. `state` is its place in `states`. */
      cells: readonly { task: number; state: number; text?: string }[]
      /** More columns for the table, such as the sum of a job. */
      more?: readonly (string | number)[]
    }[]
  }[]
  states: readonly State[]
  /** Tasks with a frame around their cell. */
  rings?: readonly number[]
  /** What the states are about: 'Times stuck in 19 experiments'. */
  legendTitle?: string
  /** Under the cells where the jobs have no names. */
  hint: string
  taskName?: (task: number) => string
  /** {job} {group} {state}, {text}: its text, or the name of its state where it has none, {all}: that of the five cells, {task}, and what `slots` gives */
  mark: MarkText
  slots?: MoreSlots
  /** The job, the industry, its five cells in one, then what `more` gives. */
  tableHead: readonly string[]
}): ChartView {
  const saying = (cell: { state: number; text?: string }) => cell.text ?? states[cell.state].name
  return {
    legend: legendOf(states),
    legendTitle,
    table: { head: tableHead, rows: groups.flatMap((group) => group.jobs.map((job) => [job.name, group.name, job.cells.map(saying).join(' · '), ...(job.more ?? [])])) },
    layout: (width) => {
      const named = width >= 690
      const across = 3
      const gap = named ? 26 : 14
      const block = (width - gap * (across - 1)) / across
      const inLine = max(groups.flatMap((group) => group.jobs), (job) => job.cells.length) ?? 5
      const pitch = named ? (block > 280 ? 21 : 19) : Math.min(28, (block + 2) / inLine)
      const size = pitch - 2
      const nameClass = block > 280 ? TEXT : TICK
      const lead = block > 280 ? 14.5 : 13.5
      const nameRoom = block - inLine * pitch - 8
      const shorten = named && groups.some((group) => group.jobs.some((job) => wrap(job.name, nameRoom, nameClass).length > 2))
      const nameOf = (job: { name: string; short?: string }) => (shorten && job.short) || job.name

      const texts: TextLine[] = []
      const cells: { box: Box; group: number; job: number; cell: { task: number; state: number; text?: string } }[] = []
      const strokes: { x: number; y: number }[] = []
      let y = 0
      for (let start = 0; start < groups.length; start += across) {
        const band = groups.slice(start, start + across)
        const heads = band.map((group) => wrap(group.name, block + (named ? 0 : 6), STRONG))
        const head = (max(heads, (lines) => lines.length) ?? 1) * 15
        band.forEach((_, index) => {
          // A short name stands next to its cells, also where its neighbour needs two lines.
          heads[index].forEach((text, line) => texts.push({ x: index * (block + gap), y: y + head - (heads[index].length - 1 - line) * 15 - 3, text, className: STRONG }))
          if (named) strokes.push({ x: index * (block + gap), y: y + head + 3.5 })
        })
        y += head + (named ? 9 : 4)
        const lines = max(band, (group) => group.jobs.length) ?? 0
        for (let job = 0; job < lines; job += 1) {
          const names = band.map((group) => (named && group.jobs[job] ? wrap(nameOf(group.jobs[job]), nameRoom, nameClass) : []))
          const tall = Math.max(pitch + (named ? 2 : 0), (max(names, (own) => own.length) ?? 0) * lead + 4)
          band.forEach((group, index) => {
            const left = index * (block + gap)
            names[index].forEach((text, line) => texts.push({ x: left, y: y + (tall - 3) / 2 + 4 + (line - (names[index].length - 1) / 2) * lead, text, className: nameClass }))
            group.jobs[job]?.cells.forEach((cell, place) => {
              const from = named ? left + block - inLine * pitch + 2 : left
              cells.push({ group: start + index, job, cell, box: { x: from + place * pitch, y: named ? y + (tall - 3 - size) / 2 : y, w: size, h: size } })
            })
          })
          y += tall
        }
        y += named ? 12 : 14
      }
      const below = named ? [] : wrap(hint, width, TICK)
      below.forEach((text, line) => texts.push({ x: 0, y: y + 8 + line * 14, text, className: TICK }))

      /** The text in a cell, in what can be read on its colour. */
      const print = (state: State) => ('amount' in state ? { className: `text-[11px] font-semibold chart-amount-${state.amount}` }
        : strengthOf(state) === 1 && state.role !== 'none' ? { fill: inkOn(state.role), className: 'text-[11px] font-semibold' } : { className: STRONG_TICK })
      return {
        height: Math.ceil(named ? y - 9 : y + below.length * 14),
        marks: spatially(cells.map(({ box, group, job, cell }) => {
          const { name, cells: all } = groups[group].jobs[job]
          const own = { job: name, group: groups[group].name, state: states[cell.state].name, text: saying(cell), all: all.map(saying).join(' · '), task: taskName?.(cell.task) ?? '', ...slots?.(cell.task, group) }
          // The five cells of a job belong together: on a phone nothing else shows which they are.
          return { ...box, same: `${group} ${job}`, value: say(mark.value, own), name: say(mark.name, own) }
        })),
        draw: () => (
          <>
            {strokes.map(({ x, y: at }) => <line key={`${x} ${at}`} x1={x} x2={x + block} y1={at} y2={at} className="stroke-dash-border" />)}
            {states.map((state, index) => {
              const own = cells.filter(({ cell }) => cell.state === index)
              return (
                <g key={index} data-state={index} data-count={own.length}>
                  <Boxes state={state} boxes={own.map(({ box }) => box)} numbered />
                  {!['cross', 'crossed'].includes(lookOf(state)) && own.map(({ box, cell }) => cell.text && size >= textWidth(cell.text, TICK) && <text key={cell.task} data-inside x={box.x + box.w / 2} y={box.y + box.h / 2 + 4} textAnchor="middle" {...print(state)}>{cell.text}</text>)}
                </g>
              )
            })}
            {cells.filter(({ cell }) => rings.includes(cell.task)).map(({ box, cell }) => <Ring key={cell.task} box={box} />)}
            <Lines lines={texts} />
          </>
        ),
      }
    },
  }
}
