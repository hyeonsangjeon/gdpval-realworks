import { Info, ShieldAlert } from 'lucide-react'
import { routeProvenanceNotice } from '../lib/gradeProvenance.js'

interface ProvenanceBadgeProps {
  /** `source_azure_ai_provenance_status` as carried by the grade projection. */
  status: string | null | undefined
  /** The grade's `experiment_id`; a GitHub Copilot experiment gets its own label. */
  experimentId?: string | null
  /** `9px` matches the dashboard grade cards; `10px` matches the grades list. */
  size?: 'xs' | 'sm'
}

/**
 * Marks a grade whose source inference run has no verifiable route provenance,
 * or whose solve ran through GitHub Copilot instead of an Azure AI deployment.
 * Renders nothing for every other status, including the `null` that grades
 * predating the field carry — see `src/lib/gradeProvenance.js`.
 */
export default function ProvenanceBadge({
  status,
  experimentId,
  size = 'sm',
}: ProvenanceBadgeProps) {
  const notice = routeProvenanceNotice(status, experimentId)
  if (!notice) return null

  const text = size === 'xs' ? 'text-[9px]' : 'text-[10px]'
  const icon = size === 'xs' ? 'w-2.5 h-2.5' : 'w-3 h-3'
  const isGhcp = notice.kind === 'ghcp-route'
  // amber-700 / sky-700 in light keep this ≥4.5:1 on the /10 fill; the 10px
  // bold text is too small to qualify for the large-text exemption.
  const tone = isGhcp
    ? 'bg-sky-500/10 border-sky-500/30 text-sky-700 dark:text-sky-400'
    : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400'
  const Icon = isGhcp ? Info : ShieldAlert

  return (
    <span
      className={
        `inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border ${tone} ` +
        `${text} font-bold uppercase tracking-wider`
      }
      title={notice.description}
    >
      <Icon className={icon} />
      {notice.label}
    </span>
  )
}
