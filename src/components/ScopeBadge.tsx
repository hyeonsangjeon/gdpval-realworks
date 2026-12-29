import { BookOpen, CheckCircle, CircleDashed } from 'lucide-react'
import InfoTooltip from './common/InfoTooltip'
import { tooltipTexts } from '../data/tooltipTexts'

interface ScopeBadgeProps {
  scope: 'self_assessed_pre_grading' | 'graded' | 'graded_v1' | 'legacy_demo'
}

/**
 * Whether one run has been judged. It belongs beside that run, never in the
 * site header: there it copied the newest run's `report_scope`, a field that is
 * written when the tasks are solved and never changes, and so said that grades
 * were still awaited on a site that shows them.
 */
export default function ScopeBadge({ scope }: ScopeBadgeProps) {
  if (scope === 'legacy_demo') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-dash-border text-[11px] text-dash-text-muted">
        <BookOpen className="w-3.5 h-3.5" aria-hidden />
        Old demo data
      </span>
    )
  }

  if (scope === 'graded_v1' || scope === 'graded') {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-emerald-600/40 text-[11px] text-emerald-700 dark:text-emerald-300"
        data-testid="run-judged"
      >
        <CheckCircle className="w-3.5 h-3.5" aria-hidden />
        Judged by an AI
        <InfoTooltip content={tooltipTexts.badge.judged} position="bottom" />
      </span>
    )
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-dash-border text-[11px] text-dash-text-muted"
      data-testid="run-not-judged"
    >
      <CircleDashed className="w-3.5 h-3.5" aria-hidden />
      Not judged
      <InfoTooltip content={tooltipTexts.badge.notJudged} position="bottom" />
    </span>
  )
}
