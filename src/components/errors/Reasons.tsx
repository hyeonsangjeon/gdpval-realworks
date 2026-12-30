import type { ReactNode } from 'react'
import type { Reason } from './readErrors'
import './reasons.css'

export const whyColour = (reason: string) => `var(--why-${reason})`

/** A square for one task without an answer. Hollow where the run recorded no reason. */
export const Square = ({ x, y, w, h = w, reason }: { x: number; y: number; w: number; h?: number; reason: string }) => (
  reason === 'none'
    ? <rect x={x + 0.75} y={y + 0.75} width={w - 1.5} height={h - 1.5} rx={1.5} fill="none" strokeWidth={1.5} className="stroke-dash-text" />
    : <rect x={x} y={y} width={w} height={h} rx={1.5} fill={whyColour(reason)} />
)

/** A task that the run finished, where a drawing also shows those. */
export const Finished = ({ x, y, w, h = w }: { x: number; y: number; w: number; h?: number }) => <rect x={x + 0.5} y={y + 0.5} width={w - 1} height={h - 1} rx={1.5} fill="none" className="stroke-dash-border-active" />

type Counted = Reason & { tasks: number }
/** The colours with their reasons, and how many tasks each of them stands for. */
export function Key({ reasons, children }: { reasons: readonly Counted[]; children?: (reason: Counted) => ReactNode }) {
  return (
    <ul data-key className={children ? 'grid gap-x-5 gap-y-1.5 sm:grid-cols-2 xl:grid-cols-1' : 'mb-4 flex flex-wrap gap-x-5 gap-y-1.5'}>
      {reasons.map((reason) => (
        <li key={reason.id} data-reason={reason.id} className="flex items-start gap-1.5 text-[13px]/[1.3] text-dash-text">
          <svg aria-hidden="true" width="12" height="12" className="mt-[2.5px] shrink-0"><Square x={0} y={0} w={12} reason={reason.id} /></svg>
          {children ? children(reason) : <span>{reason.name}{'\u00a0'}<span className="tabular-nums text-dash-text-muted">{reason.tasks}</span></span>}
        </li>
      ))}
    </ul>
  )
}
