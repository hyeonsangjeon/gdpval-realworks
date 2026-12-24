import { max, sum } from 'd3-array'
import { PHONE, inkOn, paint, paintAmount, say, type ChartView, type Mark, type State } from '../view'
import { isHollow, legendOf, lookOf, opacityOf, strengthOf } from './looks'
import { Hatch, STRONG, STRONG_TICK, TEXT, TICK, Words, boxPath, held, px, textWidth, wrap, type MarkText } from './parts'

/*
 * What became of each task in each run: a map whose cells are states, not
 * amounts (for amounts there is heatMap). Rows and columns may be either way
 * round, and a drawing of 23 by 220 cells is a few paths.
 *
 *   stateMap({
 *     states: [{ role: 'context', name: 'Succeeded', quiet: true }, { role: 'a', name: 'No LibreOffice' }, …],
 *     columns: tasks.map(taskName),
 *     blocks: [{ name: '17 tasks that failed more than once', columns: 17 }, …],
 *     rows: [{ name: 'Short', cells: [1, 0, null, …] }, …],      // the place of the state in `states`, null = nothing there
 *     mark: { value: '{state}', name: '{row}, {column}' }, tableHead: ['Run', 'No LibreOffice', …],
 *   })
 *
 * - A `quiet` state is the pale ground the others stand out from: it can be
 *   pointed at, but it is not in the legend, the table or the total. Of the
 *   looks in view.ts a cell can be 'solid', 'soft' (a large area of success),
 *   'half', 'outline' and 'crossed', whose cross is drawn where the cells are
 *   large enough: an error without a score. A state may be an `amount` instead
 *   of a role: a step of "how much", with or without a cross.
 * - `print` writes the `values` into the cells, where they fit.
 * - `blocks` part the columns, `groups` part the rows; both count how many they
 *   take, one after the other. A block of one sign ('①') is named in the middle
 *   over a line. If one name does not fit over its block, every block takes its
 *   `short` one, and what is still too long goes on in the next line. Single words
 *   that are too wide stand on two lines in turn, and the last one ends at the edge.
 * - `stack` puts the blocks under each other on a phone, each with all rows.
 * - A group may have a `note`, a word at its right `end` ('11 of 60') and a
 *   dashed `rule` over it. Rows are named at the left; `note` stands behind the
 *   name on a wide screen only, and `counts` adds how many cells of the row are
 *   not quiet. With `rowNames: false` only the groups are named, beside their
 *   rows or, on a phone, over them.
 * - A row that is `outlined` has no ground, because it has no scores to show.
 * - `ticks` name single columns over the map. On two lines if they are close,
 *   and where even that is too close only the `strong` ones.
 * - Table: the states of each row, counted. For another one, such as the cells
 *   themselves, give the chart's own: `{ ...stateMap({…}), table: {…} }`, and if
 *   its numbers do not add up to the cells, `total: undefined`.
 */

/** A cross as an area, so that it can have a fill: both arms are 1.5 wide. */
const crossAt = (x: number, y: number, arm: number) => [1, -1].map((turn) => `M${px(x - arm + 0.53)} ${px(y - turn * (arm + 0.53))}l${px(2 * arm)} ${px(turn * 2 * arm)}l-1.06 ${px(turn * 1.06)}l${px(-2 * arm)} ${px(-turn * 2 * arm)}z`).join('')

type MapState = State & { readonly quiet?: boolean }
interface MapRow {
  name: string
  note?: string
  strong?: boolean
  outlined?: boolean
  cells: readonly (number | null)[]
  /** What `{value}` says of a cell, such as its score. */
  values?: readonly (string | number | null)[]
}

export function stateMap({ states, rows, columns, blocks = [{ name: '', columns: columns.length }], groups = [{ rows: rows.length }], ticks = [], rowNames = true, counts = false, stack = false, print = false, rowHeight, follow = 'column', mark, tableHead }: {
  states: readonly MapState[]
  rows: readonly MapRow[]
  /** What a mark calls each column. */
  columns: readonly string[]
  blocks?: readonly { name: string; short?: string; note?: string; columns: number }[]
  groups?: readonly { name?: string; note?: string; end?: string; rows: number; rule?: boolean }[]
  ticks?: readonly { at: number; name: string; strong?: boolean }[]
  rowNames?: boolean
  counts?: boolean
  stack?: boolean
  print?: boolean
  /** The height of a cell, where 22 (up to 12 rows), 16 or, for rows without names, 12 (9 on a phone) does not suit. */
  rowHeight?: number
  /** What lights up with the cell in hand: its whole column (a task in all runs) or its row. */
  follow?: 'column' | 'row'
  /** {state} {row} {column} {value} {block} {group} */
  mark: MarkText
  /** The name of the rows, then each state that is not quiet. */
  tableHead: readonly string[]
}): ChartView {
  if (sum(blocks, (block) => block.columns) !== columns.length || sum(groups, (group) => group.rows) !== rows.length || rows.some((row) => row.cells.length !== columns.length)) throw new Error('the blocks, the groups or the cells do not cover the map')
  const loud = states.flatMap((state, index) => (state.quiet ? [] : [index]))
  const isLoud = (cell: number | null): cell is number => cell !== null && !states[cell].quiet
  const starts = blocks.map((_, b) => sum(blocks.slice(0, b), (block) => block.columns))
  const blockOf = columns.map((_, column) => blocks.findIndex((block, b) => column < starts[b] + block.columns))
  const firstRows = groups.map((_, g) => sum(groups.slice(0, g), (group) => group.rows))
  return {
    legend: legendOf(loud.map((index) => { const { quiet: _, ...state } = states[index]; return state })),
    total: sum(rows, (row) => row.cells.filter(isLoud).length),
    table: { head: tableHead, rows: rows.map((row) => [row.name, ...loud.map((index) => row.cells.filter((cell) => cell === index).length)]) },
    layout: (width) => {
      const phone = width < PHONE
      /** Each strip has all the rows: one strip with every block, or one for each block. */
      const strips = stack && phone ? blocks.map((_, b) => [b]) : [blocks.map((_, b) => b)]
      const alone = strips.length > 1
      const tall = rowHeight ?? (rowNames ? (rows.length > 12 ? 16 : 22) : phone ? 9 : 12)
      const pitch = tall + (tall > 12 ? 3 : 2)

      // The names at the left take what the longest needs. If that is nearly half of a phone, a name stands over its row instead,
      // but not in a map of many rows, which would grow too high.
      const nameWidth = max(rows, (row) => textWidth(row.name, row.strong ? STRONG : TEXT)) ?? 0
      const noteWidth = phone ? 0 : max(rows, (row) => textWidth(row.note ?? '', TICK)) ?? 0
      const countWidth = counts ? textWidth(String(max(rows, (row) => row.cells.filter(isLoud).length)), STRONG) : 0
      const needed = nameWidth + (noteWidth && noteWidth + 12) + (countWidth && countWidth + 12) + 10
      const overRows = rowNames && needed > width * (rows.length > 8 ? 0.62 : 0.46)
      const oneLine = (g: number) => groups[g].rows === 1 || !groups[g].note
      const groupsBeside = !rowNames && !phone
      const left = Math.ceil(groupsBeside
        ? (max(groups, ({ name = '', note = '' }, g) => (oneLine(g) ? textWidth(name, STRONG) + (note ? 12 + textWidth(note, TICK) : 0) : Math.max(textWidth(name, STRONG), textWidth(note, TICK)))) ?? 0) + 14
        : !rowNames || overRows ? 0 : needed)

      const between = phone ? 6 : 12
      const heights = strips.map((strip) => {
        const cellPitch = (width - left - between * (strip.length - 1)) / sum(strip, (b) => blocks[b].columns)
        const x = (column: number) => left + (column - starts[strip[0]]) * cellPitch + strip.indexOf(blockOf[column]) * between
        const roomOf = (b: number) => (alone ? width : blocks[b].columns * cellPitch + (b === strip[strip.length - 1] ? 2 : between - 4))
        // One name that is too long for its block makes all of them short, so that they still read as one series.
        const shorten = strip.some((b) => blocks[b].short && wrap(blocks[b].name, roomOf(b), STRONG).length > 1)
        const written = strip.map((b) => {
          const { name, short, note = '' } = blocks[b]
          return { b, sign: [...name].length === 1, name: name ? wrap((shorten && short) || name, roomOf(b), STRONG, true) : [], note: note ? wrap(note, roomOf(b), TEXT, true) : [] }
        })
        // A single word cannot go on in the next line. If one is wider than its block, every second name moves a line up.
        const tight = !alone && written.some(({ b, sign, name }) => !sign && name.some((line) => textWidth(line, STRONG) > roomOf(b)))
        const heads = tight ? written.map((head, index) => (index % 2 ? head : { ...head, name: [...head.name, ''] })) : written
        const headTall = (max(heads, (head) => head.name.length + head.note.length) ?? 0) * 15 + (heads.some((head) => head.name.length) ? 5 : 0)
        // Column names: on one line, on two in turn, or only the strong ones.
        const own = ticks.filter((tick) => strip.includes(blockOf[tick.at]))
        const wide = (max(own, (tick) => textWidth(tick.name, STRONG_TICK)) ?? 0) + 4
        const lined = own.map((tick, index) => ({ ...tick, line: wide <= cellPitch ? 0 : index % 2 }))
        const shown = wide <= cellPitch * 2 ? lined : lined.filter((tick) => tick.strong).map((tick, index) => ({ ...tick, line: index % 2 }))
        const tickLines = own.length ? 1 + Number(shown.some((tick) => tick.line === 1)) : 0
        return { strip, cellPitch, x, heads, headTall, shown, tickLines }
      })

      let y = 0
      const drawn = heights.map((strip, s) => {
        if (s > 0) y += 18
        const top = y
        y += strip.headTall + strip.tickLines * 14 + (strip.tickLines ? 5 : 0)
        const cellsFrom = y
        const placed = groups.map((group, g) => {
          const end = group.end && !alone ? group.end : ''
          const heading = group.name && !groupsBeside ? wrap(rowNames ? group.name : [group.name, group.note].filter(Boolean).join(' '), width - (end ? textWidth(end) + 12 : 0), STRONG) : []
          if (g > 0) y += heading.length ? 10 : 8
          const rule = group.rule ? y : null
          if (group.rule) y += 9
          const headingAt = y + 11
          if (heading.length) y += heading.length * 15 + 3
          const tops = Array.from({ length: group.rows }, (_, index) => {
            if (overRows) y += 17
            const at = y
            y += pitch
            return { row: firstRows[g] + index, y: at }
          })
          return { group, g, rule, heading, headingAt, end, tops }
        })
        return { ...strip, top, cellsFrom, cellsTo: y, groups: placed }
      })

      const boxOf = (strip: typeof drawn[number], column: number, top: number) => {
        const air = strip.cellPitch >= 12 ? 2 : strip.cellPitch >= 7 ? 1.5 : strip.cellPitch >= 3.5 ? 1 : 0
        return { x: strip.x(column), y: top, w: strip.cellPitch - air, h: tall }
      }
      const cellPath = ({ x, y: at, w, h }: { x: number; y: number; w: number; h: number }) => {
        const round = w >= 9 ? 2 : 0
        return round ? `M${px(x + round)} ${px(at)}h${px(w - 2 * round)}q${round} 0 ${round} ${round}v${h - 2 * round}q0 ${round} ${-round} ${round}h${px(2 * round - w)}q${-round} 0 ${-round} ${-round}v${2 * round - h}q0 ${-round} ${round} ${-round}z` : `M${x.toFixed(2)} ${px(at)}h${w.toFixed(2)}v${h}h${(-w).toFixed(2)}z`
      }
      const cells = drawn.flatMap((strip, s) => strip.groups.flatMap(({ tops, g }) => tops.flatMap(({ row, y: top }) => strip.strip.flatMap((b) => Array.from({ length: blocks[b].columns }, (_, index) => ({ strip, s, g, row, top, column: starts[b] + index, state: rows[row].cells[starts[b] + index] }))))))
        .flatMap((cell) => (cell.state === null || cell.state === undefined ? [] : [{ ...cell, state: cell.state, box: boxOf(cell.strip, cell.column, cell.top) }]))

      const marks: Mark[] = cells.map(({ strip, s, g, row, column, state, box }) => {
        const { name, values } = rows[row]
        const slots = { state: states[state].name, row: name, column: columns[column], value: values?.[column] ?? '–', block: blocks[blockOf[column]].name, group: groups[g].name ?? '' }
        return {
          ...box, row: s * 1000 + row, value: say(mark.value, slots), name: say(mark.name, slots),
          // Its column or its row, and the cell in it.
          trace: (follow === 'column' ? boxPath(px(box.x - 1), strip.cellsFrom - 2, px(box.w + 2), strip.cellsTo - strip.cellsFrom + 1) : boxPath(left - 2, px(box.y - 2), width - left + 2, box.h + 4)) + boxPath(px(box.x - 1), px(box.y - 1), px(box.w + 2), box.h + 2),
        }
      })
      return {
        height: Math.ceil(y),
        marks,
        draw: () => (
          <>
            <g data-back>
              {/* The ground: each quiet cell by itself, or one strip for a block where the cells are too narrow to be told apart. */}
              <path
                fill="var(--chart-same)"
                fillOpacity="0.65"
                d={drawn.map((strip) => (strip.cellPitch >= 5
                  ? cells.filter((cell) => cell.strip === strip && states[cell.state].quiet && !rows[cell.row].outlined).map(({ box }) => cellPath(box)).join('')
                  : strip.groups.flatMap(({ tops }) => tops.filter(({ row }) => !rows[row].outlined).flatMap(({ y: top }) => strip.strip.map((b) => boxPath(px(strip.x(starts[b])), top, px(blocks[b].columns * strip.cellPitch), tall)))).join(''))).join('')}
              />
              <path
                fill="none"
                stroke={paint('none')}
                d={drawn.flatMap((strip) => strip.groups.flatMap(({ tops }) => tops.filter(({ row }) => rows[row].outlined).flatMap(({ y: top }) => strip.strip.map((b) => boxPath(px(strip.x(starts[b]) + 0.5), top + 0.5, px(blocks[b].columns * strip.cellPitch - 1), tall - 1))))).join('')}
              />
            </g>
            {loud.map((index) => {
              const state = states[index]
              const role = 'role' in state ? state.role : undefined
              const colour = 'role' in state ? paint(state.role) : paintAmount(state.amount)
              const own = cells.filter((cell) => cell.state === index)
              const d = own.map(({ box }) => cellPath(box)).join('')
              const crossed = lookOf(state) === 'crossed'
              const crosses = crossed ? own.filter(({ box }) => box.w >= 7) : []
              return (
                <g key={index} data-state={role ?? index} data-count={own.length}>
                  {isHollow(state) ? <path d={d} fill="none" stroke={colour} /> : <path d={d} fill={colour} fillOpacity={opacityOf(state)} />}
                  {/* A cross tells it on paper too, and words in the cells do, which lines would run through. The path stays, so that both languages draw the same shapes. */}
                  {role && <Hatch d={crosses.length || print ? '' : d} role={role} />}
                  {crossed && role && role !== 'none' && <path d={crosses.map(({ box }) => { const arm = Math.min(3.5, box.w / 2 - 1.5); const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2]; return `M${px(cx - arm)} ${px(cy - arm)}l${2 * arm} ${2 * arm}m0 ${-2 * arm}l${-2 * arm} ${2 * arm}` }).join('')} fill="none" stroke={inkOn(role)} strokeWidth="1.5" />}
                  {/* On a step of "how much" the ink changes with the step, and the style sheet knows it as a fill. */}
                  {crossed && 'amount' in state && <path d={crosses.map(({ box }) => crossAt(box.x + box.w / 2, box.y + box.h / 2, Math.min(3.5, box.w / 2 - 1.5))).join('')} className={`chart-amount-${state.amount}`} />}
                </g>
              )
            })}
            {print && cells.map(({ box, row, column, state }) => {
              const text = String(rows[row].values?.[column] ?? '')
              const own = states[state]
              const full = strengthOf(own) === 1 && !own.quiet
              return text && box.w >= textWidth(text, TICK) && box.h >= 13 && (
                <text key={`${row} ${column}`} data-inside x={px(box.x + box.w / 2)} y={px(box.y + box.h / 2 + 4)} textAnchor="middle" {...('amount' in own ? { className: `text-[11px] font-semibold chart-amount-${own.amount}` } : full && own.role !== 'none' ? { fill: inkOn(own.role), className: 'text-[11px] font-semibold' } : { className: STRONG_TICK })}>{text}</text>
              )
            })}
            {drawn.map((strip, s) => (
              <g key={s}>
                {strip.heads.map(({ b, sign, name, note }) => {
                  const [from, to] = [strip.x(starts[b]), strip.x(starts[b] + blocks[b].columns - 1) + strip.cellPitch]
                  const first = strip.top + strip.headTall - 5 - (name.length + note.length) * 15 + 12
                  // Over the last block a word may be wider than what is left of the drawing: then it ends at the edge, in any font.
                  const over = !alone && !sign && name.some((line) => from + textWidth(line, STRONG) > width + 2)
                  return name.length > 0 && (
                    <g key={b}>
                      <Words x={alone ? 0 : over ? width : sign ? (from + to) / 2 : from} y={first} anchor={over ? 'end' : sign ? 'middle' : 'start'} words={name} className={STRONG} />
                      {note.length > 0 && <Words x={alone ? 0 : from} y={first + name.length * 15} words={note} />}
                      {sign && <line x1={from} x2={to - 1} y1={strip.top + strip.headTall - 3.5} y2={strip.top + strip.headTall - 3.5} className="stroke-dash-text-secondary" />}
                    </g>
                  )
                })}
                {strip.shown.map(({ at, name, strong, line }) => <text key={at} {...held(strip.x(at) + (strip.cellPitch - 2) / 2, textWidth(name, STRONG_TICK), width)} y={strip.cellsFrom - 9 - line * 14} className={strong ? STRONG_TICK : TICK}>{name}</text>)}
                {/* From a name on the upper line down to its column, if there is a way between those on the lower one. */}
                {ticks.length > 0 && <path d={strip.shown.filter((tick) => tick.line === 1 && strip.shown.every((other) => other.line === 1 || Math.abs(strip.x(other.at) - strip.x(tick.at)) > textWidth(other.name, TICK) * 0.55 + 2)).map((tick) => `M${px(strip.x(tick.at) + (strip.cellPitch - 2) / 2)} ${strip.cellsFrom - 20}v14`).join('')} fill="none" className="stroke-dash-border-active" />}
                {strip.groups.map(({ group, g, rule, heading, headingAt, end, tops }) => (
                  <g key={g}>
                    {rule !== null && <line x1={0} x2={width} y1={rule + 1.5} y2={rule + 1.5} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />}
                    {heading.length > 0 && (rowNames || !group.note || heading.length > 1
                      ? <Words x={0} y={headingAt} words={heading} className={STRONG} />
                      : <text x={0} y={headingAt} className={STRONG}>{group.name}<tspan className="fill-dash-text-secondary font-normal">{` ${group.note}`}</tspan></text>)}
                    {end && <text x={width} y={headingAt} textAnchor="end" className={TEXT}>{end}</text>}
                    {groupsBeside && (
                      <>
                        <text x={0} y={tops[0].y + (oneLine(g) ? tall / 2 + 4 : 10)} className={STRONG}>{group.name}</text>
                        {group.note && <text x={oneLine(g) ? left - 14 : 0} y={tops[0].y + (oneLine(g) ? tall / 2 + 4 : 24)} textAnchor={oneLine(g) ? 'end' : 'start'} className={TICK}>{group.note}</text>}
                      </>
                    )}
                    {rowNames && tops.map(({ row, y: top }) => {
                      const { name, note, strong, cells: own } = rows[row]
                      const foot = overRows ? top - 5 : top + tall / 2 + 4
                      const count = own.filter((cell, column) => isLoud(cell) && strip.strip.includes(blockOf[column])).length
                      return (
                        <g key={row}>
                          <text x={0} y={foot} className={strong ? STRONG : TEXT}>{name}</text>
                          {note && !phone && <text x={left - 10 - (countWidth && countWidth + 12)} y={foot} textAnchor="end" className={TICK}>{note}</text>}
                          {counts && <text x={overRows ? width : left - 10} y={foot} textAnchor="end" className={STRONG}>{count}</text>}
                        </g>
                      )
                    })}
                  </g>
                ))}
              </g>
            ))}
          </>
        ),
      }
    },
  }
}
