import { motion } from 'framer-motion'
import InfoTooltip from '../common/InfoTooltip'
import { useTheme } from '../../contexts/ThemeContext'
import { tooltipTexts } from '../../data/tooltipTexts'
import { substituteTaskTotal } from '../../lib/textFormat'
import type { ExperimentEntry } from '../../types/report'

/** Four numbers over all runs of the list below them. */
export default function RunNumbers({ experiments, totalTasks }: { experiments: ExperimentEntry[]; totalTasks: number }) {
  const { isDark } = useTheme()
  const bestRate = experiments.length > 0 ? Math.max(...experiments.map((e) => e.success_rate_pct)) : 0
  // "Best" over the runs that measured a score. A run whose tasks all errored
  // carries null, and `Math.max` reads a null as 0 — harmless for the maximum
  // itself, but it means a board with nothing but unmeasured runs would announce
  // a best score of 0.00 rather than admitting it has none. When at least one
  // run measured something this is the same maximum it always was.
  const measuredQaScores = experiments
    .map((e) => e.avg_qa_score)
    .filter((v): v is number => v != null)
  const bestQA = measuredQaScores.length > 0 ? Math.max(...measuredQaScores) : null
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-4 mb-6">
      {[
        {
          label: 'Best own score',
          value: bestQA == null ? '—' : bestQA.toFixed(2),
          unit: 'out of 10',
          tooltip: tooltipTexts.kpi.bestQaScore,
          valueColor: 'text-dash-warn',
          accentColor: 'hsl(var(--dash-warn))',
          tooltipDir: 'right' as const,
        },
        {
          label: 'Most tasks finished',
          value: `${bestRate.toFixed(1)}%`,
          unit: `of ${totalTasks} tasks`,
          tooltip: tooltipTexts.kpi.bestSuccessRate,
          valueColor: 'text-dash-good',
          accentColor: 'hsl(var(--dash-good))',
          tooltipDir: 'right' as const,
        },
        {
          label: 'Experiments',
          value: experiments.length,
          unit: 'total',
          tooltip: substituteTaskTotal(tooltipTexts.kpi.experiments, totalTasks),
          valueColor: 'text-dash-heading',
          accentColor: 'hsl(var(--dash-accent))',
          tooltipDir: 'right' as const,
        },
        {
          label: 'Tasks Evaluated',
          value: experiments.length > 0 ? totalTasks : 0,
          unit: 'in a full run',
          tooltip: tooltipTexts.kpi.tasksEvaluated,
          valueColor: 'text-dash-heading',
          accentColor: 'hsl(var(--dash-accent))',
          tooltipDir: 'left' as const,
        },
      ].map((kpi, idx) => (
        <motion.div
          key={idx}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          whileHover={{ y: -2 }}
          transition={{ delay: idx * 0.05, type: 'spring', stiffness: 400, damping: 25 }}
          className="relative rounded-xl bg-dash-card border border-dash-border p-3 md:p-5 transition-shadow duration-200"
          style={{
            boxShadow: isDark
              ? '0 1px 3px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.04)'
              : '0 1px 3px rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.04)',
          }}
        >
          {/* Accent bar */}
          <div
            className="absolute right-0 top-0 bottom-0 w-1 rounded-r-xl"
            style={{ backgroundColor: kpi.accentColor, opacity: 0.6 }}
          />
          <p className="text-xs font-semibold text-dash-text-muted uppercase tracking-wider mb-1 min-h-8 md:mb-2 md:min-h-0 flex items-center gap-1">
            {kpi.label}
            <InfoTooltip content={kpi.tooltip} position={kpi.tooltipDir} />
          </p>
          <p className={`text-lg md:text-2xl font-semibold font-mono mb-1 ${kpi.valueColor}`}>
            {typeof kpi.value === 'number' ? kpi.value : kpi.value}
          </p>
          <p className="text-xs text-dash-text-faint">{kpi.unit}</p>
        </motion.div>
      ))}
    </div>
  )
}
