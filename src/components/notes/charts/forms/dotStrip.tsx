import { max, min, sum } from 'd3-array'
import { scaleLinear, scaleLog } from 'd3-scale'
import { area, curveBasis } from 'd3-shape'
import { PHONE, paint, say, written, type ChartView, type LegendItem, type Mark, type Role, type State } from '../view'
import { Labels, placeLabels } from './labels'
import { Diamond, Dot, discs, legendOf } from './looks'
import { Lines, STRONG, TEXT, TICK, bandNames, headOf, textWidth, wrap, type MarkText, type MoreSlots, type TextLine } from './parts'

/*
 * Every value of a group as a dot on one line, one line for each group.
 *
 *   dotStrip({
 *     rows: [{ name: '9', role: 'success', values: [[task, 83], …], middle: 83, end: '83', lane: [task, …] }, …],
 *     domain: [0, 100], pack: 'around', middle: text.middle, lane: { name: 'Not graded', mark: { value: 'Not graded', name: '{task}' } },
 *     axis: 'Grade (out of 100)', taskName, mark: { value: '{value}', name: '{row} · {task}' }, tableHead: [...],
 *   })
 *
 * pack      'around' a centre line, for many groups; 'up' from a line (default), for one to three.
 * doubling  each step of the axis is twice the one before: for times from seconds to minutes. Give the `ticks` then.
 * middle    'up': a small triangle under the line, with its number. 'around': an upright bar behind the dots, named in the legend.
 * average   an open diamond, named in the legend. Only with 'around'.
 * lane      a place left of the axis for tasks without a value, as hollow dots.
 * chosen    dots that stand out, some of them with a name on a short line.
 * split     a dashed line at one value, with words on both sides of it in each row (`sides`).
 * roleOf    the colour of a dot by its value, such as longer and shorter than before.
 * keys      what the colours of the dots mean, for the legend. A third number in `values` is the place of the dot's
 *           state in it, where that does not go by its value: passed, not passed, no grade (hollow).
 * cloud     a smoothed outline behind the dots. Only for values that can lie anywhere: whole scores are refused.
 *
 * A value outside the domain is not drawn, but counted in words at the end of its row (`outside`) and in the table.
 * With one row and no `name`, nothing stands over the dots but the `sides`.
 */
export function dotStrip({ rows, domain, unit = '', print = (value) => `${written(value)}${unit}`, doubling = false, ticks, axis, pack = 'up', middle, average, lane, chosen = [], split, roleOf, outside, cloud = false, bands, joint, keys = [], taskName, mark, slots, tableHead }: {
  rows: readonly {
    name: string
    role: Role
    /** [task, value], or [task, value, place in `keys`] */
    values: readonly (readonly number[])[]
    middle?: number
    average?: number
    /** Under the name, or at the right of it: 'average 144 s'. */
    note?: string
    /** At the right end of the row. */
    end?: string
    /** Tasks without a value. */
    lane?: readonly number[]
    /** The words left and right of `split`. */
    sides?: readonly [string, string]
  }[]
  domain: readonly number[]
  unit?: string
  /** How a value is written, where a unit after it is not enough: 854.4 is '14 min 14 s'. */
  print?: (value: number) => string
  doubling?: boolean
  /** The places the axis names. Left out: round numbers with the unit. */
  ticks?: readonly { at: number; name: string }[]
  /** What the axis is. */
  axis?: string
  pack?: 'up' | 'around'
  /** What the middle value is called. */
  middle?: string
  average?: string
  /** What the lane is called in the legend and the table, and what one of its dots says: {row} {task}. */
  lane?: { name: string; mark: MarkText }
  /** `role` is its colour, if that is another one. */
  chosen?: readonly { task: number; name?: string; role?: Role }[]
  split?: number
  roleOf?: (value: number, row: number) => Role
  /** For values outside the domain: '{count} off the chart'. Without it the test says that dots are missing. */
  outside?: string
  cloud?: boolean
  /** For a table by value: the bounds between its lines. Left out: ten equal ones. */
  bands?: readonly number[]
  /** What stands between the two bounds of a band, where one of them has a minus sign. */
  joint?: string
  /** What the colours of the dots mean, for the legend. */
  keys?: readonly State[]
  taskName: (task: number) => string
  /** {row} {value} {task}, and what `slots` gives */
  mark: MarkText
  slots?: MoreSlots
  /**
   * Up to three rows: the value, then the rows; the last line is the middle value.
   * More rows: the row, how many tasks it has, then those of these there are: the lane, the average, the middle value; then the lowest and the highest.
   */
  tableHead: readonly string[]
}): ChartView {
  const within = (value: number) => value >= domain[0] && value <= domain[1]
  if (cloud && rows.every((row) => row.values.every(([, value]) => Number.isInteger(value)))) throw new Error('whole scores are not smoothed: no value lies between them')
  const bounds = [domain[0], ...(bands ?? Array.from({ length: 9 }, (_, index) => domain[0] + ((index + 1) * (domain[1] - domain[0])) / 10)), domain[1]]
  const away = rows.map((row) => row.values.filter(([, value]) => !within(value)).length)
  const span = (index: number) => rows.map((row) => row.values.filter(([, value]) => within(value) && value >= bounds[index] && (index === bounds.length - 2 || value < bounds[index + 1])).length)
  /** A line of the table for the values that lie outside the drawing, if there are any. */
  const beyond = (name: string, holds: (value: number) => boolean) => {
    const counts = rows.map((row) => row.values.filter(([, value]) => holds(value)).length)
    return sum(counts) ? [[name, ...counts]] : []
  }
  const byValue = () => [
    ...(lane ? [[lane.name, ...rows.map((row) => row.lane?.length ?? 0)]] : []),
    ...beyond(`< ${written(domain[0])}${unit}`, (value) => value < domain[0]),
    ...bandNames(bounds, rows.flatMap((row) => row.values.map(([, value]) => value)), unit, joint).map((name, index) => [name, ...span(index)]),
    ...beyond(`> ${written(domain[1])}${unit}`, (value) => value > domain[1]),
    ...(middle ? [[middle, ...rows.map((row) => (row.middle === undefined ? null : print(row.middle)))]] : []),
  ]
  const byRow = () => rows.map((row) => {
    const values = row.values.map(([, value]) => value)
    return [row.name, row.values.length, ...(lane ? [row.lane?.length ?? 0] : []), ...(average ? [row.average === undefined ? null : print(row.average)] : []), ...(middle ? [row.middle === undefined ? null : print(row.middle)] : []), ...[min(values), max(values)].map((value) => (value === undefined ? null : print(value)))]
  })
  const around = pack === 'around'
  const legend: LegendItem[] = [
    ...legendOf(keys, 'dot'),
    ...(lane ? [{ role: 'none' as const, name: lane.name, shape: 'dot' as const }] : []),
    ...(around && middle ? [{ name: middle, shape: 'tick' as const }] : []),
    ...(around && average ? [{ name: average, shape: 'diamond' as const }] : []),
  ]
  return {
    legend,
    total: sum(rows, (row) => row.values.length + (row.lane?.length ?? 0)),
    table: { head: tableHead, rows: rows.length > 3 ? byRow() : byValue() },
    layout: (width) => {
      const phone = width < PHONE
      const crowded = (max(rows, (row) => row.values.length) ?? 0) > 100
      const r = around ? (phone ? (crowded ? 2.5 : 3) : 3.6) : phone ? 2 : 2.7
      const texts: TextLine[] = []

      // ── Across: the names, the lane, the axis, the ends ──
      const nameRoom = max(rows, (row) => Math.max(textWidth(row.name, STRONG), row.note ? textWidth(row.note, TICK) : 0)) ?? 0
      const beside = around && nameRoom <= width * (phone ? 0.17 : 0.34)
      const endRoom = beside ? max(rows, (row) => (row.end ? textWidth(row.end, STRONG) + 12 : 0)) ?? 0 : 0
      const inLane = Math.min(phone ? 3 : 4, max(rows, (row) => row.lane?.length ?? 0) ?? 0)
      const pitch = 2 * r + 1.6
      const start = (beside && nameRoom ? nameRoom + (phone ? 10 : 16) : 0) + (inLane ? inLane * pitch + 12 : 0)
      const x = (doubling ? scaleLog().base(2) : scaleLinear()).domain([...domain]).range([start + r + 1, width - endRoom - r - 1])

      // ── Down: row by row ──
      let y = 0
      const names = ticks ?? (doubling ? [] : scaleLinear().domain([...domain]).ticks(5).map((at) => ({ at, name: print(at) })))
      const axisAt = (at: number) => {
        const all = names.map(({ at: value, name }) => { const half = textWidth(name, TICK) / 2; return { name, half, place: Math.max(half, Math.min(width - half, x(value))) } })
        // Where not all of them fit, every second one stands, counted from the last.
        const fitting = [1, 2, 3].map((step) => all.filter((_, index) => (all.length - 1 - index) % step === 0)).find((some) => some.every((one, index) => !index || one.place - one.half >= some[index - 1].place + some[index - 1].half + 3)) ?? []
        for (const { name, half, place } of fitting) {
          // At the edges a name is held by its end, so that it stays inside in any font.
          const anchor = place <= half ? 'start' as const : place >= width - half ? 'end' as const : 'middle' as const
          texts.push({ x: anchor === 'start' ? 0 : anchor === 'end' ? width : place, y: at, text: name, className: TICK, anchor })
        }
      }
      if (rows.length > 5) { axisAt(y + 10); y += 18 }
      const plots = rows.map((row, index) => {
        const dots = packed(row.values.filter(([, value]) => within(value)).map(([task, value, state]) => ({ task, value, state, x: x(value), r: chosen.some((one) => one.task === task) ? r + 1 : r })), around)
        const empty = (row.lane ?? []).map((task, place) => {
          const lines = Math.ceil((row.lane?.length ?? 0) / inLane)
          const line = Math.floor(place / inLane)
          return { task, x: start - 12 - (place % inLane) * pitch, y: around ? (line - (lines - 1) / 2) * pitch : -r - line * pitch, r }
        })
        const [bar, mean] = [row.middle, row.average].map((value) => (value === undefined ? undefined : x(value)))
        const boxes = [...dots, ...empty].map((dot) => ({ x0: dot.x - dot.r, x1: dot.x + dot.r, y0: dot.y - dot.r, y1: dot.y + dot.r }))
        // The bar stands behind the dots and reaches beyond those that cover it, so that it is seen and none of them is lost.
        const reach = bar === undefined ? 0 : Math.max(9, (max(dots, (dot) => (Math.abs(dot.x - bar) < dot.r + 1.5 ? Math.abs(dot.y) + dot.r : 0)) ?? 0) + 5)
        if (around && bar !== undefined) boxes.push({ x0: bar - 2, x1: bar + 2, y0: -reach, y1: reach })
        if (around && mean !== undefined) boxes.push({ x0: mean - 6, x1: mean + 6, y0: -6, y1: 6 })
        const labels = placeLabels(
          chosen.flatMap(({ task, name }) => dots.filter((dot) => name && dot.task === task).map((dot) => ({ ...dot, text: name ?? '', sides: around ? ['above' as const, 'below' as const] : ['above' as const] }))),
          { boxes, lines: split === undefined ? [] : [x(split)], left: 0, right: width },
        )
        const all = [...boxes, ...labels]
        const [above, below] = [-(min(all, (box) => box.y0) ?? 0), around ? max(all, (box) => box.y1) ?? 0 : 0]

        // The words over the row.
        if (!beside && (row.name || row.end || row.note)) {
          const head = headOf(row.name, row.end ?? row.note ?? '', width, row.end ? STRONG : TEXT, 18)
          texts.push(...head.lines.map((line) => ({ ...line, y: line.y + y })))
          y += head.height
        }
        const top = y
        if (row.sides && split !== undefined) {
          const at = x(split)
          const [left, right] = [wrap(row.sides[0], at - 7), wrap(row.sides[1], width - at - 7)]
          left.forEach((text, line) => texts.push({ x: at - 7, y: y + 12 + line * 16, text, className: TEXT, anchor: 'end' }))
          right.forEach((text, line) => texts.push({ x: at + 7, y: y + 12 + line * 16, text, className: TEXT }))
          y += Math.max(left.length, right.length) * 16 + 4
        }
        const field = y
        const base = y + above + (beside ? 5 : 3)
        const foot = base + below
        if (beside) {
          texts.push({ x: 0, y: base + (row.note ? -1 : 4), text: row.name, className: STRONG }, ...(row.note ? [{ x: 0, y: base + 13, text: row.note, className: TICK }] : []))
          if (row.end) texts.push({ x: width, y: base + 4, text: row.end, className: STRONG, anchor: 'end' })
        }
        y = Math.max(foot + (beside ? 5 : 3), beside && row.note ? base + 17 : 0)

        // The words under the line of a row that is packed upward.
        const tip = !around && middle && bar !== undefined
        const missing = away[index] && outside ? say(outside, { count: away[index] }) : ''
        if (tip || missing) {
          const [text, note] = [tip ? `${middle} ${print(row.middle ?? 0)}` : '', textWidth(missing, TICK)]
          const own = textWidth(text)
          const right = (bar ?? 0) + 9 + own <= width - (missing ? note + 12 : 0)
          // Where the words would run into those at the end of the row, these go one line down.
          const stays = right || (bar ?? 0) - 9 - own >= 0
          if (tip) {
            texts.push(right ? { x: bar + 9, y: base + 15, text, className: TEXT } : stays ? { x: bar - 9, y: base + 15, text, className: TEXT, anchor: 'end' }
              : { x: Math.max(own / 2, Math.min(width - own / 2, bar)), y: base + 28, text, className: TEXT, anchor: 'middle' })
          }
          const crosses = tip && !right && (bar ?? 0) + 8 > width - note
          if (missing) texts.push({ x: width, y: base + (crosses ? 31 : 15), text: missing, className: TICK, anchor: 'end' })
          y = base + (stays && !crosses ? 20 : 33)
        }
        const end = y
        y += around ? (beside ? 0 : 6) : 12
        return { row, dots, empty, labels, bar, reach, mean, base, foot, top, field, end, tall: max(dots, (dot) => dot.r - dot.y) ?? 0 }
      })
      const floor = plots[plots.length - 1].end
      y = floor + 4
      axisAt(y + 11)
      y += 18
      if (axis) {
        const own = wrap(axis, width, TICK)
        own.forEach((text, index) => {
          const half = textWidth(text, TICK) / 2
          texts.push({ x: beside ? Math.max(half, Math.min(width - half, (x(domain[0]) + x(domain[1])) / 2)) : width, y: y + 11 + index * 14, text, className: TICK, anchor: beside ? 'middle' : 'end' })
        })
        y += own.length * 14 + 2
      }

      const marks: Mark[] = plots.flatMap(({ row, dots, empty, base }, index) => [
        ...[...empty].reverse().map((dot) => {
          const own = { row: row.name, task: taskName(dot.task), ...slots?.(dot.task, index) }
          return { x: dot.x, y: base + dot.y, r, row: index, value: say(lane?.mark.value ?? '', own), name: say(lane?.mark.name ?? '', own) }
        }),
        ...dots.map((dot) => {
          const own = { row: row.name, value: print(dot.value), task: taskName(dot.task), ...slots?.(dot.task, index) }
          return { x: dot.x, y: base + dot.y, r: dot.r, row: index, same: dot.task, value: say(mark.value, own), name: say(mark.name, own) }
        }),
      ])
      // In rows as low as one dash the line is one stroke in each of them, and the gaps between the rows make the dashes.
      const dashes = plots.some(({ top, foot }) => foot - top < 16) ? undefined : '6 4'
      return {
        height: Math.ceil(y),
        marks,
        draw: () => (
          <>
            {around && plots.map(({ field, end }, index) => names.filter(({ at }) => at !== split).map(({ at }) => <line key={`${index} ${at}`} x1={x(at)} x2={x(at)} y1={field} y2={end} className="stroke-dash-border" />))}
            {plots.map(({ row, dots, empty, bar, reach, mean, base, foot, top, tall }, index) => {
              const roles = new Map<Role, typeof dots>()
              const special = dots.filter((dot) => chosen.some((one) => one.task === dot.task))
              const stated = dots.filter((dot) => dot.state !== undefined && !special.includes(dot))
              for (const dot of dots) if (!special.includes(dot) && dot.state === undefined) { const role = roleOf?.(dot.value, index) ?? row.role; roles.set(role, [...(roles.get(role) ?? []), dot]) }
              const density = cloud ? densityOf(row.values.map(([, value]) => x(value)), [x(domain[0]), x(domain[1])], away[index] === 0) : []
              const rise = scaleLinear().domain([0, max(density, ([, d]) => d) ?? 1]).range([0, tall])
              return (
                <g key={index}>
                  {split !== undefined && <line x1={x(split)} x2={x(split)} y1={top} y2={foot} strokeWidth="1.5" strokeDasharray={dashes} className="stroke-dash-text-secondary" />}
                  {cloud && <path d={area<number[]>().x(([at]) => at).y0(base).y1(([, d]) => base - rise(d)).curve(curveBasis)(density) ?? undefined} fill={paint(row.role)} fillOpacity="0.18" />}
                  {!around && <line x1={0} x2={width} y1={base + 0.5} y2={base + 0.5} className="stroke-dash-border-active" />}
                  {around && bar !== undefined && <path d={`M${bar.toFixed(1)} ${(base - reach).toFixed(1)}v${(2 * reach).toFixed(1)}`} fill="none" strokeWidth="2" className="stroke-dash-heading" />}
                  <g data-count={dots.length}>
                    {[...roles].map(([role, own]) => <path key={role} d={discs(own.map((dot) => ({ x: dot.x, y: base + dot.y })), Number((r - 0.3).toFixed(1)))} fill={paint(role)} />)}
                    {stated.map((dot) => <Dot key={dot.task} state={keys[dot.state as number]} x={dot.x} y={base + dot.y} r={r - 0.3} />)}
                    {special.map((dot) => <circle key={dot.task} cx={dot.x.toFixed(1)} cy={(base + dot.y).toFixed(1)} r={dot.r} fill={paint(chosen.find((one) => one.task === dot.task)?.role ?? roleOf?.(dot.value, index) ?? row.role)} />)}
                  </g>
                  {empty.length > 0 && <g data-count={empty.length}>{empty.map((dot) => <Dot key={dot.task} state={{ role: 'none' }} x={dot.x} y={base + dot.y} r={r} />)}</g>}
                  {/* The values outside are drawn as a number, so they count as drawn. */}
                  {away[index] > 0 && outside && <g data-count={away[index]} />}
                  {around && mean !== undefined && <Diamond x={mean} y={base} />}
                  {!around && middle && bar !== undefined && <path d={`M${bar.toFixed(1)} ${base + 4}l5 8h-10z`} className="fill-dash-heading" />}
                </g>
              )
            })}
            {plots.map(({ labels, base }, index) => <Labels key={index} labels={labels} down={base} />)}
            <Lines lines={texts} />
          </>
        ),
      }
    },
  }
}


/** Dots on one line that touch no other: each takes the free place nearest to the line. The order is fixed, so the picture is too. */
function packed<Item extends { task: number; value: number; x: number; r: number }>(items: readonly Item[], around: boolean): (Item & { y: number })[] {
  const placed: (Item & { y: number })[] = []
  // Larger dots come first, so that they stand on the line itself.
  for (const item of [...items].sort((a, b) => b.r - a.r || a.value - b.value || a.task - b.task)) {
    const near = placed.filter((dot) => Math.abs(dot.x - item.x) < dot.r + item.r)
    const free = (y: number) => near.every((dot) => Math.hypot(dot.x - item.x, dot.y - y) >= dot.r + item.r - 0.01)
    const floor = around ? 0 : -item.r
    const places = [floor, ...near.flatMap((dot) => { const rise = Math.sqrt(Math.max(0, (dot.r + item.r) ** 2 - (dot.x - item.x) ** 2)); return around ? [dot.y - rise, dot.y + rise] : [dot.y - rise] })]
      .filter((y) => around || y <= floor + 0.01).sort((a, b) => Math.abs(a) - Math.abs(b) || a - b)
    placed.push({ ...item, y: places.find(free) ?? floor })
  }
  return placed.sort((a, b) => a.value - b.value || a.task - b.task)
}

/** A smoothed count along the axis. Where every value lies inside, it ends where the values can end, so it never promises a score over 100. */
function densityOf(values: readonly number[], [low, high]: readonly [number, number], closed: boolean): number[][] {
  const band = (high - low) / 16
  const kernel = (u: number) => (Math.abs(u) <= 1 ? 0.75 * (1 - u * u) : 0)
  return Array.from({ length: 81 }, (_, index) => {
    const at = low + (index * (high - low)) / 80
    // What would spill over an end is folded back.
    return [at, sum(values, (value) => kernel((at - value) / band) + (closed ? kernel((at - (2 * low - value)) / band) + kernel((at - (2 * high - value)) / band) : 0))]
  })
}
