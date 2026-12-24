import { SOFT, softOf, inkOn, paint, paintAmount, type LegendItem, type Look, type Role, type State } from '../view'
import { Hatch } from './parts'

/*
 * How a state is drawn: its squares, its dots, and the key to them in the
 * legend, so that all of them look the same in every form. What each `look`
 * means is in view.ts.
 */

export interface Box { x: number; y: number; w: number; h: number }
/** What the colour and the look of a thing hang on. A `State` and a `LegendItem` both have it. */
type Drawn = { readonly role?: Role; readonly amount?: number; readonly look?: Look }

const STRENGTH: Record<Look, number> = { solid: 1, crossed: 1, round: 1, half: 0.4, soft: SOFT, framed: 0.25, outline: 0, cross: 0 }
export const lookOf = ({ role, look }: Drawn): Look => look ?? (role === 'none' ? 'outline' : 'solid')
const paintOf = ({ role = 'ink', amount }: Drawn) => (amount === undefined ? paint(role) : paintAmount(amount))
export const strengthOf = (state: Drawn) => STRENGTH[lookOf(state)]
/** The same as the drawing writes it: nothing where it is full. */
export const opacityOf = (state: Drawn) => (lookOf(state) === 'soft' && state.role ? softOf(state.role) : strengthOf(state) < 1 ? strengthOf(state) : undefined)
/** Whether it is a frame around nothing. */
export const isHollow = (state: Drawn) => ['outline', 'cross'].includes(lookOf(state))

/** The gray of a line or a small dot. A thin mark in 'context' is too pale to be read, and in 'context-strong' it is louder than the coloured one beside it. */
export const thin = (role: Role): Role => (role === 'context' ? 'none' : role)

/** The keys to some states, each drawn like its marks. */
export const legendOf = (states: readonly State[], shape?: LegendItem['shape']): LegendItem[] => states.map(({ key, name, ...drawn }) => ({ ...drawn, name: key ?? name, shape }))

const round = (value: number) => Number(value.toFixed(2))
const outlineOf = ({ x, y, w, h }: Box, inset: number) => {
  const r = Math.min(w, h) < 5 ? 0 : round(Math.max(0, Math.min(3, Math.min(w, h) * 0.16) - inset / 2))
  const [across, down] = [round(w - 2 * inset - 2 * r), round(h - 2 * inset - 2 * r)]
  if (!r) return `M${round(x + inset)} ${round(y + inset)}h${across}v${down}h${-across}z`
  return `M${round(x + inset + r)} ${round(y + inset)}h${across}q${r} 0 ${r} ${r}v${down}q0 ${r} ${-r} ${r}h${-across}q${-r} 0 ${-r} ${-r}v${-down}q0 ${-r} ${r} ${-r}z`
}
/** Dots as one path, so that 220 of them are one node. */
export const discs = (dots: readonly { x: number; y: number }[], r: number) => dots.map(({ x, y }) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join('')

/** All the squares of one state, as one path or two. On paper a plain one gets a pattern, unless there is a number in it: that could not be read any more. */
export function Boxes({ state, boxes, numbered = false }: { state: Drawn; boxes: readonly Box[]; numbered?: boolean }) {
  if (!boxes.length) return null
  const look = lookOf(state)
  const strength = STRENGTH[look]
  const framed = look === 'framed' || look === 'outline' || look === 'cross'
  const d = boxes.map((box) => (look === 'round' ? discs([{ x: box.x + box.w / 2, y: box.y + box.h / 2 }], round(Math.min(box.w, box.h) / 2)) : outlineOf(box, framed ? 0.75 : 0))).join('')
  const crosses = (look === 'cross' || look === 'crossed') && boxes.map(({ x, y, w, h }) => {
    const arm = Math.min(w, h) * (look === 'cross' ? 0.2 : 0.24)
    const [cx, cy] = [x + w / 2, y + h / 2]
    return `M${round(cx - arm)} ${round(cy - arm)}l${round(2 * arm)} ${round(2 * arm)}m0 ${round(-2 * arm)}l${round(-2 * arm)} ${round(2 * arm)}`
  }).join('')
  return (
    <>
      <path d={d} fill={strength ? paintOf(state) : 'none'} fillOpacity={strength ? opacityOf(state) : undefined} {...(framed ? { stroke: paintOf(state), strokeWidth: 1.5 } : {})} />
      {/* A cross tells it on paper too, so only a plain square needs the pattern. */}
      {strength === 1 && !crosses && !numbered && state.role && <Hatch d={d} role={state.role} />}
      {crosses && <path d={crosses} fill="none" stroke={look === 'crossed' && state.role && state.role !== 'none' ? inkOn(state.role) : paintOf(state)} strokeWidth="1.5" strokeLinecap="round" />}
    </>
  )
}

/** A frame around one square, with a little air inside, so that it can be seen on any colour. */
export const Ring = ({ box: { x, y, w, h } }: { box: Box }) => (
  <>
    <rect x={x - 0.75} y={y - 0.75} width={w + 1.5} height={h + 1.5} rx="3" fill="none" strokeWidth="1.5" className="stroke-dash-page" />
    <rect x={x - 2.25} y={y - 2.25} width={w + 4.5} height={h + 4.5} rx="4" fill="none" strokeWidth="1.75" className="stroke-dash-heading" />
  </>
)

/** One dot. A hollow or framed state is a ring, with the page showing through. */
export const Dot = ({ state, x, y, r }: { state: Drawn; x: number; y: number; r: number }) => (
  strengthOf(state) < SOFT
    ? <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={(r - 0.75).toFixed(2)} strokeWidth="1.5" stroke={paintOf(state)} className="fill-dash-page" />
    : <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={r.toFixed(2)} fill={paintOf(state)} fillOpacity={opacityOf(state)} />
)

/** What an average is, beside the bar that is the middle value. It is open, so that no dot under it is lost. */
export const Diamond = ({ x, y }: { x: number; y: number }) => {
  const d = `M${x.toFixed(1)} ${(y - 5.5).toFixed(1)}l5.5 5.5l-5.5 5.5l-5.5 -5.5z`
  return <><path d={d} fill="none" strokeWidth="4" strokeLinejoin="round" className="stroke-dash-page" /><path d={d} fill="none" strokeWidth="1.75" strokeLinejoin="round" className="stroke-dash-heading" /></>
}

/** The sign of one key, in a square of 12 px. */
export function KeySign({ shape = 'box', ...drawn }: LegendItem) {
  const line = { fill: 'none', stroke: paintOf(drawn), strokeWidth: 2.5 }
  if (shape === 'line') return <path d="M0 6h12" {...line} />
  if (shape === 'tick') return <path d="M6 0v12" {...line} strokeWidth={2} />
  if (shape === 'rule') return <path d="M0 6h12" fill="none" strokeWidth="1.5" strokeDasharray="5 2" className="stroke-dash-text-secondary" />
  if (shape === 'cross') return <path d="M2 2L10 10M10 2L2 10" {...line} strokeWidth={2} />
  if (shape === 'cover') return <path d="M0.5 3h11v8" {...line} strokeWidth={1.5} />
  if (shape === 'diamond') return drawn.role ? <path d="M6 0.8L11.2 6L6 11.2L0.8 6Z" {...(isHollow(drawn) ? { ...line, strokeWidth: 1.5 } : { fill: paintOf(drawn) })} /> : <Diamond x={6} y={6} />
  if (shape === 'dot') return <Dot state={drawn} x={6} y={6} r={5} />
  return <Boxes state={drawn} boxes={[{ x: 0, y: 0, w: 12, h: 12 }]} />
}
