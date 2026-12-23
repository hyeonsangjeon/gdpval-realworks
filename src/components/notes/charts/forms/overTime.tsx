import { max, min } from 'd3-array'
import { scaleLinear, scalePoint } from 'd3-scale'
import { PHONE, paint, say, written, type ChartView, type LegendItem, type Mark } from '../view'
import { isHollow, lookOf, thin } from './looks'
import { STRONG, TICK, Words, held, px, textWidth, widestWord, wrap, type MarkText, type Part } from './parts'

/*
 * One value, or two, for each run, in the order the runs were made: give them by
 * date. The runs stand at equal steps, because most of them were made within a
 * few days, and no line joins them: they are separate experiments, not one thing
 * that was measured again and again.
 *
 *   overTime({
 *     runs: [{ name: 'exp003', day: 'February 26', kind: 'before' }, …],
 *     kinds: { before: { role: 'context', name: 'No audio tools' }, after: { role: 'a', name: 'Audio tools and listening model' } },
 *     panels: [{ name: 'New track for drums', note: 'Hands in audio', values: [4, 3, 'error', …], means: [{ from: 0, to: 7, value: 4.4, kind: 'before' }] }, …],
 *     domain: [0, 10], ticks: [0, 5, 10], unit: '', line: { at: 5, name: 'Pass mark 5' }, errorName: 'Error',
 *     highlight: { at: 8, name: 'exp011' }, labels: [{ at: 0, name: 'exp003' }, …],
 *     mark: { value: '{value}', name: '{panel}, {run}, {day}' }, tableHead: ['Experiment', 'Date', 'Tools', 'New track for drums', …],
 *   })
 *
 * - One panel: leave `panels` out and give each run its `value`. The lowest and
 *   the highest then carry their number.
 * - A value may be 'error' (a cross in its own lane at the foot) or null
 *   (nothing: the run did not have this task).
 * - Two values a run: `second` in the panel, with `series`, the names of the
 *   two. The first is a dot, the second a square, and a thin line joins them;
 *   the legend says so. Two equal values stand side by side.
 * - The colour is the kind of the run. If the values of one run differ in kind,
 *   such as how each was recorded, give `{ value, kind }` instead of a number.
 *   A kind of role 'none', or with `look: 'outline'`, is a ring.
 * - `highlight` puts an upright ground behind one run through every panel, names
 *   it at the top, and draws its dots in ink.
 * - `breaks`: a change of the rules, as a dashed line before the run `at`, with
 *   the name of what holds after it and, if you like, `before` it.
 * - `line` is a level across every panel, named in the legend. `shade` is a
 *   ground between two levels, such as below the pass mark.
 * - `labels` are the runs named under the axis; without them the first and the
 *   last day. In the order of the list, as many as have room.
 * - Table: run, day, (kind, if the runs have one), then each value.
 */

export type RunValue = number | 'error' | null | { value: number | 'error'; kind: string }
export interface TimePanel {
  name?: string
  note?: string
  values: readonly RunValue[]
  second?: readonly RunValue[]
  /** The mean of some neighbours, as a thin line in the colour of their kind. */
  means?: readonly { from: number; to: number; value: number; kind: string }[]
}

export function overTime({ runs, panels: given, kinds, domain, ticks, unit, series, line, shade, errorName = '', breaks = [], highlight, labels, axis, panelTall, mark, tableHead }: {
  runs: readonly { name: string; day: string; value?: number; kind?: string; note?: string }[]
  panels?: readonly TimePanel[]
  /** The colour and the name of each kind, such as the model. */
  kinds: Readonly<Record<string, Part>>
  domain: readonly number[]
  ticks?: readonly number[]
  unit: string
  series?: readonly [string, string]
  line?: { at: number; name: string }
  shade?: { from: number; to: number }
  /** What the lane of the crosses is called. Needed when there is an error. */
  errorName?: string
  breaks?: readonly { at: number; name: string; before?: string }[]
  highlight?: { at: number; name: string }
  labels?: readonly { at: number; name: string }[]
  axis?: string
  /** The height of the plot of one panel. */
  panelTall?: number
  /** {run} {day} {kind} {value} {second} {secondKind} {panel} {note} */
  mark: MarkText
  tableHead: readonly string[]
}): ChartView {
  if (given?.some((panel) => panel.values.length !== runs.length || (panel.second && panel.second.length !== runs.length))) throw new Error('a panel needs one value for each run')
  const panels: readonly TimePanel[] = given ?? [{ values: runs.map((run) => run.value ?? null) }]
  const print = (value: number | 'error' | null) => (value === null ? '–' : value === 'error' ? errorName : `${written(value)}${unit}`)
  const read = (value: RunValue | undefined, run: number) => (typeof value === 'object' && value !== null ? value : { value: value ?? null, kind: runs[run].kind ?? '' })
  const kinded = runs.some((run) => run.kind !== undefined)
  const cells = panels.map((panel) => runs.map((_, run) => [read(panel.values[run], run), ...(panel.second ? [read(panel.second[run], run)] : [])]))
  const failing = cells.flat(2).some((cell) => cell.value === 'error')
  if (failing && !errorName) throw new Error('an error needs errorName, the name of its lane')
  const legend: readonly LegendItem[] = Object.values(kinds).map((kind) => ({ role: thin(kind.role), name: kind.key ?? kind.name, look: lookOf(kind), shape: series ? 'box' as const : 'dot' as const }))
  return {
    legend: [...(series ? [{ name: series[0], shape: 'dot' as const }, { name: series[1], shape: 'box' as const }] : []), ...legend, ...(line ? [{ name: line.name, shape: 'rule' as const }] : [])],
    table: { head: tableHead, rows: runs.map((run, index) => [run.name, run.day, ...(kinded ? [run.kind ? kinds[run.kind].name : null] : []), ...cells.flatMap((panel) => panel[index].map((cell) => (cell.value === null ? null : print(cell.value))))]) },
    layout: (width) => {
      const phone = width < PHONE
      const several = panels.length > 1
      const steps = ticks ?? scaleLinear().domain([...domain]).ticks(4)
      const left = Math.ceil(Math.max(max(steps, (tick) => textWidth(print(tick), TICK)) ?? 0, failing ? textWidth(errorName, TICK) : 0)) + 12
      const x = scalePoint<number>().domain(runs.map((_, index) => index)).range([left + 12, width - 10])
      const at = (run: number) => x(run) ?? 0
      const step = x.step()
      const r = Math.min(several ? 4 : 5, step / 2 - 1)
      const lane = failing ? 20 : 0
      const plotTall = panelTall ?? (several ? (phone ? 84 : 92) : phone ? 174 : 198)

      // What stands over the plots: the names of a change of the rules, and of the run with a ground.
      const middleOf = (run: number) => (at(run - 1) + at(run)) / 2
      const words = breaks.map((one) => {
        const [room, longest] = [width - middleOf(one.at) - 6, widestWord(one.name, TICK)]
        const beside = longest <= room
        return {
          ...one, x: middleOf(one.at), beside,
          after: wrap(beside ? one.name : `${one.name}\u00a0→`, beside ? room : width, TICK, true),
          earlier: one.before ? wrap(beside ? one.before : `←\u00a0${one.before}`, Math.min(middleOf(one.at) - 6, 210), TICK, true) : [],
        }
      })
      // A name that has no room after its line stands over it, with an arrow to its side, and the line begins below.
      const aboveLines = max(words, (one) => (one.beside ? 0 : one.after.length)) ?? 0
      const besideLines = max(words, (one) => Math.max(one.earlier.length, one.beside ? one.after.length : 0)) ?? 0
      const top = (aboveLines + besideLines) * 14 + (highlight ? 18 : 0) + (several ? 0 : 14)

      const nameLines = panels.map((panel) => (!panel.name ? 0 : panel.note && textWidth(panel.name, STRONG) + textWidth(panel.note, TICK) + 10 > width ? 2 : 1))
      const panelHead = (max(nameLines) ?? 0) * 15 + (several ? 9 : 0)
      const pitch = panelHead + plotTall + lane + (several ? 12 : 0)
      const plots = panels.map((_, p) => {
        const from = top + p * pitch + panelHead
        return { from, to: from + plotTall, y: scaleLinear().domain([...domain]).range([from + plotTall, from]), crosses: from + plotTall + 13 }
      })
      const foot = plots[plots.length - 1].to + lane
      const axisName = axis ? wrap(axis, width, TICK) : []
      const heightOf = (p: number, value: number | 'error') => (value === 'error' ? plots[p].crosses : plots[p].y(value))

      const spots = cells.map((panel, p) => panel.map((pair, run) => {
        const seen = pair.map((cell, index) => ({ ...cell, index })).filter((cell): cell is typeof cell & { value: number | 'error' } => cell.value !== null)
        // Two equal values: side by side, and smaller where the runs stand close.
        const same = seen.length === 2 && seen[0].value === seen[1].value
        const size = same ? Math.min(r, step / 4 - 0.4) : r
        return seen.map((cell) => ({ ...cell, p, run, size, x: at(run) + (same ? (cell.index ? size + 0.4 : -size - 0.4) : 0), y: heightOf(p, cell.value) }))
      }))
      const marks: Mark[] = spots.flatMap((panel, p) => panel.flatMap((seen, run): Mark[] => {
        if (!seen.length) return []
        const [first, second] = cells[p][run]
        const nameOf = (kind: string | undefined) => (kind ? kinds[kind].name : '')
        const slots = { run: runs[run].name, day: runs[run].day, note: runs[run].note ?? '', panel: panels[p].name ?? '', value: print(first.value), kind: nameOf(first.kind), second: print(second?.value ?? null), secondKind: second && second.value !== null ? nameOf(second.kind) : '' }
        const said = { row: p, value: say(mark.value, slots), name: say(mark.name, slots) }
        if (seen.length === 1) return [{ x: seen[0].x, y: seen[0].y, r: seen[0].size, ...said }]
        const [high, low] = [min(seen, (one) => one.y - one.size) ?? 0, max(seen, (one) => one.y + one.size) ?? 0]
        return [{ x: at(run) - Math.max(r, 2 * seen[0].size) + (seen[0].size === r ? 0 : -0.4), y: high, w: 2 * Math.max(r, seen[0].size === r ? r : 2 * seen[0].size + 0.4), h: low - high, ...said }]
      }))
      const middle = (one: Mark) => one.x + (one.w ?? 0) / 2

      // The names under the axis, as many as have room, the first in the list first.
      const under: { run: number; name: string; from: number; to: number }[] = []
      for (const { at: run, name } of labels ?? [{ at: 0, name: runs[0].day }, { at: runs.length - 1, name: runs[runs.length - 1].day }]) {
        const wide = textWidth(name, TICK)
        const from = Math.max(0, Math.min(width - wide, at(run) - wide / 2))
        if (under.every((other) => from > other.to + 8 || from + wide < other.from - 8)) under.push({ run, name, from, to: from + wide })
      }
      const single = !given && runs.length > 1
      const [lowest, highest] = [min(runs, (run) => run.value) ?? 0, max(runs, (run) => run.value) ?? 0]
      const named = single ? [runs.findIndex((run) => run.value === lowest), runs.findIndex((run) => run.value === highest)] : []

      return {
        height: Math.ceil(foot + 24 + axisName.length * 15 + (axis ? 2 : 0)),
        marks,
        // The panel under the pointer, then the nearest run in it.
        find: (px0, py) => {
          const p = Math.max(0, Math.min(panels.length - 1, Math.floor((py - top) / pitch)))
          return marks.reduce((best, one, index) => (one.row === p && (best < 0 || Math.abs(middle(one) - px0) < Math.abs(middle(marks[best]) - px0)) ? index : best), -1)
        },
        draw: () => (
          <>
            <g data-back>
              {highlight && <rect x={px(at(highlight.at) - step / 2)} y={top - 2} width={px(step)} height={px(foot - top + 4)} fill={paint('context')} fillOpacity="0.28" />}
              {plots.map(({ y, to }, p) => (
                <g key={p}>
                  {shade && <rect x={left} y={px(y(shade.to))} width={width - left} height={px(Math.min(to, y(shade.from)) - y(shade.to))} fill={paint('context')} fillOpacity="0.2" />}
                  {steps.map((tick) => <line key={tick} x1={left} x2={width} y1={px(y(tick))} y2={px(y(tick))} className="stroke-dash-border" />)}
                  {line && <line x1={left} x2={width} y1={px(y(line.at))} y2={px(y(line.at))} strokeWidth="1.5" strokeDasharray="4 3" className="stroke-dash-text-secondary" />}
                  {panels[p].means?.map((mean) => <line key={mean.from} x1={px(at(mean.from) - step / 2 + 1)} x2={px(at(mean.to) + step / 2 - 1)} y1={px(y(mean.value))} y2={px(y(mean.value))} stroke={paint(thin(kinds[mean.kind].role))} strokeWidth="2" strokeOpacity="0.6" />)}
                  {p === plots.length - 1 && <line x1={left} x2={width} y1={px(foot) + 0.5} y2={px(foot) + 0.5} className="stroke-dash-border-active" />}
                </g>
              ))}
            </g>
            {plots.map(({ y, crosses }, p) => (
              <g key={p}>
                {steps.map((tick) => <text key={tick} x={left - 7} y={px(y(tick) + 4)} textAnchor="end" className={TICK}>{print(tick)}</text>)}
                {cells[p].flat().some((cell) => cell.value === 'error') && <text x={left - 7} y={crosses + 4} textAnchor="end" className={TICK}>{errorName}</text>}
              </g>
            ))}
            {panels.map((panel, p) => panel.name && (
              <g key={p}>
                <text x={0} y={top + p * pitch + 11} className={STRONG}>{panel.name}{panel.note && nameLines[p] === 1 && <tspan className="fill-dash-text-secondary text-[11px] font-normal">{`  ${panel.note}`}</tspan>}</text>
                {panel.note && nameLines[p] === 2 && <text x={0} y={top + p * pitch + 26} className={TICK}>{panel.note}</text>}
              </g>
            ))}
            {words.map((one) => (
              <g key={one.at}>
                <line x1={px(one.x)} x2={px(one.x)} y1={aboveLines * 14 + 2} y2={foot} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />
                {one.beside
                  ? <Words x={one.x + 6} y={aboveLines * 14 + 11} pitch={14} words={one.after} className={TICK} />
                  : <Words x={width} y={11 + (aboveLines - one.after.length) * 14} pitch={14} anchor="end" words={one.after} className={TICK} />}
                {one.earlier.length > 0 && <Words x={one.x - 6} y={aboveLines * 14 + 11} pitch={14} anchor="end" words={one.earlier} className={TICK} />}
              </g>
            ))}
            {highlight && <text {...held(at(highlight.at), textWidth(highlight.name, STRONG), width)} y={top - 7} className={STRONG}>{highlight.name}</text>}
            {spots.map((panel, p) => panel.map((seen, run) => (
              <g key={`${p}-${run}`} data-run={runs[run].name}>
                {seen.length === 2 && seen[0].value !== seen[1].value && <line x1={px(at(run))} x2={px(at(run))} y1={px(seen[0].y)} y2={px(seen[1].y)} strokeWidth="1.5" stroke={paint('context')} />}
                {seen.map((one) => {
                  if (one.value === 'error') return <path key={one.index} d={`M${px(one.x - 3.5)} ${px(one.y - 3.5)}l7 7m0 -7l-7 7`} fill="none" stroke={paint('error')} strokeWidth="2" />
                  const kind = kinds[one.kind] ?? { role: 'context' as const }
                  const ink = highlight?.at === run
                  const ring = !ink && isHollow(kind)
                  const look = ink ? { className: 'fill-dash-heading' } : ring ? { stroke: paint(thin(kind.role)), strokeWidth: 2, className: 'fill-dash-page' } : { fill: paint(thin(kind.role)), strokeWidth: series ? 1 : 1.5, className: 'stroke-dash-page' }
                  const size = ring ? one.size - 0.8 : one.size
                  return one.index ? <rect key={one.index} x={px(one.x - size)} y={px(one.y - size)} width={px(2 * size)} height={px(2 * size)} rx="1" {...look} /> : <circle key={one.index} cx={px(one.x)} cy={px(one.y)} r={px(size)} {...look} />
                })}
              </g>
            )))}
            {/* With one value a run only the lowest and the highest carry their number. */}
            {named.map((index, end) => {
              // Beside a change of the rules the number moves off the line.
              const close = breaks.some((one) => { const away = at(index) - middleOf(one.at); return away > 0 && away < 26 })
              const value = runs[index].value ?? 0
              return <text key={end} {...(close ? { x: px(at(index) - r) } : held(at(index), textWidth(print(value), STRONG), width))} y={px(plots[0].y(value) + (end ? -r - 6 : r + 15))} className={STRONG}>{print(value)}</text>
            })}
            {under.map((one) => <text key={one.run} {...held(at(one.run), textWidth(one.name, TICK), width)} y={foot + 17} className={TICK}>{one.name}</text>)}
            {axis && <Words x={width} y={foot + 34} anchor="end" words={axisName} className={TICK} />}
          </>
        ),
      }
    },
  }
}
