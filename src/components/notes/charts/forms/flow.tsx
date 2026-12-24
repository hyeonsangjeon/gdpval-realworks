import { max, sum } from 'd3-array'
import { PHONE, inkOn, paint, say, softOf, type ChartView, type LegendItem, type Mark, type Role } from '../view'
import { Hatch, STRONG, TEXT, TICK, Words, nearestOf, percent, px, spread, textWidth, widestWord, wrap, type MarkText, type Part } from './parts'

/*
 * What happened to the same tasks from one step to the next: any number of
 * columns, one or more panels, a band for each path or a line for each task.
 *
 *   flow({
 *     panels: [{
 *       name: 'May',                                    // above the panel, when there are several
 *       columns: [{ name: 'First pass', note: 'exp025', nodes: [{ role: 'success', name: 'Success' }, …] }, …],
 *       paths: [{ through: [1, 0], count: 47 }, …],     // the place of its node in each column, and how many tasks
 *     }],
 *     mark: { value: '{count} tasks', name: '{through}' }, tableHead: ['Month', 'First pass', 'At the end', 'Tasks'],
 *   })
 *
 * - Within a node the paths lie in the order they are given, in every column.
 *   So the order of `paths` is the way to untangle a drawing: from the top node
 *   down, and paths of one colour next to each other.
 * - Colour: `role` of the path, else that of the node it ends in. `soft` draws it
 *   at 30%; one value for each step between two columns if they differ. A band
 *   of success is soft unless you say otherwise, because it is large.
 * - `lines: true` draws one line for each task. With `tasks` in the paths every
 *   line names its task, and the table has one row for each.
 * - Numbers stand on the bands of 20 tasks or more. A path with
 *   a `name` prints that instead: '87 passed all three times'.
 * - The outer nodes are named beside their bar. `labels: 'ends'` is for columns
 *   of two nodes: the upper one is named over its column, the lower one under
 *   it, and the drawing gets the whole width. `steps` are said under the space
 *   between two columns.
 * - A node of role 'none' is a hollow bar. Panels stand side by side when there
 *   are two and room for them, and always have the same scale.
 * - The names beside the bars say what the colours mean. Where they do not, give a `legend`.
 */

interface FlowColumn { name: string; note?: string; nodes: readonly Part[] }
interface FlowPath {
  /** For each column the place of the node, counted from 0 at the top. */
  through: readonly number[]
  count: number
  role?: Exclude<Role, 'none'>
  soft?: boolean | readonly boolean[]
  name?: string
  /** The tasks of this path, as many as `count`. */
  tasks?: readonly number[]
}
interface FlowPanel { name?: string; columns: readonly FlowColumn[]; paths: readonly FlowPath[]; steps?: readonly string[] }

const BAR = 10
/** Strong, but where two bands cross both are seen. */
const STRENGTH = 0.75
/** A band of fewer tasks has no room for its number. */
const NUMBERS_FROM = 20

export function flow({ panels, lines = false, labels = 'beside', legend, taskName = String, mark, tableHead }: {
  panels: readonly FlowPanel[]
  lines?: boolean
  labels?: 'beside' | 'ends'
  legend?: readonly LegendItem[]
  /** Needed when the paths have `tasks`. */
  taskName?: (task: number) => string
  /** {count} {share} (of the first node) {from} {to} {through} (all nodes, with arrows) {columns} (the same, each with the name of its column) {name} {panel} {task} */
  mark: MarkText
  /** With several panels first the panel; then each column; then the tasks. With `tasks`: the task, then each column. */
  tableHead: readonly string[]
}): ChartView {
  const several = panels.length > 1
  const byTask = lines && panels.every((panel) => panel.paths.every((path) => path.tasks))
  for (const { columns, paths } of panels) for (const path of paths) {
    if (path.through.length !== columns.length || path.through.some((node, c) => !columns[c].nodes[node])) throw new Error(`a path leads through nodes that are not there: ${path.through}`)
    if (path.tasks && path.tasks.length !== path.count) throw new Error(`a path of ${path.count} names ${path.tasks.length} tasks`)
  }
  if (labels === 'ends' && panels.some((panel) => panel.columns.some((column) => column.nodes.length !== 2))) throw new Error("labels: 'ends' names an upper and a lower node, so every column has to have two")
  const nodesOf = (panel: FlowPanel, path: FlowPath) => path.through.map((node, column) => panel.columns[column].nodes[node])
  const roleOf = (panel: FlowPanel, path: FlowPath) => { const nodes = nodesOf(panel, path); return (path.role ?? nodes[nodes.length - 1].role) as Exclude<Role, 'none'> }
  const isSoft = (panel: FlowPanel, path: FlowPath, step: number) => (typeof path.soft === 'object' ? path.soft[step] : path.soft ?? (!lines && roleOf(panel, path) === 'success'))
  const sizes = panels.map((panel) => panel.columns.map((column, c) => column.nodes.map((_, node) => sum(panel.paths, (path) => (path.through[c] === node ? path.count : 0)))))
  return {
    legend,
    total: byTask ? undefined : sum(panels, (panel) => sum(panel.paths, (path) => path.count)),
    table: {
      head: tableHead,
      rows: panels.flatMap((panel) => panel.paths.flatMap((path) => {
        const names = nodesOf(panel, path).map((node) => node.name)
        return byTask ? (path.tasks ?? []).map((task) => [taskName(task), ...names]) : [[...(several ? [panel.name ?? ''] : []), ...names, path.count]]
      })),
    },
    layout: (width) => {
      const phone = width < PHONE
      const pair = !phone && panels.length === 2
      const wide = pair ? (width - 32) / 2 : width
      const middles = panels.some((panel) => panel.columns.length > 2)
      const gap = labels === 'ends' ? 26 : middles ? 24 : phone ? 16 : 14
      const totals = panels.map((panel) => sum(panel.paths, (path) => path.count))
      const inColumn = max(panels.flatMap((panel) => panel.columns.map((column) => column.nodes.length))) ?? 1
      const body = lines ? Math.max(200, Math.min(320, (max(totals) ?? 0) * 5)) + gap * (inColumn - 1) : 270
      const unit = (body - gap * (inColumn - 1)) / (max(totals) ?? 1)

      // The room for the names of the outer nodes. It is the same in every panel, so that the bars of two panels under each other stand in line. A long name goes on in a second line.
      const nameRoom = (end: 'first' | 'last') => (labels === 'ends' ? 0 : max(panels, ({ columns }, p) => {
        const c = end === 'first' ? 0 : columns.length - 1
        const whole = max(columns[c].nodes, (node, n) => textWidth(`${node.name} `) + textWidth(String(sizes[p][c][n]), STRONG)) ?? 0
        const word = max(columns[c].nodes, (node) => widestWord(node.name)) ?? 0
        return Math.ceil(Math.max(word, Math.min(whole, wide * (columns.length > 2 ? 0.19 : 0.27)))) + 11
      }) ?? 0)
      const [roomLeft, roomRight] = [nameRoom('first'), nameRoom('last')]
      const drawn = panels.map((panel, p) => {
        const left = pair ? p * (wide + 32) : 0
        const last = panel.columns.length - 1
        const step = (wide - roomLeft - roomRight - BAR) / last
        const xs = panel.columns.map((_, c) => left + roomLeft + c * step)
        const columnRoom = wide / (last + 1) - 6
        const heads = panel.columns.map((column) => ({ name: wrap(column.name, columnRoom, STRONG, true), note: column.note ? wrap(column.note, columnRoom, TICK, true) : [] }))
        const nodeName = (c: number, n: number) => wrap(`${panel.columns[c].nodes[n].name} ${sizes[p][c][n]}`, columnRoom, TEXT, true)
        const over = labels === 'ends' ? panel.columns.map((_, c) => nodeName(c, 0)) : []
        const under = labels === 'ends' ? panel.columns.map((_, c) => nodeName(c, 1)) : []
        return { panel, p, left, last, step, xs, heads, over, under, steps: (panel.steps ?? []).map((text) => wrap(text, step - 6, STRONG, true)) }
      })
      const linesOf = (all: readonly (readonly string[])[]) => max(all, (one) => one.length) ?? 0
      const headOf = ({ heads, over }: typeof drawn[number]) => (several ? 24 : 0) + (max(heads, ({ name, note }) => name.length + note.length) ?? 0) * 15 + (over.length ? linesOf(over) : Number(middles)) * 15 + 6
      const head = max(drawn, headOf) ?? 0
      const footOf = ({ under, steps }: typeof drawn[number]) => linesOf(under) * 15 + (steps.length ? 22 + 15 * linesOf(steps) : 4)
      const foot = max(drawn, footOf) ?? 0
      const tall = head + body + foot + (several && !pair ? 18 : 0)

      const shapes = drawn.map((one) => {
        const { panel, p, last, step, xs } = one
        const top = (pair ? 0 : p * tall) + head
        const tops = panel.columns.map((column, c) => column.nodes.map((_, n) => top + sum(sizes[p][c].slice(0, n)) * unit + n * gap))
        /** Over the bars of a middle column stand their names, if there is room for all of them, else only the numbers. */
        const labelsOf = panel.columns.map((column, c) => {
          const whole = column.nodes.map((node, n) => (textWidth(`${node.name} `) + textWidth(String(sizes[p][c][n]), STRONG)) / 2 + 6)
          const named = whole.every((half) => half <= step * 0.4)
          return column.nodes.map((node, n) => ({ name: named ? node.name : '', count: String(sizes[p][c][n]), half: named ? whole[n] : textWidth(String(sizes[p][c][n]), STRONG) / 2 + 6 }))
        })
        // Bands leave and reach a bar level, so that a name over a bar in the middle, or a number at the start of a band, stands clear of them.
        const level = xs.map((_, c) => (labels === 'beside' && c > 0 && c < last ? max(labelsOf[c], (label) => label.half) ?? 0 : Math.min(step * 0.12, 20)))
        const paths = panel.paths.map((path, index) => {
          const ys = path.through.map((node, c) => tops[c][node] + unit * sum(panel.paths.slice(0, index), (other) => (other.through[c] === node ? other.count : 0)))
          const role = roleOf(panel, path)
          const curve = (c: number, up: number, back = false) => {
            const [x0, x1] = [xs[c] + BAR + level[c], xs[c + 1] - level[c + 1]]
            const middle = (x0 + x1) / 2
            return back
              ? `H${px(x1)}C${px(middle)} ${px(ys[c + 1] + up)} ${px(middle)} ${px(ys[c] + up)} ${px(x0)} ${px(ys[c] + up)}H${px(xs[c] + BAR)}`
              : `H${px(x0)}C${px(middle)} ${px(ys[c] + up)} ${px(middle)} ${px(ys[c + 1] + up)} ${px(x1)} ${px(ys[c + 1] + up)}H${px(xs[c + 1])}`
          }
          const steps = xs.slice(1).map((_, c) => c)
          const thick = Math.max(1.5, path.count * unit)
          const band = (c: number) => `M${px(xs[c] + BAR)} ${px(ys[c])}${curve(c, 0)}V${px(ys[c + 1] + thick)}${curve(c, thick, true)}Z`
          const line = (c: number, up: number) => `M${px(xs[c] + BAR)} ${px(ys[c] + up)}${curve(c, up)}`
          const yAt = (x: number) => {
            const c = Math.max(0, Math.min(last - 1, Math.floor((x - xs[0] - BAR / 2) / step)))
            return ys[c] + (ys[c + 1] - ys[c]) * rise((x - xs[c] - BAR - level[c]) / (xs[c + 1] - xs[c] - BAR - level[c] - level[c + 1]))
          }
          return { path, index, ys, role, thick, steps, band, line, yAt }
        })
        return { ...one, top, tops, labelsOf, paths }
      })

      const marks: Mark[] = []
      const reaches: ((x: number, y: number) => number)[] = []
      for (const { panel, p, last, xs, paths } of shapes) {
        // One mark for each path or task. It sits where no two paths share a place: on the bar of the middle column, or of the last of two.
        const c = Math.floor(panel.columns.length / 2)
        const found = paths.flatMap(({ path, ys, thick, steps, band, line, yAt }) => (lines ? Array.from({ length: path.count }, (_, k) => k) : [0]).map((k) => {
          const names = nodesOf(panel, path).map((node) => node.name)
          const slots = { count: path.count, share: percent(path.count, sizes[p][0][path.through[0]]), from: names[0], to: names[last], through: names.join(' → '), columns: names.map((name, column) => `${panel.columns[column].name}: ${name}`).join(' → '), name: path.name ?? '', panel: panel.name ?? '', task: lines && path.tasks ? taskName(path.tasks[k]) : '' }
          const own = lines ? unit : thick
          const up = lines ? k * unit : 0
          return {
            mark: { x: xs[c] - 2, y: ys[c] + up, w: BAR + 4, h: Math.max(own, 4), row: 0, value: say(mark.value, slots), name: say(mark.name, slots), ...(lines ? { trace: steps.map((s) => line(s, up + unit / 2)).join(''), wide: unit * 0.8 } : { trace: steps.map(band).join('') }) },
            reach: (x: number, y: number) => (x < xs[0] - 2 || x > xs[last] + BAR + 2 ? Infinity : Math.max(0, Math.abs(y - yAt(x) - up - own / 2) - own / 2)),
          }
        })).sort((a, b) => a.mark.y - b.mark.y)
        found.forEach(({ mark: one, reach }) => { reaches.push(reach); marks.push({ ...one, row: marks.length }) })
      }

      return {
        height: Math.ceil((pair ? tall : tall * panels.length) - (several && !pair ? 18 : 0)),
        marks,
        find: nearestOf(reaches),
        draw: () => shapes.map((shape) => {
          const { panel, p, left, last, step, xs, heads, over, under, steps, top, tops, labelsOf, paths } = shape
          const edge = (c: number) => (c === 0 ? { x: left, anchor: 'start' as const } : c === last ? { x: left + wide, anchor: 'end' as const } : { x: xs[c] + BAR / 2, anchor: 'middle' as const })
          const headFoot = top - 6 - (over.length ? linesOf(over) : Number(middles)) * 15
          // Gray under the rest, and the soft under the strong.
          const order = paths.flatMap((one) => one.steps.map((s) => ({ ...one, s, soft: isSoft(panel, one.path, s) }))).sort((a, b) => Number(b.role === 'context') - Number(a.role === 'context') || Number(b.soft) - Number(a.soft))
          return (
            <g key={p}>
              {several && <text x={left} y={top - head + 13} className={STRONG}>{panel.name}</text>}
              {heads.map(({ name, note }, c) => {
                const { x, anchor } = edge(c)
                const first = headFoot - (max(heads, (one) => one.name.length + one.note.length) ?? 0) * 15 + 12
                return (
                  <g key={c}>
                    <Words x={x} y={first} anchor={anchor} words={name} className={several ? TEXT : STRONG} />
                    {note.length > 0 && <Words x={x} y={first + name.length * 15} anchor={anchor} words={note} className={TICK} />}
                  </g>
                )
              })}
              {order.map(({ path, index, s, soft, role, band, line }) => {
                const opacity = role === 'context' ? (lines ? 0.5 : 0.35) : soft ? softOf(role) : lines ? 1 : STRENGTH
                const key = `${index}:${s}`
                if (lines) return <path key={key} d={Array.from({ length: path.count }, (_, k) => line(s, (k + 0.5) * unit)).join('')} fill="none" stroke={paint(role)} strokeOpacity={opacity} strokeWidth={px(unit * 0.8)} {...(s === 0 ? { 'data-count': path.count } : {})} />
                const d = band(s)
                return <g key={key} {...(s === 0 ? { 'data-count': path.count } : {})}><path d={d} fill={paint(role)} fillOpacity={opacity} /><Hatch d={d} role={role} /></g>
              })}
              {!lines && paths.map(({ path, index, ys, thick, role }) => {
                const words = path.name ? wrap(path.name, step - BAR - 16, STRONG, true) : path.count >= NUMBERS_FROM ? [String(path.count)] : []
                if (!words.length) return null
                const fits = words.length * 15 <= thick + 1
                const [x, first] = [xs[0] + BAR + 8, ys[0] + thick / 2 + 4.5 - (words.length - 1) * 7.5]
                if (isSoft(panel, path, 0) || role === 'context') return fits ? <Words key={index} x={x} y={first} words={words} className={STRONG} /> : null
                // On paper a pattern lies over the band, and the number needs a plain ground to be read on.
                const ground = { x: x - 4, y: first - 12, width: fits ? (max(words, (one) => textWidth(one, STRONG)) ?? 0) + 8 : 0, height: fits ? words.length * 15 + 1 : 0 }
                return (
                  <g key={index}>
                    <g data-back className="chart-hatch"><rect {...ground} className="fill-dash-page" /><rect {...ground} fill={paint(role)} fillOpacity={STRENGTH} /></g>
                    {fits && <Words x={x} y={first} words={words} className="text-[12px] font-semibold" fill={inkOn(role)} />}
                  </g>
                )
              })}
              {panel.columns.map((column, c) => {
                const outer = labels === 'beside' && (c === 0 || c === last)
                const room = (c === 0 ? roomLeft : roomRight) - 8
                const written = column.nodes.map((node, n) => {
                  const words = wrap(node.name, room, TEXT, true)
                  const count = String(sizes[p][c][n])
                  const joined = textWidth(`${words[words.length - 1]} `) + textWidth(count, STRONG) <= room + 2
                  return { words, count, joined, size: (words.length + (joined ? 0 : 1)) * 14 }
                })
                const places = outer ? spread(column.nodes.map((_, n) => ({ at: tops[c][n] + (sizes[p][c][n] * unit) / 2, size: written[n].size })), top - 6, top + body + 4) : []
                return (
                  <g key={c}>
                    {column.nodes.map((node, n) => {
                      const h = Math.max(2, sizes[p][c][n] * unit)
                      const { words, count, joined, size } = written[n]
                      const x = px(c === 0 ? xs[c] - 8 : xs[c] + BAR + 8)
                      const y = px((places[n] ?? 0) - size / 2 + 11)
                      const middle = labelsOf[c][n]
                      return (
                        <g key={n}>
                          {node.role === 'none'
                            ? <rect x={xs[c] + 0.75} y={tops[c][n] + 0.75} width={BAR - 1.5} height={Math.max(1, h - 1.5)} rx="2" fill="none" stroke={paint('none')} strokeWidth="1.5" />
                            : <rect x={xs[c]} y={tops[c][n]} width={BAR} height={h} rx="2" fill={paint(node.role)} />}
                          {outer && (
                            <text textAnchor={c === 0 ? 'end' : 'start'} className={TEXT}>
                              {words.map((line, i) => <tspan key={i} x={x} y={y + i * 14}>{line}{joined && i === words.length - 1 && <tspan className="fill-dash-heading font-semibold">{` ${count}`}</tspan>}</tspan>)}
                              {!joined && <tspan x={x} y={y + words.length * 14} className="fill-dash-heading font-semibold">{count}</tspan>}
                            </text>
                          )}
                          {!outer && labels === 'beside' && <text x={px(xs[c] + BAR / 2)} y={px(tops[c][n] - 6)} textAnchor="middle" className={TEXT}>{middle.name}<tspan className="fill-dash-heading font-semibold">{`${middle.name && ' '}${middle.count}`}</tspan></text>}
                        </g>
                      )
                    })}
                    {over.length > 0 && <Words {...edge(c)} y={top - 7 - (over[c].length - 1) * 15} words={over[c]} />}
                    {under.length > 0 && <Words {...edge(c)} y={top + body + 15} words={under[c]} />}
                  </g>
                )
              })}
              {steps.map((words, s) => {
                const [x0, x1, y] = [xs[s] + BAR / 2 + 3, xs[s + 1] + BAR / 2 - 3, top + body + linesOf(under) * 15 + 9]
                return (
                  <g key={s}>
                    <path d={`M${px(x0)} ${y - 4}v5H${px(x1)}v-5`} fill="none" strokeWidth="1.5" className="stroke-dash-text-secondary" />
                    <Words x={(x0 + x1) / 2} y={y + 16} anchor="middle" words={words} className={STRONG} />
                  </g>
                )
              })}
            </g>
          )
        }),
      }
    },
  }
}

/** How far a curve has risen, 0 to 1, when it has gone the share `x` of its way across. */
function rise(x: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  let [low, high] = [0, 1]
  for (let turn = 0; turn < 24; turn += 1) {
    const t = (low + high) / 2
    if (1.5 * t - 1.5 * t * t + t ** 3 < x) low = t
    else high = t
  }
  return low * low * (3 - 2 * low)
}
