import { sum } from 'd3-array'
import { PHONE, say, type ChartView, type Mark, type State } from '../view'
import { Boxes, legendOf, type Box } from './looks'
import { Lines, STRONG, STRONG_TICK, TICK, boxPath, held, px, spread, textWidth, wrap, type MarkText, type TextLine } from './parts'

/** A number on a coloured cell: small, and in the colour of a heading, so that it can be read there. */
const INSIDE = 'fill-dash-heading text-[11px]'

/*
 * A whole cut two ways: a column for each group, as wide as the group is large,
 * and in it the share of each state, one on the other. So every thing that is
 * counted has the same area, a share can be compared from column to column, and
 * one colour all over the drawing is that state's part of the whole.
 *
 *   mosaic({
 *     columns: [{ name: '5', counts: [17, 22, 0] }, …],
 *     states: [{ role: 'a', look: 'half', name: 'Not confirmed' }, { role: 'context', look: 'soft', … }, { role: 'none', … }],
 *     chosen: { column: 4, state: 2, name: 'This presentation', mark: { value: 'The presentation, score 9', name: 'No problem noted' } },
 *     count: text.count, axis: 'Score', mark: { value: '{count} ({share})', name: '{column} · {state}' }, tableHead: [...],
 *   })
 *
 * The first state stands on the axis, where its share can be read; it is printed
 * in the cell with its count, the other states with their count alone, each only
 * where it has room. `chosen` is one thing with a cell of its own at the top of
 * its column, so its state has to be the last one there.
 */
export function mosaic({ columns, states, chosen, count, axis, mark, tableHead }: {
  columns: readonly { name: string; counts: readonly number[] }[]
  /** From the axis upward. */
  states: readonly State[]
  chosen?: { column: number; state: number; name: string; mark: MarkText }
  /** How a number of things is written: '39 tasks'. */
  count: (things: string) => string
  /** What the columns are. */
  axis: string
  /** {column} {state} {count} {share} */
  mark: MarkText
  /** The column, the states, then the share of the first state. */
  tableHead: readonly string[]
}): ChartView {
  const wholes = columns.map((column) => sum(column.counts))
  const total = sum(wholes)
  const share = (part: number, whole: number) => `${Math.round((100 * part) / whole)}%`
  if (chosen && columns[chosen.column].counts.slice(chosen.state + 1).some(Boolean)) throw new Error('the chosen cell would not stand at the top of its column')
  return {
    legend: legendOf(states),
    total,
    table: { head: tableHead, rows: columns.map((column, index) => [column.name, ...column.counts, share(column.counts[0], wholes[index])]) },
    layout: (width) => {
      const phone = width < PHONE
      const texts: TextLine[] = []
      const ticks = [0, 50, 100]
      const left = Math.ceil(textWidth('100%', TICK)) + 8
      const gap = phone ? 3 : 4
      const unit = (width - left - gap * (columns.length - 1)) / total
      const lefts = columns.map((_, index) => left + sum(wholes.slice(0, index)) * unit + index * gap)
      const top = chosen ? 26 : 6
      const tall = phone ? 216 : 236
      const floor = top + tall
      const y = (part: number) => floor - part * tall
      for (const tick of ticks) texts.push({ x: left - 7, y: y(tick / 100) + 4, text: `${tick}%`, className: TICK, anchor: 'end' })

      const cells = columns.flatMap((column, index) => {
        let from = 0
        return states.flatMap((_, state) => {
          const own = column.counts[state]
          if (!own) return []
          const single = chosen?.column === index && chosen.state === state
          return [own - (single ? 1 : 0), ...(single ? [1] : [])].flatMap((things, piece) => {
            if (!things) return []
            const box: Box = { x: lefts[index], y: y((from + things) / wholes[index]) + 1, w: wholes[index] * unit, h: (things / wholes[index]) * tall - 2 }
            from += things
            return [{ box, index, state, things, single: piece === 1 }]
          })
        })
      })

      // What is printed in a cell: only what fits into it with some air.
      const inside = cells.flatMap(({ box, index, state, things, single }): TextLine[] => {
        if (single) return []
        const [x, middle] = [box.x + box.w / 2, box.y + box.h / 2]
        const fits = (text: string, className: string, high: number) => textWidth(text, className) + 1.5 <= box.w && high <= box.h
        const part = share(things, wholes[index])
        /** How many: with what is counted, or in a narrow cell the number alone. */
        const numberIn = (high: number) => [count(String(things)), String(things)].find((text) => fits(text, INSIDE, high))
        const line = (text: string, className: string, down: number): TextLine => ({ x, y: middle + down, text, className, anchor: 'middle' })
        const large = state === 0 && [STRONG, STRONG_TICK].find((className) => fits(part, className, 34))
        const number = numberIn(large ? 34 : 16)
        return [...(large ? [line(part, large, number ? -3 : 4)] : []), ...(number ? [line(number, INSIDE, large ? 12 : 4)] : [])]
      })

      // Under the columns: what each is and how many it has. Where two would touch, the bare numbers stand there, and what still touches moves apart.
      const middles = columns.map((_, index) => lefts[index] + (wholes[index] * unit) / 2)
      const under = (numbers: readonly string[]) => {
        const wanted = columns.map((column, index) => ({ at: middles[index], size: Math.max(textWidth(column.name, STRONG_TICK), textWidth(numbers[index], TICK)) + 5 }))
        const places = spread(wanted, left - 12, width + 2.5)
        return { numbers, places, moved: places.some((place, index) => Math.abs(place - middles[index]) > 1) }
      }
      const counted = under(wholes.map((whole) => count(String(whole))))
      const { numbers, places } = counted.moved ? under(wholes.map(String)) : counted
      places.forEach((x, index) => {
        texts.push({ x, y: floor + 17, text: columns[index].name, className: STRONG_TICK, anchor: 'middle' }, { x, y: floor + 31, text: numbers[index], className: TICK, anchor: 'middle' })
      })
      const names = wrap(axis, width, TICK)
      names.forEach((text, index) => texts.push({ x: width, y: floor + 50 + index * 14, text, className: TICK, anchor: 'end' }))

      const picked = cells.find((cell) => cell.single)
      let lead: readonly [number, number, number] | undefined
      if (chosen && picked) {
        const x = picked.box.x + picked.box.w / 2
        const { x: at, textAnchor: anchor } = held(x, textWidth(chosen.name, STRONG), width)
        texts.push({ x: at, y: 12, text: chosen.name, className: STRONG, anchor })
        lead = [x, 16, picked.box.y - 1]
      }

      const marks: Mark[] = [...cells].sort((a, b) => Number(b.single) - Number(a.single) || b.state - a.state || a.index - b.index).map(({ box, index, state, things, single }) => {
        const slots = { column: columns[index].name, state: states[state].name, count: things, share: share(things, wholes[index]) }
        const said = single && chosen ? chosen.mark : { value: say(mark.value, slots), name: say(mark.name, slots) }
        return { ...box, ...said, row: single ? 0 : states.length - state }
      })
      return {
        height: Math.ceil(floor + 50 + (names.length - 1) * 14 + 5),
        marks,
        draw: () => (
          <>
            {ticks.map((tick) => <line key={tick} x1={left} x2={width} y1={y(tick / 100)} y2={y(tick / 100)} className={tick ? 'stroke-dash-border' : 'stroke-dash-border-active'} />)}
            {/* The page behind every cell keeps the lines of the scale out of it. */}
            <path d={cells.map(({ box }) => boxPath(px(box.x), px(box.y), px(box.w), px(box.h))).join('')} className="fill-dash-page" />
            {states.map((state, index) => {
              const own = cells.filter((cell) => cell.state === index && !cell.single)
              return <g key={index} data-state={index} data-count={sum(own, (cell) => cell.things)}><Boxes state={state} boxes={own.map((cell) => cell.box)} /></g>
            })}
            {picked && <rect data-count={1} x={picked.box.x + 1} y={picked.box.y} width={Math.max(2, picked.box.w - 2)} height={Math.max(2, picked.box.h)} rx="2" strokeWidth="2" className="fill-dash-page stroke-dash-heading" />}
            {lead && <path d={`M${lead[0].toFixed(1)} ${lead[1]}V${lead[2].toFixed(1)}`} fill="none" className="stroke-dash-heading" />}
            <Lines lines={[...texts, ...inside]} />
          </>
        ),
      }
    },
  }
}
