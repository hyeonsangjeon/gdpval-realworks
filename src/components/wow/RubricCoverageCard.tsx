import { Layers } from 'lucide-react'
import WowCard from './WowCard'
import type { WowSummary } from '../../types/grade'
import { tooltipTexts } from '../../data/tooltipTexts'
import { RUBRIC_ITEMS_DESCRIBED, readWowRate } from './rateReading'

interface Props {
  wow: WowSummary
  delay?: number
}

export default function RubricCoverageCard({ wow, delay = 0 }: Props) {
  // `item_counts.rubric_items` is the denominator, and without it a headline of `0.0%` is indistinguishable
  // from a run that averaged over nothing.
  const reading = readWowRate(
    wow.rubric_item_coverage_avg,
    wow.item_counts?.rubric_items,
    RUBRIC_ITEMS_DESCRIBED,
  )
  const lines = wow.item_counts?.rubric_items
  const sub = reading.caveat ?? `The share of the ${lines?.toLocaleString('en-US')} lines that ${wow.item_counts?.precheck_items ? 'were' : 'the judge'} marked.`
  return (
    <WowCard
      title="Lines of the checklists that were met"
      value={reading.value}
      sub={sub}
      tooltip={tooltipTexts.wow.rubricCoverage}
      icon={<Layers className="w-4 h-4 text-dash-accent" />}
      delay={delay}
    />
  )
}
