import { sum } from 'd3-array'
import { HALO, STRONG, narrowest, textWidth, wrap, type TextLine } from './parts'

/*
 * Names beside dots, each with a short line to its dot where it needs one. For
 * every form with dots; one name can stand for several that lie together.
 */

export interface Span { x0: number; x1: number; y0: number; y1: number }
export type Side = 'above' | 'below' | 'left' | 'right'
export interface Label extends Span { lines: TextLine[]; lead?: readonly [number, number, number, number] }

/**
 * Finds a place for the name of each spot: as near as possible, inside the
 * drawing, on no mark (`boxes`), across no upright line (`lines`) and on no
 * other label. Above and below its mark a name always has a short line to it,
 * so that it is plain which mark is meant; beside it, only when it is further away.
 */
export function placeLabels(spots: readonly { x: number; y: number; r: number; /** Where it is not round: half its height. */ tall?: number; text: string; sides: readonly Side[] }[], { boxes, lines = [], left, right, top = -Infinity, bottom = Infinity }: {
  boxes: readonly Span[]
  lines?: readonly number[]
  left: number
  right: number
  top?: number
  bottom?: number
}): Label[] {
  const meet = (one: Span, other: Span, air: number) => one.x0 < other.x1 + air && other.x0 < one.x1 + air && one.y0 < other.y1 + air && other.y0 < one.y1 + air
  const spanOf = ([x1, y1, x2, y2]: NonNullable<Label['lead']>): Span => ({ x0: Math.min(x1, x2) - 0.5, x1: Math.max(x1, x2) + 0.5, y0: Math.min(y1, y2), y1: Math.max(y1, y2) })
  /** The places that are free of marks, for each way a label can stand: nearest first. The other labels are looked at later. */
  const waysOf = ({ x, y, r, tall = r, text, sides }: (typeof spots)[number], marks: readonly Span[]) => {
    const folded = wrap(text, narrowest(text, STRONG), STRONG)
    const inLines = folded.length === 2 ? [[text], folded] : [[text]]
    /** `hang` is where the mark is over or under its name: in the middle, or at the start or the end of it. */
    const way = (side: Side, turn: number, own: readonly string[], hang: -1 | 0 | 1) => {
      const [w, h] = [Math.max(...own.map((line) => textWidth(line, STRONG))), own.length * 14]
      const upright = side === 'above' || side === 'below'
      const found: { cost: number; label: Label }[] = []
      for (let away = upright ? 11 : 4; away < 200; away += 4) {
        const x0 = upright ? Math.max(left, Math.min(right - w, hang === 0 ? x - w / 2 : hang < 0 ? x - 3 : x + 3 - w)) : side === 'right' ? x + r + away : x - r - away - w
        const y0 = side === 'above' ? y - tall - away - h : side === 'below' ? y + tall + away : y - h / 2 + hang * h * 0.38
        const span = { x0, x1: x0 + w, y0, y1: y0 + h }
        if (x0 < left - 0.5 || span.x1 > right + 0.5 || y0 < top || span.y1 > bottom || (upright && (x < x0 || x > span.x1))) continue
        if (marks.some((box) => meet(span, box, 1.5)) || lines.some((at) => at > x0 - 4 && at < span.x1 + 4)) continue
        const lead: Label['lead'] = upright ? [x, side === 'above' ? y - tall : y + tall, x, side === 'above' ? span.y1 + 1 : y0 - 1]
          : away > 8 ? [side === 'right' ? x + r : x - r, y, side === 'right' ? x0 - 3 : span.x1 + 3, y] : undefined
        // A line over other marks is worse than a longer way.
        const crossed = lead ? marks.filter((box) => !(x > box.x0 && x < box.x1 && y > box.y0 && y < box.y1) && meet(spanOf(lead), box, 0)).length : 0
        const anchor = upright ? 'middle' as const : side === 'right' ? 'start' as const : 'end' as const
        found.push({
          cost: away + turn * 3 + (own.length - 1) * 10 + (hang ? 3 : 0) + crossed * 14,
          label: { ...span, lead, lines: own.map((line, index) => ({ x: upright ? x0 + w / 2 : side === 'right' ? x0 : span.x1, y: y0 + 11 + index * 14, text: line, className: STRONG, anchor })) },
        })
      }
      return found
    }
    return sides.flatMap((side, turn) => inLines.flatMap((own) => ([0, -1, 1] as const).map((hang) => way(side, turn, own, hang)))).filter((found) => found.length > 0)
  }
  // A drawing too full for a label shows it all the same: a missing name would be worse.
  const ways = spots.map((spot) => { const free = waysOf(spot, boxes); return free.length ? free : waysOf(spot, []) })
  const clear = (one: Label, other: Label) => !(
    meet(one, other, 4) || (other.lead && meet(one, spanOf(other.lead), 2)) || (one.lead && meet(spanOf(one.lead), other, 2)) || (one.lead && other.lead && meet(spanOf(one.lead), spanOf(other.lead), 2))
  )
  // The labels choose in turn, and each tries every way it can stand. What costs more than the best so far is given up at once.
  // A name that is wider than the drawing has no way at all: it is left out, and the others still find theirs.
  const least = ways.map((all) => Math.min(...all.map((way) => way[0].cost)))
  const inOrder = spots.map((_, index) => index).filter((index) => ways[index].length > 0)
  let best: { cost: number; labels: Label[] } = { cost: Infinity, labels: [] }
  let tries = 0
  const settle = (order: readonly number[], labels: readonly Label[], cost: number, all: boolean) => {
    tries += 1
    if (tries > 3000 || cost + sum(order, (index) => least[index]) >= best.cost) return
    if (!order.length) { best = { cost, labels: [...labels] }; return }
    const choices = ways[order[0]].flatMap((way) => way.find(({ label }) => labels.every((other) => clear(label, other))) ?? []).sort((one, other) => one.cost - other.cost)
    for (const choice of choices) settle(order.slice(1), [...labels, choice.label], cost + choice.cost, all)
    if (!choices.length && !all) settle(order.slice(1), labels, cost + 1000, all)
  }
  const across = [...inOrder].sort((a, b) => spots[a].x - spots[b].x)
  // First with all of them. Only where that is not possible, without the one that finds no place.
  for (const all of [true, false]) if (best.cost === Infinity) for (const order of [across, [...across].reverse(), inOrder]) { tries = 0; settle(order, [], 0, all) }
  return best.labels
}

/** The labels, each with its line. The colour of the page around the letters keeps a grid line out of them. */
export const Labels = ({ labels, down = 0 }: { labels: readonly Label[]; down?: number }) => (
  <g transform={down ? `translate(0 ${down.toFixed(1)})` : undefined}>
    <path d={labels.map(({ lead }) => (lead ? `M${lead[0].toFixed(1)} ${lead[1].toFixed(1)}L${lead[2].toFixed(1)} ${lead[3].toFixed(1)}` : '')).join('')} fill="none" className="stroke-dash-heading" />
    {labels.flatMap((label) => label.lines).map((line, index) => <text key={index} {...HALO} x={line.x} y={line.y} textAnchor={line.anchor} className={`${line.className} stroke-dash-page`}>{line.text}</text>)}
  </g>
)
