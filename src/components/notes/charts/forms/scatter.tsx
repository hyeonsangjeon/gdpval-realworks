import { max, sum } from 'd3-array'
import { scaleLinear, scaleLog } from 'd3-scale'
import { PHONE, paint, say, written, type ChartView, type Role, type State } from '../view'
import { Labels, placeLabels, type Span } from './labels'
import { Dot, isHollow, legendOf } from './looks'
import { Lines, STRONG, TICK, bandNames, spatially, textWidth, wrap, type MarkText, type MoreSlots, type TextLine } from './parts'

/*
 * Two measures of the same things, one dot each.
 *
 *   scatter({
 *     points: runs.map((run, index) => [index, run.words, run.failed]),
 *     x: { domain: [0, 950], name: 'Length of the instructions (words)' }, y: { domain: [0, 80], name: 'Failed on the first try' },
 *     groups: [{ role: 'a', name: 'February' }, { role: 'none', name: 'From March on' }], groupOf: (run) => (run < 5 ? 0 : 1),
 *     labels: [{ tasks: [1, 2], name: 'exp004' }], arrows: [{ from: [1, 2], to: [9, 10] }],
 *     taskName: (run) => runs[run].id, mark: { value: '{y}', name: '{task}, {x} words' },
 *     each: { head: ['Experiment', 'Words', 'Failed'] },
 *   })
 *
 * groups    dots of two or more kinds, filled or hollow, with `groupOf`. The legend says which is which.
 * diagonal  a dashed line where both values are the same. The field is then nearly a square.
 * edges     a small histogram above and at the right, in steps of this width. The name of the upright axis then stands
 *           along it: between the bars and the field it would read as theirs.
 * labels    names beside dots. One name can belong to several dots that stand together.
 * arrows    from one dot, or the middle of several, to another.
 * doubling  on an axis: each step is twice the one before. Its domain begins above 0, and it needs `ticks`.
 * limit     an upright dashed line with a pale ground right of it: what a control moves. Nothing else changes its place.
 *
 * The table counts the dots in bands of x and y; `each` makes it one line for each dot.
 * For whole scores on both axes many dots would lie on each other: that is `countedPairs`, below.
 */
export function scatter({ points, x: across, y: up, role = 'a', groups, groupOf, taskName, mark, slots, bands = [], diagonal = false, edges, labels = [], arrows = [], limit, each }: {
  /** [task, x, y] */
  points: readonly (readonly number[])[]
  /** `bands`: the bounds between the lines of the table. */
  x: Axis & { bands?: readonly number[] }
  y: Axis
  /** The colour of the dots where there are no groups. */
  role?: Role
  groups?: readonly State[]
  groupOf?: (task: number) => number
  /** The name of a dot. It need not be a task: a run has one too. */
  taskName: (task: number) => string
  /** {x} {y} {task}, and what `slots` gives */
  mark: MarkText
  slots?: MoreSlots
  /** The bounds between the columns of the table: bands of y. */
  bands?: readonly number[]
  diagonal?: boolean
  edges?: number
  labels?: readonly { tasks: readonly number[]; name: string }[]
  arrows?: readonly { from: readonly number[]; to: readonly number[] }[]
  limit?: number
  /** For few dots: a table with a line for each of them, in the order of `points`: its name, x, y and `cells`. */
  each?: { head: readonly string[]; cells: (task: number) => readonly (string | number | null)[] }
}): ChartView {
  const kinds: readonly State[] = groups ?? [{ role, name: '' }]
  const kindOf = (task: number) => kinds[groupOf?.(task) ?? 0]
  const inBand = (value: number, bounds: readonly number[]) => bounds.filter((bound) => value >= bound).length
  const bounds = [up.domain[0], ...bands, up.domain[1]]
  const byBand = () => {
    const lines = across.bands ?? []
    return {
      head: [across.name, ...bandNames(bounds, points.map(([, , y]) => y)).map((name) => `${up.name} ${name}`)],
      rows: bandNames([across.domain[0], ...lines, across.domain[1]], points.map(([, x]) => x)).map((name, line) => [name, ...bounds.slice(1).map((_, band) => points.filter(([, x, y]) => inBand(x, lines) === line && inBand(y, bands) === band).length)]),
    }
  }
  return {
    legend: groups && legendOf(groups, 'dot'),
    total: each ? undefined : points.length,
    table: each ? { head: each.head, rows: points.map(([task, x, y]) => [taskName(task), written(x), written(y), ...each.cells(task)]) } : byBand(),
    layout: (width) => {
      const phone = width < PHONE
      const r = points.length > 60 ? (phone ? 2.6 : 3.4) : phone ? 4 : 4.5
      const [xNames, yNames] = [across, up].map(({ domain, ticks }) => ticks ?? scaleLinear().domain([...domain]).ticks(5).map((at) => ({ at, name: written(at) })))
      const edge = edges ? (phone ? 30 : 44) : 0
      const room = Math.ceil(max(yNames, ({ name }) => textWidth(name, TICK)) ?? 0) + 8 + (edges ? ALONG : 0)
      const tall = diagonal ? Math.min(340, width - room - edge) : phone ? 238 : 268
      const breadth = Math.min(width - room - (edge ? edge + 4 : 2), diagonal ? tall * 1.3 : Infinity)
      const left = room + (width - room - (edge ? edge + 4 : 2) - breadth) / 2
      const right = left + breadth
      const upName = edges ? [] : wrap(up.name, right, TICK)
      const barFoot = edge + (edge ? 3 : 0)
      const top = edge ? barFoot + 4 : upName.length * 14 + 12
      const foot = top + tall
      const x = (across.doubling ? scaleLog().base(2) : scaleLinear()).domain([...across.domain]).range([left, right])
      const y = (up.doubling ? scaleLog().base(2) : scaleLinear()).domain([...up.domain]).range([foot, top])

      // Dots with both values the same are set side by side.
      const placed: { x: number; y: number; task: number; at: number; value: number }[] = []
      for (const [task, at, value] of [...points].sort((a, b) => a[2] - b[2] || a[0] - b[0])) {
        const [home, cy] = [x(at), y(value)]
        const near = placed.filter((dot) => dot.at === at && dot.value === value)
        const clear = (cx: number) => near.every((dot) => Math.abs(dot.x - cx) >= r)
        const shifts = [0, ...Array.from({ length: 4 }, (_, turn) => Math.ceil((turn + 1) / 2) * r * 1.1 * (turn % 2 ? -1 : 1))]
        placed.push({ x: home + (shifts.find((shift) => clear(home + shift)) ?? 0), y: cy, task, at, value })
      }
      const dots = [...placed].sort((a, b) => a.at - b.at || a.value - b.value || a.task - b.task)
      const around = (tasks: readonly number[]) => {
        const own = dots.filter((dot) => tasks.includes(dot.task))
        const [xs, ys] = [own.map((dot) => dot.x), own.map((dot) => dot.y)]
        const [low, high, first, last] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
        return { x: (low + high) / 2, y: (first + last) / 2, r: (high - low) / 2 + r, tall: (last - first) / 2 + r }
      }

      // An arrow goes from the edge of one mark to the edge of the other.
      const flights = arrows.map(({ from, to }) => {
        const [one, other] = [around(from), around(to)]
        const angle = Math.atan2(other.y - one.y, other.x - one.x)
        const reach = ({ r: wideness, tall: height }: typeof one) => Math.min(wideness / Math.max(0.01, Math.abs(Math.cos(angle))), height / Math.max(0.01, Math.abs(Math.sin(angle)))) + 4
        const [x1, y1, x2, y2] = [one.x + Math.cos(angle) * reach(one), one.y + Math.sin(angle) * reach(one), other.x - Math.cos(angle) * reach(other), other.y - Math.sin(angle) * reach(other)]
        return { x1, y1, x2, y2, angle }
      })
      const steps = flights.flatMap(({ x1, y1, x2, y2 }) => Array.from({ length: 13 }, (_, step): Span => { const [cx, cy] = [x1 + ((x2 - x1) * step) / 12, y1 + ((y2 - y1) * step) / 12]; return { x0: cx - 2.5, x1: cx + 2.5, y0: cy - 2.5, y1: cy + 2.5 } }))
      // The dashed line, so that no name lies on it.
      const [low, high] = [Math.max(across.domain[0], up.domain[0]), Math.min(across.domain[1], up.domain[1])]
      const slant = diagonal ? Array.from({ length: 61 }, (_, step): Span => { const at = low + ((high - low) * step) / 60; return { x0: x(at) - 3, x1: x(at) + 3, y0: y(at) - 3, y1: y(at) + 3 } }) : []
      // A name beyond the dot next door would read as the name of that one.
      const sidesOf = ({ x: cx, y: cy, r: wideness }: ReturnType<typeof around>, tasks: readonly number[]) => (['right', 'left', 'above', 'below'] as const).filter((side) => side === 'above' || side === 'below' || !dots.some((dot) => {
        const beyond = (side === 'right' ? dot.x - cx : cx - dot.x) - wideness
        return !tasks.includes(dot.task) && Math.abs(dot.y - cy) < r && beyond > 0 && beyond < 4 * r
      }))
      const placedLabels = placeLabels(labels.map(({ tasks, name }) => { const spot = around(tasks); return { ...spot, text: name, sides: sidesOf(spot, tasks) } }), { boxes: [...dots.map((dot) => ({ x0: dot.x - r, x1: dot.x + r, y0: dot.y - r, y1: dot.y + r })), ...steps, ...slant], left, right, top: top - 6, bottom: foot - 2 })

      const texts: TextLine[] = upName.map((text, index) => ({ x: left - room, y: 11 + index * 14, text, className: TICK }))
      // In the corner the first name of the lower axis would touch the lowest one of the upright axis, if it is wide: then all the names under the field stand a little lower.
      const placeOf = (at: number, name: string) => { const half = textWidth(name, TICK) / 2; return Math.max(half, Math.min(width - half, x(at))) }
      const under = foot + (yNames.some(({ at }) => y(at) > foot - 6) && xNames.some(({ at, name }) => placeOf(at, name) - textWidth(name, TICK) / 2 < left - 4) ? 4 : 0)
      let last = -Infinity
      for (const { at, name } of xNames) {
        const half = textWidth(name, TICK) / 2
        const place = placeOf(at, name)
        if (place - half < last + 4) continue
        last = place + half
        texts.push({ x: place, y: under + 16, text: name, className: TICK, anchor: 'middle' })
      }
      const acrossName = wrap(across.name, right, TICK)
      acrossName.forEach((text, index) => texts.push({ x: right, y: under + 33 + index * 14, text, className: TICK, anchor: 'end' }))

      /** The small histograms: how many dots stand in each step of an axis. */
      const bars = edges ? ([across, up] as const).map((axis, index) => {
        const count = Math.round((axis.domain[1] - axis.domain[0]) / edges)
        return Array.from({ length: count }, (_, step) => points.filter((point) => Math.min(count - 1, Math.floor((point[index + 1] - axis.domain[0]) / edges)) === step).length)
      }) : []
      const longest = max(bars.flat()) ?? 1
      return {
        height: under + 22 + acrossName.length * 14 + 4,
        marks: dots.map((dot) => {
          const own = { x: written(dot.at), y: written(dot.value), task: taskName(dot.task), ...slots?.(dot.task, groupOf?.(dot.task) ?? 0) }
          return { x: dot.x, y: dot.y, r, row: -inBand(dot.value, bands.length ? bands : yNames.map(({ at }) => at)), value: say(mark.value, own), name: say(mark.name, own) }
        }),
        draw: () => (
          <>
            {limit !== undefined && x(limit) < right && <rect x={x(limit)} y={top} width={right - x(limit)} height={foot - top} fill="var(--chart-same)" fillOpacity="0.65" />}
            {yNames.map(({ at, name }) => (
              <g key={at}>
                <line x1={left} x2={right} y1={y(at)} y2={y(at)} className="stroke-dash-border" />
                <text x={left - 6} y={y(at) + 4} textAnchor="end" className={TICK}>{name}</text>
              </g>
            ))}
            {bars.length > 0 && edges && (
              <g fill={paint(role)} fillOpacity="0.4">
                {bars[0].map((count, step) => { const from = x(across.domain[0] + step * edges); return count > 0 && <rect key={step} x={from + 1} y={barFoot - (count / longest) * edge} width={x(across.domain[0] + (step + 1) * edges) - from - 2} height={(count / longest) * edge} rx="1" /> })}
                {bars[1].map((count, step) => { const to = y(up.domain[0] + (step + 1) * edges); return count > 0 && <rect key={step} x={right + 5} y={to + 1} width={(count / longest) * edge} height={y(up.domain[0] + step * edges) - to - 2} rx="1" /> })}
              </g>
            )}
            {limit !== undefined && <line x1={x(limit)} x2={x(limit)} y1={top} y2={foot} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />}
            {diagonal && <path d={`M${x(Math.max(across.domain[0], up.domain[0]))} ${y(Math.max(across.domain[0], up.domain[0]))}L${x(Math.min(across.domain[1], up.domain[1]))} ${y(Math.min(across.domain[1], up.domain[1]))}`} fill="none" strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />}
            {flights.map(({ x1, y1, x2, y2, angle }, index) => {
              const wing = (turn: number) => `${(x2 - 7 * Math.cos(angle + turn)).toFixed(1)} ${(y2 - 7 * Math.sin(angle + turn)).toFixed(1)}`
              return (
                <g key={index} className="stroke-dash-text-secondary" strokeWidth="1.25" fill="none">
                  <path d={`M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}M${wing(0.45)}L${x2.toFixed(1)} ${y2.toFixed(1)}L${wing(-0.45)}`} strokeLinecap="round" strokeLinejoin="round" />
                </g>
              )
            })}
            <g data-count={dots.length}>
              {dots.map((dot) => {
                const state = kindOf(dot.task)
                // A thin edge in the colour of the page keeps two dots apart where they touch.
                return <g key={dot.task}>{!isHollow(state) && <circle cx={dot.x.toFixed(1)} cy={dot.y.toFixed(1)} r={r + 0.75} className="fill-dash-page" />}<Dot state={state} x={dot.x} y={dot.y} r={r} /></g>
              })}
            </g>
            <Labels labels={placedLabels} />
            <Lines lines={texts} />
            {edges && <Along x={left - room} y={(top + foot) / 2} name={up.name} />}
          </>
        ),
      }
    },
  }
}

/** The room for a name along the upright axis. */
const ALONG = 16
/** The name of the upright axis, along it, where bars stand over the field. */
const Along = ({ x, y, name }: { x: number; y: number; name: string }) => <text transform={`translate(${(x + 11).toFixed(1)} ${y.toFixed(1)}) rotate(-90)`} textAnchor="middle" className={TICK}>{name}</text>

interface Axis {
  domain: readonly number[]
  name: string
  /** The places the axis names. Left out: round numbers. */
  ticks?: readonly { at: number; name: string }[]
  doubling?: boolean
}

/*
 * The same tasks by two whole scores: a circle at each pair of scores, as large
 * as the number of tasks. Bars at the edges say how many got each score: those
 * above by x, those at the right by y, and `keys` say so in the legend. A
 * dashed line across both axes makes four corners: reached in both, only in one
 * of them, in neither. `steps` may begin with something that is no score, such
 * as "Error".
 *
 *   countedPairs({
 *     steps: ['Error', '2', …, '10'], pairs: [[4, 5, 12], …], line: 4,
 *     x: { name: 'Score on our server', role: 'a' }, y: { name: 'Score in Azure', role: 'b' },
 *     corners: { x: 'Our server only 43', y: 'Azure only 22', both: 'Both 125', neither: 'Neither 30' }, keys: ['Above: …', 'At the right: …'],
 *     mark: { value: '{count} tasks', name: 'Server {x}, Azure {y}' }, tableHead: 'Azure, down · our server, across',
 *   })
 */
export function countedPairs({ steps, pairs, line, x: across, y: up, corners, keys, mark, tableHead }: {
  /** The names of the steps of both axes, from low to high. */
  steps: readonly string[]
  /** [index of x, index of y, tasks] */
  pairs: readonly (readonly number[])[]
  /** The line runs before this step. */
  line: number
  x: { name: string; role: Role }
  y: { name: string; role: Role }
  corners: { x: string; y: string; both: string; neither: string }
  /** What the bars above and those at the right are. */
  keys: readonly [string, string]
  /** {x} {y} {count} */
  mark: MarkText
  /** What stands over the names of the lines. The columns are the steps of x, the lines those of y. */
  tableHead: string
}): ChartView {
  const at = (i: number, j: number) => sum(pairs.filter(([one, other]) => one === i && other === j), ([, , count]) => count)
  const order = steps.map((_, index) => steps.length - 1 - index)
  return {
    legend: [{ role: across.role, name: keys[0] }, { role: up.role, name: keys[1] }],
    total: sum(pairs, ([, , count]) => count),
    table: { head: [tableHead, ...steps], rows: order.map((j) => [steps[j], ...steps.map((_, i) => at(i, j) || null)]) },
    layout: (width) => {
      const phone = width < PHONE
      const edge = phone ? 36 : 56
      const room = Math.ceil(max(steps, (step) => textWidth(step, TICK)) ?? 0) + 8 + ALONG
      const cell = Math.min(36, (width - room - edge - 6) / steps.length)
      const field = cell * steps.length
      const left = room + (width - room - edge - 6 - field) / 2
      const right = left + field
      const acrossName = wrap(across.name, right - left + room, TICK)
      const barFoot = edge + 3
      const top = barFoot + 4
      const foot = top + field
      const middle = (index: number) => left + (index + 0.5) * cell
      const level = (index: number) => foot - (index + 0.5) * cell
      const cut = { x: left + line * cell, y: foot - line * cell }
      const most = max(pairs, ([, , count]) => count) ?? 1
      const radius = (count: number) => Math.max(1.8, Math.sqrt(count / most) * (cell / 2 - 1))
      const roleOf = (i: number, j: number): Role => (i >= line && j < line ? across.role : i < line && j >= line ? up.role : 'context')
      const boxes = pairs.map(([i, j, count]): Span => ({ x0: middle(i) - radius(count), x1: middle(i) + radius(count), y0: level(j) - radius(count), y1: level(j) + radius(count) }))

      /** A corner's words stand in it as far out as they can without touching a circle. */
      const corner = (text: string, area: Span, fromTop: boolean, fromLeft: boolean): TextLine[] => {
        const own = wrap(text, area.x1 - area.x0 - 10, STRONG)
        const [w, h] = [Math.max(...own.map((one) => textWidth(one, STRONG))), own.length * 14]
        const found: { x: number; y: number; end: boolean }[] = []
        for (let away = 3; away + h < area.y1 - area.y0; away += 3) for (const start of fromLeft ? [true, false] : [false, true]) {
          const x0 = start ? area.x0 + 5 : area.x1 - 5 - w
          const y0 = fromTop ? area.y0 + away : area.y1 - away - h
          if (boxes.every((box) => box.x1 < x0 - 1 || box.x0 > x0 + w + 1 || box.y1 < y0 || box.y0 > y0 + h)) found.push({ x: start ? x0 : area.x1 - 5, y: y0, end: !start })
        }
        const place = found[0] ?? { x: fromLeft ? area.x0 + 5 : area.x1 - 5, y: fromTop ? area.y0 + 3 : area.y1 - 3 - h, end: !fromLeft }
        return own.map((one, index) => ({ x: place.x, y: place.y + 11 + index * 14, text: one, className: STRONG, anchor: place.end ? 'end' : 'start' }))
      }
      const texts: TextLine[] = [
        ...acrossName.map((text, index) => ({ x: right, y: foot + 34 + index * 14, text, className: TICK, anchor: 'end' as const })),
        ...steps.flatMap((name, index) => [
          { x: middle(index), y: foot + 16, text: name, className: TICK, anchor: 'middle' as const },
          { x: left - 7, y: level(index) + 4, text: name, className: TICK, anchor: 'end' as const },
        ]),
      ]
      const areas = {
        y: { x0: left, x1: cut.x, y0: top, y1: cut.y }, both: { x0: cut.x, x1: right, y0: top, y1: cut.y },
        neither: { x0: left, x1: cut.x, y0: cut.y, y1: foot }, x: { x0: cut.x, x1: right, y0: cut.y, y1: foot },
      }
      const words = [...corner(corners.y, areas.y, true, true), ...corner(corners.both, areas.both, true, false), ...corner(corners.neither, areas.neither, false, false), ...corner(corners.x, areas.x, false, false)]
      const sums = [steps.map((_, i) => sum(pairs.filter(([one]) => one === i), ([, , count]) => count)), steps.map((_, j) => sum(pairs.filter(([, other]) => other === j), ([, , count]) => count))]
      const longest = max(sums.flat()) ?? 1
      const thick = Math.min(24, cell * 0.7)
      return {
        height: foot + 22 + acrossName.length * 14 + 4,
        marks: spatially(pairs.map(([i, j, count]) => {
          const own = { x: steps[i], y: steps[j], count }
          return { x: middle(i), y: level(j), r: radius(count), value: say(mark.value, own), name: say(mark.name, own) }
        })),
        draw: () => (
          <>
            {([[areas.x, across.role], [areas.y, up.role]] as const).map(([area, role]) => <rect key={role} x={area.x0} y={area.y0} width={area.x1 - area.x0} height={area.y1 - area.y0} fill={paint(role)} fillOpacity="0.1" />)}
            {sums[0].map((count, i) => count > 0 && <rect key={i} x={middle(i) - thick / 2} y={barFoot - (count / longest) * edge} width={thick} height={(count / longest) * edge} rx="2" fill={paint(across.role)} fillOpacity={i < line ? 0.3 : 0.7} />)}
            {sums[1].map((count, j) => count > 0 && <rect key={j} x={right + 5} y={level(j) - thick / 2} width={(count / longest) * edge} height={thick} rx="2" fill={paint(up.role)} fillOpacity={j < line ? 0.3 : 0.7} />)}
            <line x1={cut.x} x2={cut.x} y1={top} y2={foot} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />
            <line x1={left} x2={right} y1={cut.y} y2={cut.y} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />
            {pairs.map(([i, j, count]) => <circle key={`${i} ${j}`} data-count={count} cx={middle(i).toFixed(1)} cy={level(j).toFixed(1)} r={radius(count).toFixed(1)} fill={paint(roleOf(i, j))} />)}
            <Lines lines={texts} />
            <Along x={left - room} y={(top + foot) / 2} name={up.name} />
            <Lines lines={words} />
          </>
        ),
      }
    },
  }
}
