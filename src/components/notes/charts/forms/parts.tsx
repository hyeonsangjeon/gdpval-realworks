import { written, type Mark, type Role, type State } from '../view'

/*
 * What every form draws with: the classes of its texts, how wide a text is and
 * where it breaks, labels that keep out of each other's way, and the patterns
 * for paper. How a state is drawn is in looks.tsx, and names on short lines
 * beside dots are in labels.tsx. A form of your own imports from these three.
 *
 * Nothing here can measure a text: a drawing is made without a browser, and the
 * reader's font may be another one. So `textWidth` reckons, rather too wide
 * than too narrow, and always from the class the text is drawn with.
 */

export const TEXT = 'fill-dash-text-secondary text-[12px]'
export const STRONG = 'fill-dash-heading text-[12px] font-semibold'
/** Axes, dates and second lines. No text of a drawing is smaller. */
export const TICK = 'fill-dash-text-secondary text-[11px]'
export const STRONG_TICK = 'fill-dash-heading text-[11px] font-semibold'
export const LARGE = 'fill-dash-heading text-[14px] font-semibold'
/** The air between two marks that touch. */
export const GAP = 2

/** A state whose colour is a meaning, never a step of the ramp. */
export type Part = Extract<State, { readonly role: Role }>
/** The text of a mark: the value, then what it is the value of. Each form says which `{slots}` it fills. */
export interface MarkText { value: string; name: string }
/** More `{slots}` for the texts of a mark, such as the task's score in another run. */
export type MoreSlots = (task: number, group: number) => Readonly<Record<string, string | number>>

// ── Texts ──

const faces = new Map<string, number>()
/** The size a class gives a text, and a little more for a bold one. */
const faceOf = (className: string) => {
  const known = faces.get(className)
  if (known) return known
  const face = Number(/text-\[(\d+)px\]/.exec(className)?.[1] ?? 12) * (/font-semibold/.test(className) ? 1.09 : 1.04)
  faces.set(className, face)
  return face
}
/** How wide each letter is, as a share of the size. */
const LETTERS: readonly (readonly [RegExp, number])[] = [
  [/[\u1100-\uD7FF]/, 0.95], [/[\u2190-\u21FF\u2460-\u25FF\uD800-\uFFFF]/, 1], [/[ \u00A0]/, 0.27], [/[ijlI.,:;'|!\u00B7]/, 0.29], [/[frt()[\]"/-]/, 0.39],
  [/[ckszvxyJ]/, 0.53], [/[mwMWO%@]/, 0.9], [/[bdhnopquELFTZYSPX]/, 0.62], [/[A-Z&]/, 0.72],
]
/** About how wide a text is drawn in one of the classes above. */
export const textWidth = (text: string, className = TEXT) => (
  faceOf(className) * [...text].reduce((sum, letter) => sum + (LETTERS.find(([letters]) => letters.test(letter))?.[1] ?? 0.57), 0)
)

/** Where a text may break: after a space and after a middle dot. A no-break space (\u00a0) holds two words together, and the name of the share index holds by itself. */
const pieces = (text: string) => text.replace('S&P 500', 'S&P\u00A0500').match(/[^ \u00B7]+[ \u00B7]*/g) ?? [text]
/** A line without the dot that only stood between it and the next one. */
const ended = (line: string) => line.trimEnd().replace(/ \u00B7$/, '')

/**
 * A text in lines of at most `room` px. A longer word stays whole. `even` makes
 * the lines as even as they can be, for a name over a column or beside a mark,
 * so that the last one is not a single short word.
 */
export function wrap(text: string, room: number, className = TEXT, even = false): string[] {
  const all = pieces(text)
  const fill = (wide: number) => all.reduce<string[]>((lines, piece) => {
    const last = lines[lines.length - 1]
    return last !== undefined && textWidth(ended(last + piece), className) <= wide ? [...lines.slice(0, -1), last + piece] : [...lines, piece]
  }, [])
  let lines = fill(room)
  for (let wide = room - 6; even && lines.length > 1 && wide > 0; wide -= 6) {
    const narrower = fill(wide)
    if (narrower.length > lines.length) break
    lines = narrower
  }
  return lines.map(ended)
}

/** The longest word of a text: a column narrower than this cuts it off. */
export const widestWord = (text: string, className = TEXT) => Math.max(...pieces(text).map((piece) => textWidth(ended(piece), className)))

/** The least room a text needs in two lines. */
export const narrowest = (text: string, className = TEXT) => {
  const all = pieces(text)
  const wide = (part: readonly string[]) => textWidth(ended(part.join('')), className)
  return Math.min(...all.map((_, index) => Math.max(wide(all.slice(0, index + 1)), wide(all.slice(index + 1)))))
}

type Anchor = 'start' | 'middle' | 'end'

/** One text in several lines. `y` is where the first one stands. */
export const Words = ({ x, y, words, anchor = 'start', className = TEXT, pitch = 15, ...rest }: { x: number; y: number; words: readonly string[]; anchor?: Anchor; className?: string; pitch?: number; fill?: string }) => (
  <text textAnchor={anchor} className={className} {...rest}>{words.map((line, index) => <tspan key={index} x={px(x)} y={px(y + index * pitch)}>{line}</tspan>)}</text>
)

/** One line of text at its place, for a form that collects its texts while it lays them out. */
export interface TextLine { x: number; y: number; text: string; className: string; anchor?: Anchor }
export const Lines = ({ lines }: { lines: readonly TextLine[] }) => <>{lines.map(({ x, y, text, className, anchor }, index) => <text key={index} x={px(x)} y={px(y)} textAnchor={anchor} className={className}>{text}</text>)}</>

/** The edge in the colour of the page around the letters of a text that stands on a line of the grid. */
export const HALO = { 'data-halo': true, strokeWidth: 4, paintOrder: 'stroke', strokeLinejoin: 'round' } as const

/** A name at the left and what belongs to it at the right, in one line if both fit. A long name goes on below, and a long end comes under it. */
export function headOf(name: string, end: string, room: number, endClass = TEXT, tall = 22): { height: number; lines: TextLine[] } {
  const endRoom = end ? textWidth(end, endClass) + 14 : 0
  const beside = textWidth(name, STRONG) + endRoom <= room || endRoom < room / 4
  const names = wrap(name, beside ? room - endRoom : room, STRONG)
  const ends = !end || beside ? [] : wrap(end, room, endClass)
  return {
    height: tall + (names.length + ends.length - 1) * 16,
    lines: [
      ...names.map((text, index) => ({ x: 0, y: 12 + index * 16, text, className: STRONG })),
      ...ends.map((text, index) => ({ x: 0, y: 12 + (names.length + index) * 16, text, className: endClass })),
      ...(end && beside ? [{ x: room, y: 12, text: end, className: endClass, anchor: 'end' as const }] : []),
    ],
  }
}

// ── Places ──

/** A number as a path writes it. */
export const px = (value: number) => Number(value.toFixed(1))

/** Where a short name over or under the place `x` stands: in the middle of it, or at the edge of the drawing it would cross. */
export const held = (x: number, wide: number, width: number) => (
  x < wide / 2 ? { x: 0, textAnchor: 'start' as const } : x > width - wide / 2 ? { x: width, textAnchor: 'end' as const } : { x: px(x), textAnchor: 'middle' as const }
)

/** Moves labels along one line apart until none lies on another, each as near as can be to where it wants to be. `at` and what comes back are their middles, and `size` holds the air around them. */
export function spread(wanted: readonly { at: number; size: number }[], low: number, high: number): number[] {
  const order = wanted.map((_, index) => index).sort((a, b) => wanted[a].at - wanted[b].at || a - b)
  const places = wanted.map((one) => one.at)
  let edge = low
  for (const index of order) { places[index] = Math.max(places[index], edge + wanted[index].size / 2); edge = places[index] + wanted[index].size / 2 }
  edge = high
  for (const index of [...order].reverse()) { places[index] = Math.min(places[index], edge - wanted[index].size / 2); edge = places[index] - wanted[index].size / 2 }
  return places
}

/** The `find` of a drawing whose marks are no boxes, such as bands and lines: the nearest of them within reach, each measured by its own rule. */
export const nearestOf = (reaches: readonly ((x: number, y: number) => number)[]) => (x: number, y: number, reach: number) => {
  let [best, nearest] = [-1, reach]
  reaches.forEach((away, index) => { const far = away(x, y); if (far < nearest || (far === 0 && best < 0)) { best = index; nearest = far } })
  return best
}

/** Marks line by line, each line from left to right: left and right go to the neighbour, up and down to the next line. */
export const spatially = (marks: readonly Mark[]): Mark[] => (
  marks.map((mark) => ({ ...mark, row: Math.round(mark.y + (mark.h ?? 0) / 2) })).sort((a, b) => a.row - b.row || a.x - b.x)
)

// ── Paper, and small things ──

/** Diagonal lines over a state's colour, seen on paper and in forced colours only. */
export const Hatch = ({ d, role }: { d: string; role: Role }) => (role === 'failed' || role === 'error'
  ? <path d={d} className="chart-hatch" fill={`url(#note-chart-${role})`} />
  : null)

/** The two patterns, once for the whole page: every drawing refers to them by name. */
export const ChartPatterns = () => (
  <svg width="0" height="0" aria-hidden="true" className="absolute">
    <defs>
      <pattern id="note-chart-failed" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(135)"><rect width="1.4" height="4" fill="#0b0b0b" /></pattern>
      <pattern id="note-chart-error" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.4" height="4" fill="#ffffff" /></pattern>
    </defs>
  </svg>
)

/** What a table calls the bands between these bounds: 50–59, 60–69, …, 90–100 for whole numbers, and 0.5–1 for others, where a value on a bound counts to the higher band. Beside a minus sign the dash cannot be read, so such bands give another `joint`: a word, or a sign of the language. */
export const bandNames = (bounds: readonly number[], values: readonly number[], unit = '', joint = '–') => bounds.slice(1).map((bound, index) => {
  const to = [...bounds, ...values].every(Number.isInteger) && index < bounds.length - 2 ? bound - 1 : bound
  return `${bounds[index] === to ? '' : `${written(bounds[index])}${joint}`}${written(to)}${unit}`
})

/** The share of a part, as a mark says it. */
export const percent = (part: number, whole: number) => `${((100 * part) / whole).toFixed(1)}%`

/** The outline of a box, for the pattern over it or for what lights up. */
export const boxPath = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`
