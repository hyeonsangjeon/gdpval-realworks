import { max, min } from 'd3-array'
import { scaleLinear } from 'd3-scale'
import { PHONE, paint, say, written, type ChartView, type Mark, type Role } from '../view'
import { thin } from './looks'
import { STRONG, TEXT, TICK, Words, held, px, spread, textWidth, wrap, type MarkText } from './parts'

/*
 * Values that follow one another, each joined to the next. For runs that are
 * separate experiments use overTime: it joins nothing.
 *
 * Over a few named places, with facts about each place under it:
 *
 *   lines({
 *     places: ['Short', 'Long, first run', 'Long, second run', 'Revised'],
 *     lines: [{ name: '68 tasks due as a PDF', role: 'a', points: [[0, 8.8], [1, 41.2], …], labels: ['6', '28', '30', '12'], strong: true }, …],
 *     y: { domain: [0, 50], ticks: [0, 10, 20, 30, 40, 50], unit: '%' },
 *     band: { from: 1, to: 2 },                       // a ground behind these places, through the facts too
 *     facts: [{ name: 'Asked for LibreOffice', yes: [false, true, true, true] }, …],     // filled = yes, hollow = no
 *     mark: { value: '{x}', name: '{all}', each: '{line}: {label} ({y})' }, tableHead: ['Instructions', 'Due as a PDF', 'The others'],
 *   })
 *
 * Over an amount, with limits:
 *
 *   lines({
 *     x: { domain: [0, 380], ticks: [[0, '0'], [60, '1 h'], …], name: 'Time for one attempt at each task, added up' },
 *     lines: [{ name: 'July', role: 'b', points: [[1.0, 1], …], end: ['July', 'exp026', '361 min'] }, …],
 *     limits: [{ at: 290, name: '290 min: stops itself' }, …], band: { from: 290, to: 380 },
 *     notes: [{ at: [105, 60], text: '5 film-editing tasks: 28 min' }],
 *     y: { domain: [0, 220], ticks: [0, 55, 110, 165, 220] }, stops: [10, 20, …], stopName: (x) => say(marks.minutes, { x }),
 *     mark: { value: '{x}', name: '{all}', each: '{line}: {y}' }, tableHead: ['Time', 'exp008', …],
 *   })
 *
 * - `labels` are printed at the points of a line: over the higher line, under
 *   the lower. With `end` a line is named over the plot, above its last point,
 *   one entry to a line of text and the last one bold; else it is in the legend.
 * - A limit is named at the foot of the plot, left of its line. A note stands
 *   right of and under its place, so choose one with room there.
 * - A reader stops at each place, or at each of `stops`, and gets the value of
 *   every line there: that of its last point up to the stop.
 * - Table: one row for each stop, one column for each line. For another one give
 *   the chart's own: `{ ...lines({…}), table: {…} }`.
 */

export interface Line {
  name: string
  role: Exclude<Role, 'none'>
  /** [x, y]. With `places`, x is the number of the place, from 0. */
  points: readonly (readonly number[])[]
  labels?: readonly string[]
  strong?: boolean
  end?: readonly string[]
}

interface Shared {
  lines: readonly Line[]
  y: { domain: readonly number[]; ticks: readonly number[]; unit?: string; name?: string }
  band?: { from: number; to: number }
  /** {x} {all}: each line as `each` says it, one after the other. In `each`: {line} {y} {label} */
  mark: MarkText & { each: string }
  tableHead: readonly string[]
}
interface Places { places: readonly string[]; facts?: readonly { name: string; yes: readonly boolean[] }[] }
interface Amount {
  x: { domain: readonly number[]; ticks: readonly (readonly [number, string])[]; name?: string }
  limits?: readonly { at: number; name: string }[]
  notes?: readonly { at: readonly [number, number]; text: string }[]
  stops: readonly number[]
  stopName: (x: number) => string
}

export function lines(given: Shared & (Places | Amount)): ChartView {
  const { lines: all, y: up, band, mark, tableHead } = given
  const places = 'places' in given ? given.places : null
  const stops = 'places' in given ? given.places.map((_, index) => index) : given.stops
  const nameOf = (stop: number) => ('places' in given ? given.places[stop] : given.stopName(stop))
  /** The last point of a line up to a stop. A line of named places has to have a point there. */
  const at = (line: Line, stop: number) => {
    let found = -1
    line.points.forEach(([x], index) => { if (places ? x === stop : x <= stop) found = index })
    return found
  }
  const print = (value: number) => `${written(value)}${up.unit ?? ''}`
  const valueAt = (line: Line, stop: number) => { const index = at(line, stop); return index < 0 ? null : print(line.points[index][1]) }
  const inLegend = all.filter((line) => !line.end)
  return {
    legend: inLegend.length ? inLegend.map(({ name, role }) => ({ name, role: thin(role), shape: 'line' as const })) : undefined,
    table: { head: tableHead, rows: stops.map((stop) => [nameOf(stop), ...all.map((line) => valueAt(line, stop))]) },
    layout: (width) => {
      const phone = width < PHONE
      const facts = 'places' in given ? given.facts ?? [] : []
      const amount = 'x' in given ? given : null
      const tickRoom = Math.ceil((max(up.ticks, (tick) => textWidth(print(tick), TICK)) ?? 0) + 13)
      // On a wide screen the facts are named left of their dots, so the plot starts where the longest name ends.
      const factRoom = phone ? 0 : max(facts, (fact) => textWidth(fact.name)) ?? 0
      const left = Math.max(tickRoom, Math.ceil(factRoom) + 12)
      const right = amount ? 14 : 2
      const plotTall = phone ? 226 : 240

      const x = amount ? scaleLinear().domain([...amount.x.domain]).range([left, width - right]) : null
      const stepWide = (width - left - right) / (places?.length ?? 1)
      const across = (value: number) => (x ? x(value) : left + (value + 0.5) * stepWide)

      // The names over the ends of the lines. Lines that end close together push their names apart.
      const ended = all.filter((line) => line.end)
      const shape = (joined: boolean) => ended.map(({ end = [] }) => (joined && end.length > 2 ? [end.slice(0, -1).join(' '), end[end.length - 1]] : [...end]))
      const wideOf = (words: readonly string[]) => (max(words, (one) => textWidth(one, STRONG)) ?? 0) + 8
      const fits = (words: string[][]) => words.reduce((sum, one) => sum + wideOf(one), 0) <= (width - left) * 0.8
      const ends = shape(!phone && fits(shape(true)))
      const lastOf = (line: Line) => line.points[line.points.length - 1]
      const endAt = spread(ended.map((line, index) => ({ at: across(lastOf(line)[0]), size: wideOf(ends[index]) })), 0, width)
      const endTall = (max(ends, (one) => one.length) ?? 0) * 14
      const top = endTall + 12 + (up.name ? 18 : 0)
      const floor = top + plotTall
      const y = scaleLinear().domain([...up.domain]).range([floor, top + (all.some((line) => line.labels) ? 12 : 0)])

      const xName = amount?.x.name ? wrap(amount.x.name, width, TICK) : []
      const names = places?.map((name) => wrap(name, stepWide - 6, TEXT, true)) ?? []
      const namesTall = places ? (max(names, (one) => one.length) ?? 1) * 14 : 16 + xName.length * 15 + (xName.length ? 1 : 0)
      const factTall = phone ? 38 : 22
      const factsFrom = floor + 8 + namesTall + (facts.length ? 6 : 0)
      const factY = (index: number) => factsFrom + index * factTall + (phone ? 28 : 11)
      const height = Math.ceil(factsFrom + facts.length * factTall + 4)

      const ys = (stop: number) => all.flatMap((line) => { const index = at(line, stop); return index < 0 ? [] : [y(line.points[index][1])] })
      const marks: Mark[] = stops.map((stop) => {
        const here = ys(stop)
        const [high, low] = [min(here) ?? floor, max(here) ?? floor]
        const each = all.flatMap((line) => { const index = at(line, stop); return index < 0 ? [] : [say(mark.each, { line: line.name, y: print(line.points[index][1]), label: line.labels?.[index] ?? '' })] })
        const slots = { x: nameOf(stop), all: each.join(', ') }
        const half = places ? 6 : 0
        return { x: across(stop) - half, y: high - 6, w: 2 * half, h: low - high + 12, value: say(mark.value, slots), name: say(mark.name, slots) }
      })
      const limits = amount?.limits ?? []
      // Over places: the label of the higher line stands over its point, that of the lower one under it.
      const higher = (line: Line, index: number) => all.every((other) => other === line || (other.points.find(([px0]) => px0 === line.points[index][0])?.[1] ?? -Infinity) <= line.points[index][1])
      const [bandFrom, bandTo] = band ? (places ? [left + band.from * stepWide, left + (band.to + 1) * stepWide] : [across(band.from), across(band.to)]) : [0, 0]

      return {
        height,
        marks,
        find: (at0) => marks.reduce((best, one, index) => (Math.abs(one.x + (one.w ?? 0) / 2 - at0) < Math.abs(marks[best].x + (marks[best].w ?? 0) / 2 - at0) ? index : best), 0),
        draw: () => (
          <>
            <g data-back>
              {band && <rect x={px(bandFrom)} y={top - 4} width={px(bandTo - bandFrom)} height={px((places ? height : floor) - top + 4)} rx={places ? 4 : 0} fill={paint('context')} fillOpacity="0.2" />}
              {up.ticks.map((tick) => <line key={tick} x1={left} x2={width - right} y1={px(y(tick))} y2={px(y(tick))} className={tick === up.domain[0] ? 'stroke-dash-border-active' : 'stroke-dash-border'} />)}
            </g>
            {up.ticks.map((tick) => <text key={tick} x={left - 8} y={px(y(tick) + 4)} textAnchor="end" className={TICK}>{print(tick)}</text>)}
            {up.name && <text x={0} y={11} className={TICK}>{up.name}</text>}
            {limits.map((limit) => <line key={limit.at} x1={px(across(limit.at))} x2={px(across(limit.at))} y1={top - 4} y2={floor} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />)}
            {limits.map((limit, index) => {
              // Between the limit before it and its own line.
              const room = across(limit.at) - (index ? across(limits[index - 1].at) : left + (across(limit.at) - left) * 0.2) - 9
              const words = wrap(limit.name, room, TICK, true)
              return <Words key={limit.at} x={across(limit.at) - 5} y={floor - 7 - (words.length - 1) * 13} anchor="end" pitch={13} words={words} className={TICK} />
            })}
            {/* Gray under the lines the chart is about. */}
            {[...all].sort((a, b) => Number(b.role === 'context') - Number(a.role === 'context')).map((line) => (
              <g key={line.name}>
                <path d={line.points.map(([a, b], index) => `${index ? 'L' : 'M'}${px(across(a))} ${px(y(b))}`).join('')} fill="none" stroke={paint(thin(line.role))} strokeWidth="2" strokeLinejoin="round" />
                {(line.points.length <= 12 ? line.points : [lastOf(line)]).map(([a, b]) => <circle key={a} cx={px(across(a))} cy={px(y(b))} r="4.5" fill={paint(thin(line.role))} strokeWidth="1.5" className="stroke-dash-page" />)}
              </g>
            ))}
            {all.flatMap((line) => (line.labels ?? []).map((label, index) => {
              const [a, b] = line.points[index]
              // A line that comes down steeply would run through a number over its end: the number then stands right of it.
              const steep = higher(line, index) && index > 0 && y(b) - y(line.points[index - 1][1]) > across(a) - across(line.points[index - 1][0])
              return <text key={line.name + a} x={px(across(a) + (steep ? 3 : 0))} y={px(y(b) + (higher(line, index) ? -10 : 19))} textAnchor={steep ? 'start' : 'middle'} className={line.strong ? STRONG : TEXT}>{label}</text>
            }))}
            {ended.map((line, index) => (
              <text key={line.name} textAnchor="middle" className={TEXT}>
                {ends[index].map((words, row) => <tspan key={row} x={px(endAt[index])} y={top - 14 - (ends[index].length - 1 - row) * 14} className={row === ends[index].length - 1 ? 'fill-dash-heading font-semibold' : undefined}>{words}</tspan>)}
              </text>
            ))}
            {amount?.notes?.map((note) => {
              const [a, b] = [across(note.at[0]) + 6, y(note.at[1]) + 14]
              const next = limits.find((limit) => limit.at > note.at[0])
              return <Words key={note.text} x={a} y={b} pitch={13} words={wrap(note.text, (next ? across(next.at) : width) - a - 6, TICK, true)} className={TICK} />
            })}
            {places?.map((_, index) => <Words key={index} x={across(index)} y={floor + 19} anchor="middle" pitch={14} words={names[index]} />)}
            {amount?.x.ticks.map(([value, name]) => <text key={value} {...held(across(value), textWidth(name, TICK), width)} y={floor + 16} className={TICK}>{name}</text>)}
            {xName.length > 0 && <Words x={width} y={floor + 33} anchor="end" words={xName} className={TICK} />}
            {facts.map((fact, index) => (
              <g key={fact.name}>
                <text x={0} y={phone ? factY(index) - 14 : factY(index) + 4} className={TEXT}>{fact.name}</text>
                {fact.yes.map((yes, place) => <circle key={place} cx={px(across(place))} cy={factY(index)} r="4.5" strokeWidth="1.5" className={yes ? 'fill-dash-heading stroke-dash-heading' : 'fill-dash-page stroke-dash-text-secondary'} />)}
              </g>
            ))}
          </>
        ),
      }
    },
  }
}
