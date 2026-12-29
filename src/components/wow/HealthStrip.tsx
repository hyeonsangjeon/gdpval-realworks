import { motion } from 'framer-motion'
import { AlertTriangle } from 'lucide-react'
import { Card, CardContent } from '../ui/card'
import InfoTooltip from '../common/InfoTooltip'
import { tooltipTexts } from '../../data/tooltipTexts'
import { fmtPct, fmtLatency } from '../../lib/format'
import type { GradeSummaryV1 } from '../../types/grade'
import {
  JUDGE_ITEMS_DESCRIBED,
  PRECHECK_ITEMS_DESCRIBED,
  readJudgeErrorRate,
  readWowRate,
} from './rateReading'

interface Props {
  summaryV1: GradeSummaryV1
  delay?: number
}

interface PillProps {
  label: string
  value: string
  alert?: boolean
  tooltip?: string
}

function Pill({ label, value, alert, tooltip }: PillProps) {
  return (
    <span
      className={
        'inline-flex items-center gap-1.5 px-2 py-1 rounded-md border ' +
        (alert
          ? 'border-dash-bad/30 bg-dash-bad/10 text-dash-bad'
          : 'border-border/50 bg-background/30 text-foreground')
      }
      title={tooltip}
    >
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold">{value}</span>
    </span>
  )
}

function NeutralPill({ label, value, tooltip }: { label: string; value: string; tooltip?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground" title={tooltip}>
      <span>{label}</span>
      <span className="text-foreground font-semibold">{value}</span>
    </span>
  )
}

export default function HealthStrip({ summaryV1, delay = 0 }: Props) {
  const wow = summaryV1.wow ?? null
  const cost = summaryV1.cost ?? null
  // The alert already refused to fire on an absent rate; this reads it through
  // the shared rule so the one surface that got it wrong and the one that got
  // it right cannot drift apart again, and so the tooltip says which it is.
  const err = readJudgeErrorRate(wow?.judge_error_rate, wow?.item_counts?.judge_items)
  // `fmtPct` cannot tell a measured 0% from a rate divided by nothing, and
  // these two pills are the ones that get divided by nothing: 20 of the 33
  // published grades carry `precheck_pass_rate: 0.0`, and now that #393 and
  // #399 have recovered `item_counts` all 20 can be checked — all 20 counted
  // no precheck items, and not one is a run where prechecks ran and failed.
  // (This first read 81 of 94, which folded in the 61 `_shards/` payloads;
  // those are published nowhere and record no denominator at all.)
  const precheck = readWowRate(
    wow?.precheck_pass_rate,
    wow?.item_counts?.precheck_items,
    PRECHECK_ITEMS_DESCRIBED,
  )
  const judge = readWowRate(
    wow?.judge_pass_rate,
    wow?.item_counts?.judge_items,
    JUDGE_ITEMS_DESCRIBED,
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      className="mb-6"
    >
      <Card className="bg-card/30 backdrop-blur border-border">
        <CardContent className="py-3 px-4">
          <div className="flex items-center gap-2 mb-2">
            {err.alert && <AlertTriangle className="h-3.5 w-3.5 text-dash-bad" />}
            <span className="text-sm font-semibold text-foreground">
              The work of the judge
            </span>
            <InfoTooltip content={tooltipTexts.health.row} />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] tabular-nums">
            <Pill
              label="Lines that the judge could not mark"
              value={err.value}
              alert={err.alert}
              tooltip={
                err.caveat
                  ? `${tooltipTexts.health.judgeErrorRate} — ${err.caveat}`
                  : tooltipTexts.health.judgeErrorRate
              }
            />
            <NeutralPill
              label="Lines met, by the judge"
              value={judge.fraction === null ? '—' : fmtPct(judge.fraction)}
              tooltip={
                judge.caveat
                  ? `${tooltipTexts.health.judgePassRate} — ${judge.caveat}`
                  : tooltipTexts.health.judgePassRate
              }
            />
            <NeutralPill
              label="by a fixed check"
              value={precheck.fraction === null ? '—' : fmtPct(precheck.fraction)}
              tooltip={
                precheck.caveat
                  ? `${tooltipTexts.health.precheckPassRate} — ${precheck.caveat}`
                  : tooltipTexts.health.precheckPassRate
              }
            />
            <NeutralPill
              label="Calls to the judge"
              value={cost?.total_judge_calls != null ? cost.total_judge_calls.toLocaleString('en-US') : '—'}
              tooltip={tooltipTexts.health.judgeCalls}
            />
            <NeutralPill
              label="Time of all calls together"
              value={fmtLatency(cost?.total_judge_latency_sec)}
              tooltip={tooltipTexts.health.judgeLatency}
            />
            {summaryV1.calibration_mae != null && (
              <NeutralPill label="Own score against the judge" value={`${summaryV1.calibration_mae.toFixed(1)} points apart`} tooltip={tooltipTexts.health.calibrationMae} />
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}
