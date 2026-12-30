import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import KeepTogether from './KeepTogether'
import { useTouchAction } from './useTouchAction'
import { pointed, type Drawing, type Mark } from './view'

/** The column of an article, before it has been measured. */
const articleColumn = () => (typeof window === 'undefined' ? 712 : Math.min(window.innerWidth, 760) - (window.innerWidth < 768 ? 32 : 48))

/** How far a finger or the pointer may miss a mark. */
const REACH = { mouse: 14, pen: 20, touch: 30 }

const middle = (mark: Mark) => [mark.x + (mark.w ?? 0) / 2, mark.y + (mark.h ?? 0) / 2] as const

/** The mark a key leads to. Left and right go along the list, up and down to the nearest mark of the next row, or to the same thing there. */
function step({ marks, follow }: Drawing, from: number, key: string): number | null {
  if (key === 'Home') return 0
  if (key === 'End') return marks.length - 1
  if (key === 'ArrowRight') return Math.min(marks.length - 1, from + 1)
  if (key === 'ArrowLeft') return Math.max(0, from - 1)
  if (key !== 'ArrowUp' && key !== 'ArrowDown') return null
  const here = marks[from]
  const rows = [...new Set(marks.map((mark) => mark.row ?? 0))].sort((a, b) => a - b)
  const row = rows[rows.indexOf(here.row ?? 0) + (key === 'ArrowDown' ? 1 : -1)]
  if (row === undefined) return from
  const same = follow && here.same !== undefined ? marks.findIndex((mark) => mark.same === here.same && (mark.row ?? 0) === row) : -1
  if (same >= 0) return same
  const [x] = middle(here)
  return marks.reduce((best, mark, index) => (
    (mark.row ?? 0) === row && (best < 0 || Math.abs(middle(mark)[0] - x) < Math.abs(middle(marks[best])[0] - x)) ? index : best
  ), -1)
}

/**
 * The drawing of a chart: as wide as its column, and open to a mouse, a finger
 * and the keyboard in the same way. Its height comes from the data and the
 * width alone, so nothing on the page moves when it is drawn or pointed at.
 */
export default function Plot({ alt, keys, layout }: { alt: string; keys: string; layout: (width: number) => Drawing }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(articleColumn)
  const [active, setActive] = useState<{ index: number; by: 'pointer' | 'keys' } | null>(null)
  const touchAction = useTouchAction()

  useLayoutEffect(() => {
    const element = box.current
    if (!element) return undefined
    const measure = () => { if (element.clientWidth > 0) setWidth(element.clientWidth) }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const drawing = useMemo(() => layout(width), [layout, width])
  const drawn = useMemo(() => drawing.draw(), [drawing])
  const { height, marks } = drawing
  const mark = active ? marks[active.index] : undefined

  // A finger leaves nothing behind: a tap anywhere else closes the box, and so does a touch that turns out to scroll or zoom the page.
  const open = mark !== undefined
  useEffect(() => {
    if (!open) return undefined
    const elsewhere = (event: globalThis.PointerEvent) => { if (!box.current?.contains(event.target as Node)) setActive(null) }
    document.addEventListener('pointerdown', elsewhere)
    return () => document.removeEventListener('pointerdown', elsewhere)
  }, [open])

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const { left, top, width: shown } = event.currentTarget.getBoundingClientRect()
    const scale = width / shown
    const x = (event.clientX - left) * scale
    const y = (event.clientY - top) * scale
    const best = pointed(drawing, x, y, REACH[event.pointerType as keyof typeof REACH] ?? REACH.mouse)
    setActive(best < 0 ? null : { index: best, by: 'pointer' })
  }
  const press = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { setActive(null); return }
    const next = step(drawing, active?.index ?? 0, event.key)
    if (next === null || !marks.length) return
    event.preventDefault()
    setActive({ index: active ? next : 0, by: 'keys' })
  }

  return (
    <div
      ref={box}
      data-plot
      role="group"
      tabIndex={0}
      aria-label={keys}
      className="relative w-full select-none"
      style={{ height, touchAction }}
      onPointerDown={point}
      onPointerMove={point}
      onPointerCancel={() => setActive(null)}
      onPointerLeave={(event) => { if (event.pointerType === 'mouse') setActive(null) }}
      onKeyDown={press}
      onFocus={(event) => { if (event.currentTarget.matches(':focus-visible') && marks.length) setActive((now) => now ?? { index: 0, by: 'keys' }) }}
      onBlur={() => setActive(null)}
    >
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} role="img" aria-label={alt} className="block overflow-visible">
        {drawn}
        {mark?.trace && <path data-trace d={mark.trace} transform={`translate(0 ${mark.down ?? 0})`} fill="none" strokeWidth={mark.wide === undefined ? 1.5 : mark.wide + 1.5} strokeLinejoin="round" className="stroke-dash-heading" />}
        {mark?.same !== undefined && marks.map((other, index) => (other.same === mark.same && other !== mark ? <Ring key={index} mark={other} thin /> : null))}
        {mark && <Ring mark={mark} inView={active?.by === 'keys'} />}
      </svg>
      {mark && <Tip mark={mark} width={width} />}
      <span className="sr-only" role="status">{mark && active?.by === 'keys' ? `${mark.value}. ${mark.name}` : ''}</span>
    </div>
  )
}

/** The frame around the mark in hand. `thin` is for the same thing somewhere else in the drawing. A mark with a trace is lit by that, and its frame only says where it is. With `inView` the page follows it, before the box looks for a place beside it. */
function Ring({ mark, thin = false, inView = false }: { mark: Mark; thin?: boolean; inView?: boolean }) {
  const ring = useRef<SVGCircleElement & SVGRectElement>(null)
  useLayoutEffect(() => { if (inView) ring.current?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' }) }, [mark, inView])
  const look = { ref: ring, fill: 'none', strokeWidth: mark.trace ? 0 : thin ? 1 : 1.5, className: 'stroke-dash-heading', ...(thin ? { 'data-same': true } : { 'data-ring': true }) }
  return mark.w === undefined
    ? <circle cx={mark.x} cy={mark.y} r={(mark.r ?? 4) + (thin ? 2 : 3)} {...look} />
    : <rect x={mark.x - 2} y={mark.y - 2} width={mark.w + 4} height={(mark.h ?? 0) + 4} rx="3" {...look} />
}

/** The box beside the mark in hand. It stays inside the drawing's width, so it can never push the page wider. */
export function Tip({ mark, width }: { mark: Mark; width: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null)
  useLayoutEffect(() => {
    if (!box.current) return
    const { offsetWidth, offsetHeight } = box.current
    const [x] = middle(mark)
    const top = mark.y - (mark.w === undefined ? mark.r ?? 0 : 0)
    const bottom = mark.y + (mark.w === undefined ? mark.r ?? 0 : mark.h ?? 0)
    const [above, below] = [top - offsetHeight - 10, bottom + 10]
    // Above the mark. Below it where the head of the page would cover it, or where it would reach far over the top of
    // the drawing. A mark that leaves no room on either side has it inside.
    const drawn = box.current.offsetParent?.getBoundingClientRect().top ?? 0
    const edge = (name: string) => document.querySelector(name)?.getBoundingClientRect()
    const head = edge('header')?.bottom ?? 0
    const room = drawn + below + offsetHeight <= (edge('[data-bottom-bar]')?.top || window.innerHeight)
    const covered = drawn + above < head
    setPlace({ left: Math.max(0, Math.min(width - offsetWidth, x - offsetWidth / 2)), top: room && (covered || above < -28) ? below : covered ? head - drawn + 8 : above })
  }, [mark, width])
  return (
    <div
      ref={box}
      data-tip
      aria-hidden="true"
      className="pointer-events-none absolute z-10 w-max rounded-md border border-dash-border-active bg-dash-modal px-2.5 py-2 text-[12px]/[1.55] shadow-lg break-keep text-dash-text-secondary chart-no-print"
      style={{ left: place?.left ?? 0, top: place?.top ?? 0, visibility: place ? 'visible' : 'hidden', maxWidth: Math.min(260, width) }}
    >
      <div className="font-semibold text-dash-heading"><KeepTogether>{mark.value}</KeepTogether></div>
      <div><KeepTogether>{mark.name}</KeepTogether></div>
    </div>
  )
}
