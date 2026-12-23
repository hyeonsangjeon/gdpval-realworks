import type { ReactNode } from 'react'

/** What a colour means, in every chart of every note. A chart asks for a meaning, never for a colour. */
export type Role = 'success' | 'failed' | 'error' | 'none' | 'a' | 'b' | 'c' | 'less' | 'more' | 'context'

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
}

export interface Drawing {
  height: number
  marks: readonly Mark[]
  /** 'x' where a reader aims at a place on the axis, not at a mark: columns and upright lines. Then the nearest column of the row answers. */
  aim?: 'x'
  draw: () => ReactNode
}

export interface LegendItem {
  role: Role
  name: string
  shape?: 'box' | 'dot' | 'line' | 'rule'
}

/** The same numbers as the drawing. The first cell of a row is its name. */
export interface TableView {
  head: readonly string[]
  rows: readonly (readonly (string | number | null)[])[]
}

/** What a form makes of a chart's data. No component: a test can ask for any width without a browser. */
export interface ChartView {
  legend?: readonly LegendItem[]
  /** How many things the chart counts. The drawing and the table both have to add up to it. */
  total?: number
  layout: (width: number) => Drawing
  table: TableView
}

/** Up to this width a chart is drawn for a phone: names stand above their rows, not beside them. */
export const PHONE = 520

/** About how wide a text is drawn. It decides whether a number fits in a bar; the browser test checks what came of it. */
export const textWidth = (text: string, size: number) => size * [...text].reduce((sum, letter) => (
  sum + (/[\u1100-\uFFDC]/.test(letter) ? 0.92 : /[A-Z%&]/.test(letter) ? 0.68 : /[.,:·'| ]/.test(letter) ? 0.3 : 0.56)
), 0)

/** Fills the slots of a mark's text. An unknown slot is a mistake of the note, so it does not pass. */
export const say = (text: string, slots: Readonly<Record<string, string | number>>) => text.replace(/\{([^}]*)\}/g, (_, slot: string) => {
  if (!(slot in slots)) throw new Error(`this form knows no {${slot}}: ${text}`)
  const value = slots[slot]
  return typeof value === 'number' ? value.toLocaleString('en-US') : value
})
