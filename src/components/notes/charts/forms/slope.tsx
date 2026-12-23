import { max } from 'd3-array'
import { scaleLinear } from 'd3-scale'
import { PHONE, change, paint, say, written, type ChartView, type Drawing, type LegendItem, type Mark, type Role } from '../view'
import { thin } from './looks'
import { STRONG, TEXT, TICK, Words, nearestOf, px, spread, textWidth, widestWord, wrap, type MarkText } from './parts'

/*
 * The same tasks twice: a line for each, from what it was to what it became.
 * Two ways to say how high an end lies.
 *
 * With `steps`, for values that many tasks share, such as whole scores. Every
 * value is a level, every line has a place of its own on it, and no line lies on
 * another at its ends:
 *
 *   slope({
 *     steps: [{ value: 9, name: 'Score 9', role: 'success' }, …, { value: 0, name: 'Error', role: 'error' }],   // from the top
 *     count: (tasks) => text.count(String(tasks)),
 *     lines: tasks.map(([task, march, may]) => ({ task, from: march, to: may })),
 *     line: { under: 5, name: 'Pass mark 5' },        // a dashed line under this step
 *     from: { name: 'March' }, to: { name: 'May' }, taskName,
 *     mark: { value: '{from} → {to}', name: '{task}' }, tableHead: ['March', 'May', 'Tasks'],
 *   })
 *
 * With `axis`, for times and other amounts:
 *
 *   slope({
 *     axis: { domain: [0, 260], ticks: [0, 60, 120, 180, 240], unit: ' s' },
 *     lines: [{ task, from: 76.9, to: 242.6, role: 'c', name: 'Re-syncing a saxophone, 77 → 243 s' }, …],
 *     average: { from: 65.7, to: 84.8, name: 'average' }, from: { name: 'No sandbox', note: 'average 65.7 s' }, to: {…}, taskName,
 *     mark: { value: '{from} → {to} ({difference})', name: '{task}' }, tableHead: ['Task', 'No sandbox', 'Sandbox', 'Difference'],
 *   })
 *
 * - Colour: `role` of the line, else that of the step it ends on. The two dots
 *   of a line have the colour of their own steps. Gray lines lie under the rest.
 * - Only a line with a `name` is named in the drawing, at its right end, and it
 *   is drawn thicker.
 * - A step on which no line begins or ends takes no room.
 * - Table: with `steps` how many tasks went from which value to which; with
 *   `axis` one row for each line, the largest rise first.
 */

export interface SlopeLine { task: number; from: number; to: number; role?: Exclude<Role, 'none'>; name?: string }
export interface SlopeStep { value: number; name: string; role: Exclude<Role, 'none'> }

interface Shared {
  lines: readonly SlopeLine[]
  from: { name: string; note?: string }
  to: { name: string; note?: string }
  taskName: (task: number) => string
  legend?: readonly LegendItem[]
  /** {task} {from} {to}, and with `axis` {difference} with its sign */
  mark: MarkText
  tableHead: readonly string[]
}
interface Steps { steps: readonly SlopeStep[]; count: (tasks: number) => string; line?: { under: number; name: string } }
interface Axis { axis: { domain: readonly number[]; ticks: readonly number[]; unit: string; digits?: number }; average?: { from: number; to: number; name: string } }

export function slope(given: Shared & (Steps | Axis)): ChartView {
  const { lines, from, to, taskName, mark, tableHead } = given
  const steps = 'steps' in given ? given.steps : null
  const stepOf = (value: number) => {
    const found = steps?.find((step) => step.value === value)
    if (steps && !found) throw new Error(`no step for ${value}`)
    return found
  }
  const digits = 'axis' in given ? given.axis.digits ?? 0 : 0
  const unit = 'axis' in given ? given.axis.unit : ''
  const print = (value: number) => stepOf(value)?.name ?? `${written(value, digits)}${unit}`
  const changed = (line: SlopeLine) => `${change(line.to - line.from, digits)}${unit}`
  const roleOf = (line: SlopeLine) => line.role ?? stepOf(line.to)?.role ?? 'context'
  // A step such as "Error" is no amount, so nothing can be taken from it: with `steps` there is no {difference}.
  const slotsOf = (line: SlopeLine) => ({ task: taskName(line.task), from: print(line.from), to: print(line.to), ...(steps ? {} : { difference: changed(line) }) })
  const pairs = steps ? steps.flatMap((a) => steps.map((b) => [a.name, b.name, lines.filter((line) => line.from === a.value && line.to === b.value).length] as const)).filter(([, , count]) => count > 0) : []
  const base = {
    legend: given.legend?.map((item) => ({ shape: 'line' as const, ...item, role: item.role && thin(item.role) })),
    total: steps ? lines.length : undefined,
    table: { head: tableHead, rows: steps ? pairs : [...lines].sort((a, b) => (b.to - b.from) - (a.to - a.from)).map((line) => [taskName(line.task), print(line.from), print(line.to), changed(line)]) },
  }
  /** The names of the two sides in lines, and how many lines they take. */
  const headsOf = (x0: number, x1: number, width: number) => {
    const room = (x1 - x0) / 2 + (width - x1) * 0.4 - 8
    const sides = [from, to].map((side) => ({ name: wrap(side.name, room, STRONG, true), note: side.note ? wrap(side.note, room, TICK, true) : [] }))
    return { sides, lines: max(sides, ({ name, note }) => name.length + note.length) ?? 1 }
  }
  /** What both ways share: curves between two sides, each with its dot, and the names of the sides over them. */
  const drawingOf = ({ width, height, top, x0, x1, heads, ends, level, dot, back, front }: {
    width: number; height: number; top: number; x0: number; x1: number
    heads: ReturnType<typeof headsOf>['sides']
    ends: readonly { line: SlopeLine; y0: number; y1: number }[]
    /** How far a line runs level before it bends. */
    level: number
    dot: number
    back: JSX.Element
    front: JSX.Element
  }): Drawing => {
    const middle = (x0 + x1) / 2
    const curve = (y0: number, y1: number) => (level ? `M${px(x0)} ${px(y0)}h${level}C${px(middle)} ${px(y0)} ${px(middle)} ${px(y1)} ${px(x1 - level)} ${px(y1)}h${level}` : `M${px(x0)} ${px(y0)}L${px(x1)} ${px(y1)}`)
    const order = [...ends].sort((a, b) => a.y1 - b.y1 || a.y0 - b.y0)
    const marks: Mark[] = order.map(({ line, y0, y1 }, row) => ({ x: x1, y: y1, r: dot, row, value: say(mark.value, slotsOf(line)), name: say(mark.name, slotsOf(line)), trace: curve(y0, y1), wide: 3 }))
    const share = (x: number) => { const t = Math.max(0, Math.min(1, (x - x0 - level) / (x1 - x0 - 2 * level))); return level ? bend(t) : t }
    const layers = [...ends].sort((a, b) => Number(roleOf(b.line) === 'context') - Number(roleOf(a.line) === 'context') || Number(Boolean(a.line.name)) - Number(Boolean(b.line.name)))
    const rightHalf = (max([...heads[1].name.map((one) => textWidth(one, STRONG)), ...heads[1].note.map((one) => textWidth(one, TICK))]) ?? 0) / 2
    const atRight = x1 + rightHalf > width ? { x: width, anchor: 'end' as const } : { x: x1, anchor: 'middle' as const }
    return {
      height,
      marks,
      find: nearestOf(order.map(({ y0, y1 }) => (x, y) => (x < x0 - 6 || x > x1 + 30 ? Infinity : Math.max(0, Math.abs(y - y0 - (y1 - y0) * share(x)) - 1.5)))),
      draw: () => (
        <>
          {back}
          {heads.map(({ name, note }, side) => {
            const { x, anchor } = side ? atRight : { x: Math.max(0, steps ? x0 - textWidth(name[0], STRONG) / 2 : x0 - 4), anchor: 'start' as const }
            const first = top - 14 - (name.length + note.length - 1) * 15
            return <g key={side}><Words x={x} y={first} anchor={anchor} words={name} className={STRONG} />{note.length > 0 && <Words x={x} y={first + name.length * 15} anchor={anchor} words={note} className={TICK} />}</g>
          })}
          {layers.map(({ line, y0, y1 }) => (
            <g key={line.task} data-count={steps ? 1 : undefined}>
              <path d={curve(y0, y1)} fill="none" stroke={paint(thin(roleOf(line)))} strokeWidth={line.name ? 3 : steps ? 1.6 : 2} />
              <circle cx={px(x0)} cy={px(y0)} r={dot} fill={paint(thin(stepOf(line.from)?.role ?? roleOf(line)))} {...(steps ? {} : { strokeWidth: 1.5, className: 'stroke-dash-page' })} />
              <circle cx={px(x1)} cy={px(y1)} r={dot} fill={paint(thin(stepOf(line.to)?.role ?? roleOf(line)))} {...(steps ? {} : { strokeWidth: 1.5, className: 'stroke-dash-page' })} />
            </g>
          ))}
          {front}
        </>
      ),
    }
  }

  if ('steps' in given) {
    const rank = (value: number) => given.steps.findIndex((step) => step.value === value)
    const used = given.steps.map((step) => ({
      step,
      left: lines.filter((line) => line.from === step.value).sort((a, b) => rank(a.to) - rank(b.to) || a.task - b.task),
      right: lines.filter((line) => line.to === step.value).sort((a, b) => rank(a.from) - rank(b.from) || a.task - b.task),
    })).filter(({ left, right }) => left.length + right.length > 0)
    return {
      ...base,
      layout: (width) => {
        const phone = width < PHONE
        const slot = 5.4
        const most = width * (phone ? 0.18 : 0.2)
        // 'Score 4 · 29 tasks' on one line, or on two where that is too wide.
        const labelOf = (name: string, count: number) => { const whole = `${name} · ${given.count(count)}`; return textWidth(whole, STRONG) <= most ? [whole] : [...wrap(name, most, STRONG, true), given.count(count)] }
        const levels = used.map(({ step, left, right }) => ({ step, left, right, labels: [left, right].map((own) => (own.length ? labelOf(step.name, own.length) : [])) }))
        const side = Math.ceil((max(levels.flatMap(({ labels }) => labels.flat()), (one) => textWidth(one, STRONG)) ?? 0) + 15)
        const lineName = given.line ? wrap(given.line.name, side - 6, TICK, true) : []
        const [x0, x1] = [side, width - side]
        const { sides: heads, lines: headLines } = headsOf(x0, x1, width)
        const headTall = 11 + 15 * headLines
        let y = headTall
        let ruleAt = 0
        const placed = levels.map((level) => {
          if (given.line && !ruleAt && rank(level.step.value) > rank(given.line.under)) {
            // The name of the line stands over it in the margin, under the label of the step above.
            ruleAt = y + lineName.length * 13 + 1
            y = ruleAt + 12
          }
          const tall = Math.max(Math.max(level.left.length, level.right.length) * slot, (max(level.labels, (one) => one.length) ?? 0) * 14)
          const middle = y + tall / 2
          y += tall + 12
          return { ...level, middle }
        })
        const at = (own: readonly SlopeLine[], line: SlopeLine, middle: number) => middle + (own.indexOf(line) - (own.length - 1) / 2) * slot
        const ends = lines.map((line) => {
          const [a, b] = [placed.find(({ step }) => step.value === line.from)!, placed.find(({ step }) => step.value === line.to)!]
          return { line, y0: at(a.left, line, a.middle), y1: at(b.right, line, b.middle) }
        })
        return drawingOf({
          width, height: Math.ceil(y - 4), top: headTall, x0, x1, heads, ends, level: phone ? 6 : 16, dot: 2.4,
          back: <>{ruleAt > 0 && <line x1={0} x2={width} y1={px(ruleAt)} y2={px(ruleAt)} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />}</>,
          front: (
            <>
              {ruleAt > 0 && <Words x={0} y={ruleAt - 5 - (lineName.length - 1) * 13} words={lineName} pitch={13} className={TICK} />}
              {placed.map(({ step, left, right, labels, middle }) => [left, right].map((own, end) => own.length > 0 && (
                <Words key={`${step.value}${end}`} x={end ? x1 + 9 : x0 - 9} y={middle + 4 - (labels[end].length - 1) * 7} pitch={14} anchor={end ? 'start' : 'end'} words={labels[end]} className={own.length * 5 >= lines.length ? STRONG : TEXT} />
              )))}
            </>
          ),
        })
      },
    }
  }

  const { axis, average } = given
  return {
    ...base,
    layout: (width) => {
      const phone = width < PHONE
      const x0 = Math.ceil((max(axis.ticks, (tick) => textWidth(`${tick}${axis.unit}`, TICK)) ?? 0) + 14)
      const named = [...lines.filter((line) => line.name).map((line) => ({ name: line.name ?? '', at: line.to, strong: true })), ...(average ? [{ name: average.name, at: average.to, strong: false }] : [])]
      const longest = max(named, (one) => textWidth(one.name, STRONG)) ?? 0
      const word = max(named, (one) => widestWord(one.name, STRONG)) ?? 0
      const x1 = Math.floor(width - Math.max(word + 14, Math.min(longest + 14, width * (phone ? 0.34 : 0.3)), 24))
      const { sides: heads, lines: headLines } = headsOf(x0, x1, width)
      const top = 19 + 15 * headLines
      const height = top + (phone ? 281 : 301)
      const y = scaleLinear().domain([...axis.domain]).range([height - 10, top])
      const labels = named.map((one) => ({ ...one, words: wrap(one.name, width - x1 - 12, one.strong ? STRONG : TEXT, true) }))
      const places = spread(labels.map((one) => ({ at: y(one.at), size: one.words.length * 15 + 2 })), top - 8, height)
      return drawingOf({
        width, height, top, x0, x1, heads, level: 0, dot: 4,
        ends: lines.map((line) => ({ line, y0: y(line.from), y1: y(line.to) })),
        back: (
          <g>
            {axis.ticks.map((tick) => (
              <g key={tick}>
                <line x1={x0} x2={x1} y1={px(y(tick))} y2={px(y(tick))} className="stroke-dash-border" />
                <text x={x0 - 8} y={px(y(tick) + 4)} textAnchor="end" className={TICK}>{`${tick}${axis.unit}`}</text>
              </g>
            ))}
          </g>
        ),
        front: (
          <>
            {average && <path d={`M${x0} ${px(y(average.from))}L${x1} ${px(y(average.to))}`} strokeWidth="2" strokeDasharray="6 4" className="stroke-dash-heading" />}
            {labels.map((one, index) => <Words key={index} x={x1 + 10} y={places[index] - (one.words.length * 15) / 2 + 12} words={one.words} className={one.strong ? STRONG : TEXT} />)}
          </>
        ),
      })
    },
  }
}

/** How far a curve has come up, 0 to 1, at the share `t` of its way across. Near enough to find a line under a finger. */
const bend = (t: number) => t * t * (3 - 2 * t)
