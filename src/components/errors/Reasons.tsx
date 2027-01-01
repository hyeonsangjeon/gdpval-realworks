import type { ReactNode } from 'react'
import type { Reason } from './readErrors'
import './reasons.css'

export const whyColour = (reason: string) => `var(--why-${reason})`

/**
 * A square, or a part of a bar, for tasks without an answer. Two of the reasons have
 * a shape of their own. "Something else" is filled on one side of its diagonal, as
 * its grey is close to the black of a limit. Where the run recorded no reason, there
 * is a thick outline with a dot. A part too thin for a shape is filled as a whole.
 */
export function Square({ x, y, w, h = w, reason }: { x: number; y: number; w: number; h?: number; reason: string }) {
  // Parts of one width look alike, whatever the last digit of the division says.
  const shaped = w >= 5 - 1e-9
  if (reason === 'none') {
    return shaped
      ? <g data-square="none"><rect x={x + 0.75} y={y + 0.75} width={w - 1.5} height={h - 1.5} rx={1.5} fill="none" strokeWidth={1.5} className="stroke-dash-text" /><circle cx={x + w / 2} cy={y + h / 2} r={Math.min(w, h) / 7} className="fill-dash-text" /></g>
      : <rect data-square="none" x={x} y={y} width={w} height={h} className="fill-dash-text" />
  }
  return (
    <g data-square={reason}>
      <rect x={x} y={y} width={w} height={h} rx={1.5} fill={whyColour(reason)} />
      {reason === 'other' && shaped && <path d={`M${x + w - 1} ${y + 1.6}V${y + h - 1}H${x + 1.6}Z`} className="fill-dash-card" />}
    </g>
  )
}

/** How strong the outline of a finished task is: seen on the card, and still quieter than any reason beside it. */
export const OUTLINE = 0.75
/** A task that the run finished, where a drawing also shows those. */
export const Finished = ({ x, y, w, h = w }: { x: number; y: number; w: number; h?: number }) => <rect data-square="finished" x={x + 0.5} y={y + 0.5} width={w - 1} height={h - 1} rx={1.5} fill="none" strokeOpacity={OUTLINE} className="stroke-dash-text-muted" />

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
