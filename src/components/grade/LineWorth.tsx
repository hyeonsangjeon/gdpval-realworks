import { useCallback } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import { plural } from '../results/readResults'
import type { WowSummary } from '../../types/grade'
import { tooltipTexts } from '../../data/tooltipTexts'
import InfoTooltip from '../common/InfoTooltip'

/** Fewer lines than this say nothing about the lines of that worth. */
const FEW = 20
const [TOP, FLOOR, LEFT] = [14, 176, 40]

/** How often a line of the checklist was met, for each number of points that a line can be worth. The larger the dot, the more lines. */
export default function LineWorth({ wow }: { wow: WowSummary }) {
  const points = wow.rubric_severity_curve
  const layout = useCallback((width: number): Drawing => {
    const some = points ?? []
    const step = (width - LEFT - 12) / Math.max(1, some.length)
    const most = Math.max(1, ...some.map(({ n_items }) => n_items))
    const at = some.map(({ weight, n_items, pass_rate }, index) => ({ weight, lines: n_items, rate: pass_rate * 100, x: LEFT + 6 + (index + 0.5) * step, y: FLOOR - pass_rate * (FLOOR - TOP), r: 3.5 + 8 * Math.sqrt(n_items / most) }))
    const every = Math.ceil(26 / step)
    return {
      height: FLOOR + 42,
      marks: at.map(({ weight, lines, rate, x, y, r }) => ({ x, y, r: r + 1, value: `${rate.toFixed(0)}% of ${plural(lines, 'line')}`, name: `worth ${plural(weight, 'point').replace('-', '−')}` })),
      draw: () => (
        <>
          {[0, 50, 100].map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={width} y1={FLOOR - (tick / 100) * (FLOOR - TOP)} y2={FLOOR - (tick / 100) * (FLOOR - TOP)} className="stroke-dash-border-subtle" />
              <text x={LEFT - 6} y={FLOOR - (tick / 100) * (FLOOR - TOP) + 4} textAnchor="end" className="fill-dash-text-muted text-[12px]">{tick}%</text>
            </g>
          ))}
          {at.map(({ weight, lines, x, y, r }, index) => (
            <g key={weight}>
              <circle cx={x} cy={y} r={r} strokeWidth={1.8} className={`stroke-dash-accent ${lines < FEW ? 'fill-dash-card' : 'fill-dash-accent'}`} />
              {index % every === 0 && <text x={x} y={FLOOR + 18} textAnchor="middle" className="fill-dash-text-muted text-[12px]">{String(weight).replace('-', '−')}</text>}
            </g>
          ))}
          <text x={LEFT} y={FLOOR + 37} className="fill-dash-text-muted text-[12px]">points that a line is worth</text>
        </>
      ),
    }
  }, [points])
  if (!points?.length) return null
  return (
    <div className="rounded-md border border-dash-border-subtle p-4">
      <h4 className="flex items-center gap-2 text-sm font-semibold text-dash-heading">How often a line was met, by its points <InfoTooltip content={tooltipTexts.wow.rubricSeverity} position="top" /></h4>
      <p className="mb-2 mt-1 text-[13px] text-dash-text-secondary">A larger dot stands for more lines. A hollow one stands for fewer than {FEW}, too few to read.</p>
      <Plot layout={layout} alt={`The share of the lines that were met, by the points of a line: ${points.map(({ weight, n_items, pass_rate }) => `${weight}: ${(pass_rate * 100).toFixed(0)}% of ${n_items}`).join(', ')}.`} keys="Lines by their points. Use the arrow keys to go from one to the next." />
    </div>
  )
}
