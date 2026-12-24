import { max, sum } from 'd3-array'
import { scaleLinear } from 'd3-scale'
import { PHONE, say, type ChartView, type State } from '../view'
import { Boxes, legendOf, type Box } from './looks'
import { GAP, Lines, STRONG, STRONG_TICK, TEXT, TICK, textWidth, wrap, type MarkText, type TextLine } from './parts'

/** A heading: the first words strong, the rest plain. */
export interface Heading { name: string; note?: string }

/*
 * A whole and its parts, in many thin rows, such as every experiment in the
 * order of time.
 *
 *   stackedRows({
 *     rows: [{ name: 'exp003', parts: [167, 0, 44, 9], line: 211, end: '211', group: { name: 'February 26 to March 5', note: 'GPT-5.2-chat' } }, …],
 *     parts: [{ role: 'success', look: 'soft', name: 'Own score 5 or more' }, { role: 'none', look: 'framed', name: 'Finished, not scored' }, …],
 *     lineName: 'Recorded as a "success" at the time', endName: 'Success',
 *     mark: { value: '{row}: {end} successes', name: '{parts}' }, tableHead: ['Experiment', …, 'Recorded as a success'],
 *   })
 *
 * A row can begin a group (`group`, a heading over it) or a new rule (`rule`, a
 * dashed line across the chart with its words under it). The thin line over it
 * covers what was called something at the time (`line`), and a number stands at
 * its right end (`end`). Without a `lineName` there is no such line, neither in
 * the legend nor in the table. The first row has to begin a group. A whole row answers to the pointer, not a part.
 */
export function stackedRows({ rows, parts, lineName, endName, mark, slots, tableHead }: {
  rows: readonly {
    name: string
    parts: readonly number[]
    group?: Heading
    rule?: Heading
    /** How much of the row the thin line covers, counted from the left. */
    line?: number
    end: string
    /** More columns for the table, after the name: a day, a model. */
    cells: readonly string[]
  }[]
  parts: readonly State[]
  /** What the thin line means, for the legend. Left out: no line. */
  lineName?: string
  /** A small name over the numbers at the end. */
  endName: string
  /** {row} {end}, and what `slots` gives: the parts of the row in words, for one. */
  mark: MarkText
  slots: (row: number) => Readonly<Record<string, string | number>>
  /** The row, its `cells`, the parts, and last what the thin line covers, if there is one. */
  tableHead: readonly string[]
}): ChartView {
  const most = max(rows, (row) => sum(row.parts)) ?? 1
  return {
    legend: [...legendOf(parts), ...(lineName ? [{ name: lineName, shape: 'cover' as const }] : [])],
    total: sum(rows, (row) => sum(row.parts)),
    // The thin line counts the same tasks once more, so it is no number to add up.
    table: { head: tableHead, rows: rows.map((row) => [row.name, ...row.cells, ...row.parts, ...(lineName ? [String(row.line ?? 0)] : [])]) },
    layout: (width) => {
      const phone = width < PHONE
      const nameRoom = Math.ceil(max(rows, (row) => textWidth(row.name, TICK)) ?? 0) + 8
      const tall = phone ? 8 : 10
      const room = (max(rows, (row) => textWidth(row.end, STRONG_TICK)) ?? 0) + 8
      const x = scaleLinear().domain([0, most]).range([nameRoom, width - room])
      const gap = phone ? 1 : GAP
      const texts: TextLine[] = []
      const headings: { x: number; y: number; name: string; note: string }[] = []
      const rules: number[] = []
      /** A heading in as many lines as it needs. Strong and plain words share a line. */
      const write = ({ name, note = '' }: Heading, y: number, space: number) => {
        const lines: { name: string; note: string }[] = wrap(name, space, STRONG).map((text) => ({ name: text, note: '' }))
        for (const word of note.split(' ').filter(Boolean)) {
          const last = lines[lines.length - 1]
          const next = last.note ? `${last.note} ${word}` : word
          if (textWidth(last.name, STRONG) + textWidth(` ${next}`) <= space) last.note = next
          else lines.push({ name: '', note: word })
        }
        lines.forEach((line, index) => headings.push({ x: 0, y: y + 12 + index * 16, ...line }))
        return lines.length * 16
      }

      let y = 0
      texts.push({ x: width, y: 12, text: endName, className: TICK, anchor: 'end' })
      const boxes = rows.map((row, r): Box => {
        const headRoom = r === 0 ? width - textWidth(endName, TICK) - 12 : width
        if (row.rule) {
          y += r ? 12 : 0
          rules.push(y)
          y += 5 + write(row.rule, y + 5, width)
        }
        if (row.group) y += (r ? (row.rule ? 6 : 10) : 0) + write(row.group, y + (r ? (row.rule ? 6 : 10) : 0), headRoom) + 5
        const box = { x: x(0), y, w: x(sum(row.parts)) - x(0), h: tall }
        texts.push({ x: 0, y: y + tall / 2 + 4, text: row.name, className: TICK }, { x: width, y: y + tall / 2 + 4, text: row.end, className: STRONG_TICK, anchor: 'end' })
        y += tall + 6
        return box
      })
      const pieces = rows.map((row, r) => row.parts.map((count, index) => {
        const from = x(sum(row.parts.slice(0, index)))
        // One task in 220 is still a line that can be seen.
        return { count, index, box: { x: from, y: boxes[r].y, w: Math.max(1.25, x(count) - x(0) - (index < row.parts.length - 1 && sum(row.parts.slice(index + 1)) > 0 ? gap : 0)), h: tall } }
      }).filter((piece) => piece.count > 0))
      return {
        height: Math.ceil(y - 2),
        marks: rows.map((row, r) => {
          const own = { row: row.name, end: row.end, ...slots(r) }
          return { ...boxes[r], row: r, value: say(mark.value, own), name: say(mark.name, own) }
        }),
        draw: () => (
          <>
            {rules.map((at) => <line key={at} x1={0} x2={width} y1={at} y2={at} strokeWidth="1.5" strokeDasharray="6 4" className="stroke-dash-text-secondary" />)}
            {headings.map(({ x: left, y: at, name, note }) => <text key={at} x={left} y={at} className={TEXT}>{name && <tspan className="fill-dash-heading font-semibold">{name}</tspan>}{name && note && ' '}{note}</text>)}
            {rows.map((row, r) => (
              <g key={r}>
                {pieces[r].map(({ count, index, box }) => <g key={index} data-count={count}><Boxes state={parts[index]} boxes={[box]} /></g>)}
                {lineName && row.line !== undefined && row.line > 0 && <path d={`M${x(0).toFixed(1)} ${boxes[r].y - 2.5}H${(x(row.line) - gap / 2).toFixed(1)}v${tall + 2.5}`} fill="none" strokeWidth="1.5" className="stroke-dash-heading" />}
              </g>
            ))}
            <Lines lines={texts} />
          </>
        ),
      }
    },
  }
}
