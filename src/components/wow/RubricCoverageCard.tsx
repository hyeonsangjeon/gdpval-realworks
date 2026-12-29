import { Layers } from 'lucide-react'
import WowCard from './WowCard'
import type { WowSummary } from '../../types/grade'
import { tooltipTexts } from '../../data/tooltipTexts'
import { RUBRIC_ITEMS_DESCRIBED, readWowRate } from './rateReading'

interface Props {
  wow: WowSummary
  totalItems?: number
  delay?: number
}

export default function RubricCoverageCard({ wow, totalItems, delay = 0 }: Props) {
  // `totalItems` is counted off the task rows and is not this rate's
  // denominator — the producer leaves `score_excluded` items out of the
  // average — which is why the prose says `~`. `item_counts.rubric_items` is
  // the denominator, and without it a headline of `0.0%` is indistinguishable
  // from a run that averaged over nothing.
  const reading = readWowRate(
    wow.rubric_item_coverage_avg,
    wow.item_counts?.rubric_items,
    RUBRIC_ITEMS_DESCRIBED,
  )
  const itemsLabel = totalItems && totalItems > 0
    ? ` across ~${totalItems.toLocaleString('en-US')} lines`
    : ''
  const sub = reading.fraction === null
    ? `We score every line of the checklists. ${reading.caveat}`
    : reading.caveat
      ? `We score every line of the checklists: ${reading.value} on average${itemsLabel}. ${reading.caveat}`
      : `We score every line of the checklists: ${reading.value} on average${itemsLabel}.`
  return (
    <WowCard
      title="Average share of a checklist line that was met"
      value={reading.value}
      sub={sub}
      tooltip={tooltipTexts.wow.rubricCoverage}
      icon={<Layers className="w-4 h-4 text-dash-accent" />}
      delay={delay}
    />
  )
}
