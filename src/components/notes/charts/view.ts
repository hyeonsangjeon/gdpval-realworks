import { createElement, type ReactNode } from 'react'

/**
 * What a colour means. A chart asks for a meaning, never for a colour, and no
 * text names a colour: a role has another shade in the dark theme and may get
 * another one tomorrow. chart-colours.test.mjs measures every role.
 *
 *   success, failed, error   how a task ended, the same in every note. `failed` is a low score too.
 *   none                     nothing is known: no score, not run yet. Drawn hollow.
 *   a, b, c                  the things a note compares. One meaning for the whole note: two experiments, or places
 *                            (our server, Azure, the sandbox), or causes (LibreOffice, the confidence number, the page
 *                            count; or a wrong guess and our own side). Never two of these in one note.
 *   context, context-strong  everything the chart is not about, and a second shade where two of it have to be told apart
 *   ink                      the colour of the text: one thing that stands out without being any of the above
 *   less, more, less-2       fewer or worse than before, more or better than before; `less-2` is the paler step for a large area
 *
 * A large area of success (a band, a bar, a block of squares) is drawn at
 * `SOFT` strength, or the page turns into a wall of it. Full strength is for
 * dots, thin lines and small squares. A number on a soft area has the colour of
 * the text.
 */
export type Role = 'success' | 'failed' | 'error' | 'none' | 'a' | 'b' | 'c' | 'less' | 'less-2' | 'more' | 'context' | 'context-strong' | 'ink'

/** The strength of a large area, as fill-opacity. */
export const SOFT = 0.3

export const paint = (role: Role) => `var(--chart-${role})`
/** The text colour that can be read on that fill. */
export const inkOn = (role: Exclude<Role, 'none'>) => `var(--chart-on-${role})`

/** A step of the ramp for "how much", from 0 (near nothing) to 1 (the most of the chart). */
export const amount = (share: number) => Math.max(0, Math.min(6, Math.round(share * 6)))
export const paintAmount = (step: number) => `var(--chart-seq-${step})`

/** One thing a reader can point at. */
export interface Mark {
  /** The middle of a dot, or the top left corner of a box. */
  x: number
  y: number
  w?: number
  h?: number
  r?: number
  /** The up and down keys go from row to row. */
  row?: number
  /** The value comes first, then what it is the value of. */
  value: string
  name: string
  /** The outline of what the mark stands for where its box is only a part of it: a band, a line. It lights up with the mark. `wide` makes it a line of that width, `down` moves it down. */
  trace?: string
  wide?: number
  down?: number
  /** The same for every mark of one thing, such as a task that stands in two grids: with one in hand, the others are framed too. */
  same?: string | number
}

export interface Drawing {
  height: number
  marks: readonly Mark[]
  /** 'x' where a reader aims at a place on the axis, not at a mark: columns and upright lines. Then the nearest column of the row answers. */
  aim?: 'x'
  /** For marks that are no boxes: the index of the one nearest to a point within reach, or -1. */
  find?: (x: number, y: number, reach: number) => number
  draw: () => ReactNode
}

/**
 * How a thing is drawn besides its colour, so that it can also be told without
 * it. The marks, and the key to them in the legend, are drawn by looks.tsx.
 *
 *   solid     full strength. What you get if you say nothing
 *   soft      at `SOFT` strength: a large area, or gray squares that are not the point
 *   half      at 40%: small squares that mean the same as the solid ones, only less so
 *   framed    a frame around a pale fill
 *   outline   a frame around nothing, and a ring for a dot. What 'none' always is
 *   cross     an outline with a cross: an error, where there is no score
 *   crossed   a solid square with a cross, for a map where the error itself has to be seen
 *   round     a disc among squares
 */
export type Look = 'solid' | 'soft' | 'half' | 'framed' | 'outline' | 'cross' | 'crossed' | 'round'
/** One of the states a mark can be in. Its colour is a meaning, or a step from 0 to 6 of the ramp for "how much". `key` is its text in the legend, where that says more than its name. */
export type State = ({ readonly role: Role } | { readonly amount: number }) & { readonly name: string; readonly key?: string; readonly look?: Look }

/** One key to a drawing, drawn like the marks it stands for. Without a role it has the colour of the text. */
export interface LegendItem {
  readonly name: string
  readonly role?: Role
  readonly amount?: number
  readonly look?: Look
  /** 'line' runs across and 'tick' stands upright, 'rule' is a dashed line, 'cross' one without a box, 'cover' the thin line over a bar. */
  readonly shape?: 'box' | 'dot' | 'line' | 'tick' | 'rule' | 'diamond' | 'cross' | 'cover'
}

/** The same numbers as the drawing. The first cell of a row is its name. */
export interface TableView {
  head: readonly string[]
  rows: readonly (readonly (string | number | null)[])[]
}

/** What a form makes of a chart's data. No component: a test can ask for any width without a browser. */
export interface ChartView {
  legend?: readonly LegendItem[]
  /** What the keys are about, where they do not say it themselves: 'Times stuck in 19 experiments'. */
  legendTitle?: string
  /** How many things the chart counts. The drawing and the table both have to add up to it. */
  total?: number
  layout: (width: number) => Drawing
  table: TableView
  /** With a control: the drawing in words as it is now. Without it the `alt` of the words holds for every choice. */
  alt?: string
}

/**
 * What a reader can change in a chart. The choice is always one number, and the
 * chart is drawn again from it, table included: `view(data, words, common,
 * choice)`. It stands between the description and the drawing.
 *
 *   pick    one of a few: the index of the option. A radio group, so the arrow keys move and Tab leaves.
 *   slide   a place on a scale. Arrows go by one, Page Up and Down by `page`. `says` is the sentence under it, and
 *           `back` the button that leads to where it stood at first.
 *
 * All words come from the note's word files (`words.labels`). Every choice has
 * to be drawn at the same height, so that nothing on the page moves, and where
 * the drawing changes the table has to change too: a test looks at both.
 */
export type Control =
  | { readonly kind: 'pick'; readonly name: string; readonly options: readonly string[]; readonly start?: number }
  | { readonly kind: 'slide'; readonly name: string; readonly from: number; readonly to: number; readonly start: number; readonly page?: number; readonly back: string; readonly says: (value: number) => string }

/** Several drawings as one chart, one under the other: rows of dots over a grid, a plot over a strip. Their legends become one. The table is the first one's unless you give another, and a `total` is only held against it if you give one. */
export function stacked(views: readonly ChartView[], { gap = 22, ...own }: { gap?: number } & Partial<Pick<ChartView, 'legend' | 'legendTitle' | 'total' | 'table' | 'alt'>> = {}): ChartView {
  return {
    legend: views.flatMap((view) => view.legend ?? []).filter((item, index, all) => all.findIndex((other) => other.role === item.role && other.look === item.look && other.shape === item.shape && other.name === item.name) === index),
    table: views[0].table, ...own,
    layout: (width) => {
      const drawings = views.map((view) => view.layout(width))
      const tops = drawings.map((_, index) => drawings.slice(0, index).reduce((sum, one) => sum + one.height + gap, 0))
      const starts = drawings.map((_, index) => drawings.slice(0, index).reduce((sum, one) => sum + one.marks.length, 0))
      const rows = drawings.map((_, index) => drawings.slice(0, index).reduce((sum, one) => sum + Math.max(0, ...one.marks.map((mark) => mark.row ?? 0)) + 1, 0))
      return {
        height: tops[tops.length - 1] + drawings[drawings.length - 1].height,
        marks: drawings.flatMap(({ marks }, index) => marks.map((mark) => ({ ...mark, y: mark.y + tops[index], down: (mark.down ?? 0) + tops[index], row: (mark.row ?? 0) + rows[index] }))),
        find: drawings.some((one) => one.find ?? one.aim) ? (x, y, reach) => {
          const index = tops.findIndex((top, at) => y < top + drawings[at].height + gap / 2)
          if (index < 0) return -1
          const found = pointed(drawings[index], x, y - tops[index], reach)
          return found < 0 ? -1 : found + starts[index]
        } : undefined,
        draw: () => drawings.map((one, index) => createElement('g', { key: index, transform: `translate(0 ${tops[index]})` }, one.draw())),
      }
    },
  }
}

const centre = (mark: Mark) => mark.x + (mark.w ?? 0) / 2
/** The distance from a point to a mark: 0 inside its box or dot. */
const distance = (mark: Mark, x: number, y: number) => (mark.w === undefined
  ? Math.max(0, Math.hypot(mark.x - x, mark.y - y) - (mark.r ?? 0))
  : Math.hypot(Math.max(mark.x - x, 0, x - mark.x - mark.w), Math.max(mark.y - y, 0, y - mark.y - (mark.h ?? 0))))

/** The mark a point of the drawing means, or -1: by the drawing's own rule, the nearest column where a reader aims along an axis, else the nearest mark within reach. */
export function pointed({ marks, aim, find }: Drawing, x: number, y: number, reach: number): number {
  if (find) return find(x, y, reach)
  if (aim === 'x') {
    const rows = [...new Set(marks.map((mark) => mark.row ?? 0))]
    const foot = (row: number) => Math.max(...marks.filter((mark) => (mark.row ?? 0) === row).map((mark) => mark.y + (mark.h ?? 0)))
    const row = rows.find((candidate) => y <= foot(candidate)) ?? rows[rows.length - 1]
    return marks.reduce((best, mark, index) => ((mark.row ?? 0) === row && (best < 0 || Math.abs(centre(mark) - x) < Math.abs(centre(marks[best]) - x)) ? index : best), -1)
  }
  let [best, nearest] = [-1, reach]
  marks.forEach((mark, index) => {
    const away = distance(mark, x, y)
    if (away < nearest || (away === 0 && best < 0)) { nearest = away; best = index }
  })
  return best
}

/** Up to this width a chart is drawn for a phone: names stand above their rows, not beside them. */
export const PHONE = 520

/**
 * Puts values into the `{slots}` of a text. `{count:task|tasks}` is not the
 * number but the word that goes with it: the first for one, the second for any
 * other number, as in '{count} {count:task|tasks}'.
 */
export const inSlots = (text: string, print: (slot: string) => string) => text.replace(/\{([^}:]*)(?::([^|}]*)\|([^}]*))?\}/g, (_, slot: string, one?: string, many?: string) => {
  const value = print(slot)
  return one === undefined || many === undefined ? value : value === '1' ? one : many
})

/** Fills the slots of a mark's text. An unknown slot is a mistake of the note, so it does not pass. */
export const say = (text: string, slots: Readonly<Record<string, string | number>>) => inSlots(text, (slot) => {
  if (!(slot in slots)) throw new Error(`this form knows no {${slot}}: ${text}`)
  const value = slots[slot]
  return typeof value === 'number' ? written(value) : value
})

/** A number as it stands in a drawing and in a table: 1,118, 7.5, −4. With `digits` it has that many after the point. */
export function written(value: number, digits?: number) {
  const [whole, rest] = `${digits === undefined ? Number(value.toFixed(4)) : value.toFixed(digits)}`.replace('-', '').split('.')
  const number = whole.replace(/\B(?=(?:\d{3})+$)/g, ',') + (rest ? `.${rest}` : '')
  return value < 0 && /[1-9]/.test(number) ? `−${number}` : number
}
/** A change: +4, −4, and 0 without a sign. */
export const change = (by: number, digits?: number) => { const number = written(by, digits); return by > 0 && /[1-9]/.test(number) ? `+${number}` : number }
