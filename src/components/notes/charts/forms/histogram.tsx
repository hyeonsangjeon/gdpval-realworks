import { max, sum } from 'd3-array'
import { scaleLinear } from 'd3-scale'
import { PHONE, paint, say, type ChartView, type Mark, type Role } from '../view'
import { Labels, placeLabels, type Label, type Span } from './labels'
import { discs } from './looks'
import { Hatch, Lines, STRONG, STRONG_TICK, TEXT, TICK, narrowest, spatially, textWidth, wrap, type MarkText, type MoreSlots, type TextLine } from './parts'

/*
 * How many have which whole score. Two pictures of the same counts:
 *
 * bars  the default.
 * dots  one dot for each task, as soon as every series gives its `tasks`.
 *
 *   histogram({
 *     bins: ['1', …, '10', 'Error'], apart: [10], down: true, numbers: [3, 5, 8, 10],
 *     series: [{ name: 'March', counts, tasks, note: 'Below 5: 47' }, { name: 'May', … }],
 *     line: { at: 4, name: 'Pass mark 5' }, roleOf: (bin) => (bin === 10 ? 'error' : bin < 4 ? 'failed' : 'success'),
 *     taskName, mark: { value: '{series}: {bin}', name: '{task}' }, tableHead: ['Score', 'March', 'May'],
 *   })
 *
 * Several series stand above each other on one axis. With `down` the last one
 * hangs below the names of the bins, so that two runs face each other. A bin
 * that is no score, such as errors, can stand `apart`. Scores are whole
 * numbers, so nothing here is ever smoothed.
 *
 * There is no legend, because the names of the bins, the line and the notes say
 * what a colour means. If they do not, give one: `{ ...histogram({…}), legend: common.states(…) }`.
 */
export function histogram({ bins, binNotes, series, down = false, apart = [], line, numbers, rings = [], roleOf, taskName, mark, slots, axis, tableHead }: {
  bins: readonly string[]
  /** A second line under the name of a bin, such as how many are in it. Then no number stands on the columns. */
  binNotes?: readonly string[]
  series: readonly {
    name: string
    counts: readonly number[]
    /** The tasks of each bin: then each of them is a dot. */
    tasks?: readonly (readonly number[])[]
    /** Beside the dashed line, on the side of the lower bins: 'Below 5: 47'. */
    note?: string
  }[]
  down?: boolean
  apart?: readonly number[]
  /** A dashed line before bin `at`. */
  line?: { at: number; name: string }
  /** The bins whose count is printed at the end of the column. Left out: all of them. */
  numbers?: readonly number[]
  /** Tasks with a ring and a name on a short line. With dots, and above the names of the bins. */
  rings?: readonly { task: number; name: string }[]
  roleOf: (bin: number) => Role
  /** For dots. */
  taskName?: (task: number) => string
  /** {bin} {count} {series}; for a dot also {task}, and what `slots` gives */
  mark: MarkText
  slots?: MoreSlots
  /** What the bins are. */
  axis?: string
  /** The bins, then the series. */
  tableHead: readonly string[]
}): ChartView {
  const dotted = series.every((one) => one.tasks)
  const printed = (bin: number, count: number) => count > 0 && (numbers ? numbers.includes(bin) : !binNotes)
  const isRinged = (task: number) => rings.some((ring) => ring.task === task)
  return {
    total: sum(series, (one) => sum(one.counts)),
    table: { head: tableHead, rows: bins.map((name, index) => [name, ...series.map((one) => one.counts[index])]) },
    layout: (width) => {
      const phone = width < PHONE
      // Across: equal places, with some air beside those that stand apart.
      const air = phone ? 9 : 26
      const airs = bins.map((_, bin) => (bin > 0 && (apart.includes(bin) || apart.includes(bin - 1)) ? air : 0))
      const step = (width - sum(airs)) / bins.length
      const middle = (bin: number) => (bin + 0.5) * step + sum(airs.slice(0, bin + 1))
      const lineAt = line ? middle(line.at) - step / 2 - airs[line.at] / 2 : 0
      // Down: the height of a column, in dots or as a bar.
      const most = max(series.flatMap((one) => one.counts)) ?? 1
      const pitchOf = (across: number) => Math.min(phone ? 6.2 : 8.6, (step - (phone ? 4.5 : 9)) / across)
      // As few dots side by side as keep the tallest column low enough.
      const across = phone ? 4 : [4, 5, 6, 7, 8].find((count) => Math.ceil(most / count) * pitchOf(count) <= (down ? 105 : 130)) ?? 8
      const pitch = pitchOf(across)
      const r = Number((pitch * 0.42).toFixed(2))
      const y = scaleLinear().domain([0, most]).range([0, phone ? 86 : 100])
      const tallOf = (count: number) => (dotted ? Math.ceil(count / across) * pitch : y(count))
      const thick = dotted ? across * pitch : Math.min(24, step * 0.82)

      /** One series as if it stood on 0 and grew upward: its dots, what its labels take, and how high it reaches. */
      const standing = series.map(({ counts, tasks }) => {
        const dots = dotted ? (tasks ?? []).flatMap((all, bin) => (
          // A task with a ring stands at the end of its column, where its line meets no other dot.
          [...all.filter((task) => !isRinged(task)), ...all.filter(isRinged)].map((task, index) => {
            const level = Math.floor(index / across)
            const inLevel = Math.min(across, all.length - level * across)
            return { task, bin, x: middle(bin) + ((index % across) - (inLevel - 1) / 2) * pitch, y: -(level + 0.5) * pitch }
          })
        )) : []
        const boxes = counts.flatMap((count, bin): Span[] => [
          { x0: middle(bin) - thick / 2, x1: middle(bin) + thick / 2, y0: -tallOf(count), y1: 0 },
          ...(printed(bin, count) ? [{ x0: middle(bin) - 12, x1: middle(bin) + 12, y0: -tallOf(count) - 18, y1: 0 }] : []),
        ])
        const labels = placeLabels(rings.flatMap((ring) => dots.filter((dot) => dot.task === ring.task).map((dot) => ({ x: dot.x, y: dot.y, r: r + 3.5, text: ring.name, sides: ['above' as const] }))), { boxes, lines: line ? [lineAt] : [], left: 0, right: width })
        return { counts, dots, labels, reach: max([...boxes, ...labels], (box) => -box.y0) ?? 0 }
      })

      const texts: TextLine[] = []
      const dashes: [number, number][] = []
      const labels: Label[] = []
      let bottom = 0
      /** The name of a series and its note beside the dashed line, in one line, or in two where they would touch. */
      const words = (row: number, at: number, lineName = '') => {
        const { name, note } = series[row]
        const beside = !note || !line || textWidth(name, STRONG) + textWidth(note) + 21 <= lineAt
        const fits = line && note && textWidth(note) + 7 <= lineAt
        texts.push({ x: 0, y: at + 12, text: name, className: STRONG })
        if (note) texts.push({ x: fits ? lineAt - 7 : 0, y: at + (beside ? 12 : 28), text: note, className: TEXT, anchor: fits ? 'end' : 'start' })
        const own = lineName ? wrap(lineName, Math.max(width - lineAt - 7, narrowest(lineName))) : []
        own.forEach((text, index) => texts.push({ x: lineAt + 7, y: at + 12 + index * 16, text, className: TEXT }))
        return Math.max(beside ? 1 : 2, own.length) * 16
      }
      const bases = standing.map((one, row) => {
        const last = row === series.length - 1
        if (down && last && row > 0) {
          const base = bottom
          const foot = base + one.reach + 8
          bottom = foot + words(row, foot)
          dashes.push([base, bottom])
          return base
        }
        const start = bottom
        const head = words(row, start, row === 0 ? line?.name : '')
        const base = start + head + 6 + one.reach
        dashes.push([row === 0 ? 1 : start + head, base])
        labels.push(...one.labels.map((label) => ({ ...label, lines: label.lines.map((text) => ({ ...text, y: text.y + base })), lead: label.lead && [label.lead[0], label.lead[1] + base, label.lead[2], label.lead[3] + base] as const })))
        bottom = base + 14
        if (last || (down && row === series.length - 2)) {
          bins.forEach((name, bin) => {
            texts.push({ x: middle(bin), y: base + 16, text: name, className: binNotes ? STRONG_TICK : TICK, anchor: 'middle' })
            if (binNotes) texts.push({ x: middle(bin), y: base + 31, text: binNotes[bin], className: TICK, anchor: 'middle' })
          })
          bottom = base + (binNotes ? 38 : 24)
        }
        return base
      })
      if (axis) {
        const own = wrap(axis, width, TICK)
        own.forEach((text, index) => texts.push({ x: width, y: bottom + 10 + index * 14, text, className: TICK, anchor: 'end' }))
        bottom += own.length * 14 + 2
      }

      const upOf = (row: number) => (down && row > 0 && row === series.length - 1 ? 1 : -1)
      const dots = standing.flatMap((one, row) => one.dots.map((dot) => ({ ...dot, row, y: bases[row] - upOf(row) * dot.y })))
      const slotsOf = (row: number, bin: number) => ({ bin: bins[bin], count: series[row].counts[bin], series: series[row].name })
      const marks: Mark[] = dotted
        ? spatially(dots.map(({ task, row, bin, x, y: top }) => {
          const own = { ...slotsOf(row, bin), task: taskName?.(task) ?? '', ...slots?.(task, row) }
          return { x, y: top, r, same: task, value: say(mark.value, own), name: say(mark.name, own) }
        }))
        : series.flatMap(({ counts }, row) => counts.map((count, bin) => {
          // Even a score nobody got can be pointed at: its place on the axis answers.
          const h = Math.max(tallOf(count), 10)
          return { x: middle(bin) - thick / 2, y: upOf(row) < 0 ? bases[row] - h : bases[row], w: thick, h, row, value: say(mark.value, slotsOf(row, bin)), name: say(mark.name, slotsOf(row, bin)) }
        }))
      return {
        height: Math.ceil(bottom),
        aim: dotted ? undefined : 'x',
        marks,
        draw: () => (
          <>
            {line && dashes.map(([from, to], index) => <line key={index} x1={lineAt} x2={lineAt} y1={from} y2={to} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />)}
            {series.map(({ counts }, row) => (
              <g key={row}>
                {!dotted && <line x1={0} x2={width} y1={bases[row] + 0.5} y2={bases[row] + 0.5} className="stroke-dash-border-active" />}
                {counts.map((count, bin) => {
                  if (!count) return null
                  const [tall, up, x] = [tallOf(count), upOf(row), middle(bin)]
                  const round = Math.min(4, tall)
                  const d = dotted
                    ? discs(dots.filter((dot) => dot.row === row && dot.bin === bin), r)
                    : `M${x - thick / 2} ${bases[row]}v${up * (tall - round)}q0 ${up * round} ${round} ${up * round}h${thick - 2 * round}q${round} 0 ${round} ${-up * round}v${-up * (tall - round)}z`
                  return (
                    <g key={bin} data-count={count}>
                      <path d={d} fill={paint(roleOf(bin))} />
                      <Hatch d={d} role={roleOf(bin)} />
                      {printed(bin, count) && <text x={x} y={up < 0 ? bases[row] - tall - 5 : bases[row] + tall + 14} textAnchor="middle" className={TICK}>{count}</text>}
                    </g>
                  )
                })}
              </g>
            ))}
            {dots.filter((dot) => isRinged(dot.task)).map((dot) => <circle key={`${dot.row} ${dot.task}`} cx={dot.x} cy={dot.y} r={r + 2.75} fill="none" strokeWidth="1.75" className="stroke-dash-heading" />)}
            <Labels labels={labels} />
            <Lines lines={texts} />
          </>
        ),
      }
    },
  }
}
