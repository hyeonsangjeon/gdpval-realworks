import { monthName, monthsIn, placeOf, type Panel } from './readRuns'

/** The frame that both date charts stand in: one box for each stretch of days, its name above it, the lines of the scale and the months. */
export default function DateAxis({ axis, names, ticks, y, top, bottom }: { axis: readonly Panel[]; names: readonly string[]; ticks: readonly number[]; y: (value: number) => number; top: number; bottom: number }) {
  return (
    <>
      {ticks.map((tick) => <text key={tick} x={axis[0].x - 7} y={y(tick) + 4} textAnchor="end" className="fill-dash-text-muted text-[12px]">{tick}</text>)}
      {axis.map((panel, index) => {
        const months = monthsIn(panel)
        // The name of every month where there is room, else of every second or third.
        const every = Math.max(1, Math.ceil((30 * months.length) / (panel.width - 2 * panel.room)))
        return (
          <g key={panel.from}>
            <text x={panel.x} y={12} className="fill-dash-text-secondary text-[13px]">{names[index]}</text>
            {ticks.map((tick) => <line key={tick} data-tick={tick} x1={panel.x} x2={panel.x + panel.width} y1={y(tick)} y2={y(tick)} className="stroke-dash-border-subtle" />)}
            <rect data-frame x={panel.x} y={top} width={panel.width} height={bottom - top} fill="none" className="stroke-dash-border" />
            {months.map((date, at) => {
              const x = placeOf(date, axis)
              return (
                <g key={date}>
                  <line data-month={date} x1={x} x2={x} y1={bottom} y2={bottom + 5} className="stroke-dash-border-active" />
                  {at % every === 0 && x + 24 < panel.x + panel.width + 6 && <text x={x + 1} y={bottom + 18} className="fill-dash-text-muted text-[12px]">{monthName(date).slice(0, 3)}</text>}
                </g>
              )
            })}
          </g>
        )
      })}
    </>
  )
}
