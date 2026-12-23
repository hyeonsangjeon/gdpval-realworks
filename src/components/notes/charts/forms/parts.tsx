import { paint, type Role } from '../view'

export const TEXT = 'fill-dash-text-secondary text-[12px]'
export const STRONG = 'fill-dash-heading text-[12px] font-semibold'
export const TICK = 'fill-dash-text-secondary text-[11px]'
/** The air between two marks that touch. */
export const GAP = 2

export interface Part { role: Role; name: string }
/** The text of a mark: the value, then what it is the value of. Each form says which `{slots}` it fills. */
export interface MarkText { value: string; name: string }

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

/** The share of a part, as a mark says it. */
export const percent = (part: number, whole: number) => `${((100 * part) / whole).toFixed(1)}%`

/** The outline of a box, for the pattern over it. */
export const boxPath = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`
export { paint }
