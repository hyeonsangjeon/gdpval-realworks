import { Fragment, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { AlertCircle, Brain, FileWarning, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import type { ExperimentEntry, ReportIndexEntry } from '../../types/report'
import { modelColour } from '../../lib/modelColour'
import { shortSector } from '../../lib/sectorName'
import { useIsMobile } from '../../hooks/useIsMobile'
import { parseTraceback } from '../../utils/tracebackParser'
import InfoTooltip from '../common/InfoTooltip'
import { readRetries } from './retryReading'
import SectionHint from '../common/SectionHint'
import { tooltipTexts, sectionHintTexts } from '../../data/tooltipTexts'
import { countsBeyondRun, readFileGenerationCount, readFileGenerationRate, recoveredNote, resolveFileGeneration } from './fileGenerationReading'
import { crossRunRetryNote } from '../../lib/composedReport'

/* ─── props ─── */
interface ErrorAnalysisViewProps {
  experiments: ExperimentEntry[]
  reports: ReportIndexEntry[]
}

/* ─── COMPONENT ─── */
export default function ErrorAnalysisView({ experiments, reports }: ErrorAnalysisViewProps) {
  const models = useMemo(() => new Map(experiments.map((e) => [e.short_id, e.model])), [experiments])
  /** A run has the colour of its model, as on every other page. */
  const expColor = (id: string) => modelColour(models.get(id) ?? '')
  const isMobile = useIsMobile()
  const [expandedError, setExpandedError] = useState<string | null>(null)

  const chartTooltip = {
    contentStyle: {
      background: 'hsl(var(--dash-card))',
      border: '1px solid hsl(var(--dash-border))',
      borderRadius: 8, fontSize: 12, color: 'hsl(var(--dash-text))',
    },
    itemStyle: { color: 'hsl(var(--dash-text))' },
    cursor: { fill: 'hsl(var(--dash-card-hover))' },
  }
  const gridStroke = 'hsl(var(--dash-border-subtle))'
  const tickStyle = { fill: 'hsl(var(--dash-text-muted))', fontSize: 12 }

  const sortedExps = useMemo(
    () => [...experiments].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
    [experiments],
  )

  /* ─── derived: exception type chart data (cross-experiment stacked bar) ─── */
  const exceptionChartData = useMemo(() => {
    const allTypes = new Set<string>()
    const perExp: Record<string, Record<string, number>> = {}
    for (const r of reports) {
      perExp[r.short_id] = {}
      for (const et of (r.error_tasks || [])) {
        const { type } = parseTraceback(et.error)
        perExp[r.short_id][type] = (perExp[r.short_id][type] || 0) + 1
        allTypes.add(type)
      }
    }
    return Array.from(allTypes)
      .map((type) => {
        const row: Record<string, string | number> = { name: type }
        for (const exp of sortedExps) row[exp.short_id] = perExp[exp.short_id]?.[type] || 0
        return row
      })
      .sort((a, b) => {
        const sumA = sortedExps.reduce((s, e) => s + ((a[e.short_id] as number) || 0), 0)
        const sumB = sortedExps.reduce((s, e) => s + ((b[e.short_id] as number) || 0), 0)
        return sumB - sumA
      })
  }, [reports, sortedExps])

  /* ─── derived: sector error map ─── */
  const sectorErrors = useMemo(() => {
    const map: Record<string, Record<string, number>> = {}
    for (const r of reports) {
      for (const et of (r.error_tasks || [])) {
        if (!map[et.sector]) map[et.sector] = {}
        map[et.sector][r.short_id] = (map[et.sector][r.short_id] || 0) + 1
      }
    }
    return Object.entries(map)
      .map(([sector, counts]) => ({
        sector,
        total: Object.values(counts).reduce((a, b) => a + b, 0),
        ...counts,
      }))
      .sort((a, b) => b.total - a.total)
  }, [reports])

  /* ─── derived: all error tasks with parsed type ─── */
  const allErrorTasks = useMemo(() => {
    const tasks: { expId: string; taskId: string; sector: string; occupation: string; exceptionType: string; error: string }[] = []
    for (const r of reports) {
      for (const et of (r.error_tasks || [])) {
        const { type } = parseTraceback(et.error)
        tasks.push({ expId: r.short_id, taskId: et.task_id, sector: et.sector, occupation: et.occupation, exceptionType: type, error: et.error })
      }
    }
    return tasks
  }, [reports])

  const hasErrors = reports.some((r) => (r.error_tasks?.length || 0) > 0)
  const hasNarrative = reports.some((r) => r.narrative && typeof r.narrative === 'object' && r.narrative.failure_patterns)

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      {/* ─── Section Hint ─── */}
      <SectionHint tabId="errors">{sectionHintTexts.errors}</SectionHint>

      {/* ─── 0. Summary Stats ─── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {sortedExps.map((exp) => {
          const r = reports.find((rr) => rr.short_id === exp.short_id)
          const errCount = r?.error_tasks?.length || r?.summary?.error_count || 0
          const retriedCount = r?.summary?.retried_count || 0
          const retries = readRetries(r?.recovery_stats?.resume_rounds?.per_round)
          // A composed entry's retries were a separate run; its in-run 0 is
          // said beside the cross-run count, not left to read as "none".
          const crossRunNote = exp.composed ? crossRunRetryNote(exp.composed) : null
          return (
            <motion.div key={exp.short_id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
              className="rounded-xl bg-dash-card border border-dash-border p-3"
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: expColor(exp.short_id) }} />
                <span className="text-xs font-semibold text-dash-text">{exp.short_id}</span>
                <span className="text-xs text-dash-text-faint font-mono ml-auto">{exp.model}</span>
              </div>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-3 sm:gap-2 sm:text-center">
                <div className="flex flex-row-reverse items-baseline justify-between sm:block">
                  <div className="text-base font-bold font-mono sm:text-lg text-dash-bad">{errCount}</div>
                  <div className="text-xs text-dash-text-muted flex items-center gap-0.5 sm:justify-center">Errors <InfoTooltip content={tooltipTexts.errors.errors} position="bottom" /></div>
                </div>
                <div className="flex flex-row-reverse items-baseline justify-between sm:block">
                  <div className="text-base font-bold font-mono sm:text-lg text-dash-warn">{retriedCount}</div>
                  <div className="text-xs text-dash-text-muted flex items-center gap-0.5 sm:justify-center">Retried <InfoTooltip content={tooltipTexts.errors.retried} position="bottom" /></div>
                </div>
                <div className="flex flex-row-reverse items-baseline justify-between sm:block">
                  <div className="text-base font-bold font-mono sm:text-lg text-dash-good">
                    {retries ? retries.recovered : '—'}
                  </div>
                  <div className="text-xs text-dash-text-muted flex items-center gap-0.5 sm:justify-center">Recovered <InfoTooltip content={tooltipTexts.errors.recovered} position="bottom" /></div>
                </div>
              </div>
              {crossRunNote && (
                <p className="mt-2 text-xs leading-snug text-dash-text-muted" data-testid="errors-cross-run-retry">
                  {crossRunNote}
                </p>
              )}
            </motion.div>
          )
        })}
      </div>

      {/* ─── 1. AI Insights ─── */}
      {hasNarrative && (
        <div className="rounded-xl bg-dash-card border border-dash-border p-4">
          <div className="flex items-center gap-2 mb-3">
            <Brain className="w-4 h-4 text-dash-accent" />
            <h3 className="text-sm font-semibold text-dash-text">AI Failure Insights</h3>
          </div>
          <div className="space-y-4">
            {reports.map((r) => {
              const n = r.narrative
              if (!n || typeof n !== 'object') return null
              // A report with no narrative (exp042's composition, a model-free
              // fallback) prints no empty heading.
              if (!n.failure_patterns && !n.recommendations) return null
              return (
                <div key={r.short_id} className="text-xs space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: expColor(r.short_id) }} />
                    <span className="font-semibold text-dash-text">{r.short_id}</span>
                  </div>
                  {n.failure_patterns && (
                    <div className="pl-4">
                      <div className="text-xs text-dash-text-muted uppercase mb-0.5">Failure Patterns</div>
                      <p className="text-dash-text-secondary leading-relaxed">{n.failure_patterns}</p>
                    </div>
                  )}
                  {n.recommendations && (
                    <div className="pl-4">
                      <div className="text-xs text-dash-text-muted uppercase mb-0.5">💡 Recommendations</div>
                      <p className="text-dash-text-secondary leading-relaxed whitespace-pre-line">{n.recommendations}</p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ─── 2. Exception Type Distribution ─── */}
      {hasErrors && exceptionChartData.length > 0 && (
        <div className="rounded-xl bg-dash-card border border-dash-border p-3 md:p-4">
          <h3 className="text-sm font-semibold text-dash-text mb-2">Exception Type Distribution</h3>
          <ModelKey models={models} />
          <ResponsiveContainer width="100%" height={Math.max(200, exceptionChartData.length * 36)}>
            <BarChart data={exceptionChartData} layout="vertical" margin={{ top: 5, right: isMobile ? 10 : 30, left: isMobile ? 5 : 120, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis type="number" tick={tickStyle} allowDecimals={false} />
              <YAxis dataKey="name" type="category" tick={tickStyle} width={isMobile ? 128 : 130} />
              <Tooltip {...chartTooltip} />
              {sortedExps.map((exp) => (
                <Bar key={exp.short_id} dataKey={exp.short_id} stackId="a" fill={expColor(exp.short_id)} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ─── 3. Sector Error Map ─── */}
      {sectorErrors.length > 0 && (
        <div className="rounded-xl bg-dash-card border border-dash-border p-3 md:p-4">
          <h3 className="text-sm font-semibold text-dash-text mb-2">Errors by Sector</h3>
          <ModelKey models={models} />
          <ResponsiveContainer width="100%" height={Math.max(180, sectorErrors.length * (isMobile ? 44 : 36))}>
            <BarChart data={sectorErrors} layout="vertical" margin={{ top: 5, right: isMobile ? 10 : 30, left: isMobile ? 5 : 160, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis type="number" tick={tickStyle} allowDecimals={false} />
              <YAxis dataKey="sector" type="category" tickFormatter={isMobile ? shortSector : undefined} tick={tickStyle} width={isMobile ? 116 : 150} />
              <Tooltip {...chartTooltip} />
              {sortedExps.map((exp) => (
                <Bar key={exp.short_id} dataKey={exp.short_id} stackId="a" fill={expColor(exp.short_id)} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ─── 4. Recovery Funnels (real data) ─── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {sortedExps.map((exp) => {
          const r = reports.find((rr) => rr.short_id === exp.short_id)
          const retries = readRetries(r?.recovery_stats?.resume_rounds?.per_round)
          if (!retries) {
            return (
              <motion.div key={exp.short_id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                className="rounded-xl bg-dash-card border border-dash-border p-4"
              >
                <ExpBadge id={exp.short_id} />
                <h4 className="text-xs font-semibold text-dash-text mb-3">Retried tasks</h4>
                <p className="text-xs text-dash-text-muted">
                  {(exp.composed && crossRunRetryNote(exp.composed)) || 'This run had no second round for failed tasks. Some runs repeat a try inside a task. That is not counted here.'}
                </p>
              </motion.div>
            )
          }
          const { retried, recovered, stillFailed } = retries
          const recoveredPct = retries.recoveredPct.toFixed(1)
          const failedPct = (100 - retries.recoveredPct).toFixed(1)
          return (
            <motion.div key={exp.short_id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className="rounded-xl bg-dash-card border border-dash-border p-4"
            >
              <ExpBadge id={exp.short_id} />
              <h4 className="text-xs font-semibold text-dash-text mb-3">Retried tasks</h4>
              <div className="space-y-2.5 text-xs">
                <FunnelRow label="Retried, all rounds" value={retried} color="text-dash-warn" />
                <div className="w-full h-1.5 rounded-full bg-dash-card-hover overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${recoveredPct}%`, backgroundColor: expColor(exp.short_id) }} />
                </div>
                <FunnelRow label="Recovered" value={`${recovered} (${recoveredPct}%)`} color="text-dash-good" />
                <div className="w-full h-1.5 rounded-full bg-dash-card-hover overflow-hidden">
                  <div className="h-full rounded-full bg-dash-bad transition-all duration-500" style={{ width: `${failedPct}%` }} />
                </div>
                <FunnelRow label="Did not succeed" value={`${stillFailed} (${failedPct}%)`} color="text-dash-bad" />
                {r?.summary && r.summary.error_count !== stillFailed && (
                  <p className="text-xs text-dash-text-muted">
                    {r.summary.error_count} of them ended with an error. The other {stillFailed - r.summary.error_count} gave an answer that did not pass the model's own check.
                  </p>
                )}
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* ─── 5. File Generation Risk ─── */}
      {reports.some((r) => r.file_generation || r.file_generation_recovered) && (
        <div className="rounded-xl bg-dash-card border border-dash-border p-4">
          <div className="flex items-center gap-2 mb-4">
            <FileWarning className="w-4 h-4 text-dash-warn" />
            <h3 className="text-sm font-semibold text-dash-text">File Generation Risk</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {sortedExps.map((exp) => {
              const r = reports.find((rr) => rr.short_id === exp.short_id)
              // A run whose step 5 was skipped records nothing here, but may
              // carry a count rebuilt from its artifact beside the null.
              const resolved = resolveFileGeneration(r)
              const fg = resolved.fg
              if (!fg) return null
              // A failure rate needs a denominator. Four published 220-task
              // runs record none, and the old form here — `needs_files_total >
              // 0 ? … : '0'` — gave them a 0% failure bar, which is the same
              // glyph a run earns by generating every file it owed. The reading
              // rule keeps "nothing was asked for" apart from "nothing failed".
              const beyondRun = countsBeyondRun(fg, exp.total_tasks)
              const failReading = readFileGenerationRate(fg, 'failed', exp.total_tasks)
              const noCount = beyondRun || failReading.standing === 'none-required'
              // Tasks with no row in the submission at all. They are in the
              // denominator above but were never looked at, so a failure rate
              // computed without saying so reads as a clean result.
              const absent = fg.files_absent ?? 0
              return (
                <div key={exp.short_id} className="space-y-2">
                  <ExpBadge id={exp.short_id} />
                  {resolved.recovered && (
                    <span className="ml-2 text-xs text-dash-accent" title={recoveredNote(resolved)}>
                      rebuilt after the run
                    </span>
                  )}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <div className="text-xs text-dash-text-muted">Needed</div>
                      <div className="font-mono font-semibold text-dash-text">{noCount ? '—' : readFileGenerationCount(fg.needs_files_total)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-dash-text-muted">Succeeded</div>
                      <div className="font-mono font-semibold text-dash-good">{noCount ? '—' : readFileGenerationCount(fg.files_succeeded)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-dash-text-muted">Failed</div>
                      <div className="font-mono font-semibold text-dash-bad">{noCount ? '—' : readFileGenerationCount(fg.files_failed)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-dash-text-muted">Stand-in files</div>
                      <div className="font-mono font-semibold text-dash-warn">{noCount ? '—' : readFileGenerationCount(fg.dummy_files_created)}</div>
                    </div>
                    {absent > 0 && (
                      <div className="col-span-2">
                        <div className="text-xs text-dash-text-muted">Never checked (no row in submission)</div>
                        <div className="font-mono font-semibold text-dash-warn">{absent}</div>
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-0.5">
                      <span className="text-dash-text-muted">Failure Rate</span>
                      <span
                        className={`font-mono font-semibold ${
                          failReading.standing === 'measured' ? 'text-dash-bad' : 'text-dash-text-muted'
                        }`}
                      >
                        {failReading.value}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-dash-card-hover overflow-hidden">
                      {/* No fill when there is no rate. A zero-length bar is
                          read off the track as a clean run, which is the one
                          thing an unmeasured run does not support. */}
                      {failReading.fraction !== null && (
                        <div
                          className="h-full rounded-full bg-dash-bad transition-all duration-500"
                          style={{ width: `${(failReading.fraction * 100).toFixed(1)}%` }}
                        />
                      )}
                    </div>
                    {failReading.caveat && (
                      <div className="mt-1 text-xs leading-snug text-dash-text-muted">
                        {failReading.caveat}
                      </div>
                    )}
                    {failReading.standing === 'measured' && absent > 0 && (
                      <div className="mt-1 text-xs leading-snug text-dash-warn">
                        {absent} of these tasks were never checked, so this rate is out of a
                        denominator that includes them.
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ─── 6. Error Tasks Detail Table ─── */}
      {allErrorTasks.length > 0 && (
        <div className="rounded-xl bg-dash-card border border-dash-border overflow-hidden">
          <div className="p-4 border-b border-dash-border">
            <h3 className="text-sm font-semibold text-dash-text">
              Error Tasks Detail
              <span className="text-xs text-dash-text-muted bg-dash-card-hover px-2 py-0.5 rounded-full ml-2">
                {allErrorTasks.length} tasks
              </span>
            </h3>
          </div>
          <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-dash-sticky z-10">
                <tr className="text-xs text-dash-text-muted uppercase tracking-wider border-b border-dash-border">
                  <th className="px-4 py-2 text-left">Exp</th>
                  <th className="px-3 py-2 text-left">Task ID</th>
                  <th className="px-3 py-2 text-left">Sector</th>
                  <th className="px-3 py-2 text-left">Occupation</th>
                  <th className="px-3 py-2 text-left">Exception</th>
                  <th className="px-3 py-2 text-center w-8"></th>
                </tr>
              </thead>
              <tbody>
                {allErrorTasks.map((t) => {
                  const isExpanded = expandedError === `${t.expId}-${t.taskId}`
                  return (
                    <Fragment key={`${t.expId}-${t.taskId}`}>
                      <tr className="border-b border-dash-border-subtle hover:bg-dash-card-hover cursor-pointer"
                        onClick={() => setExpandedError(isExpanded ? null : `${t.expId}-${t.taskId}`)}
                      >
                        <td className="px-4 py-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-dash-text"><span className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: expColor(t.expId) }} />{t.expId}</span>
                        </td>
                        <td className="px-3 py-2 font-mono text-dash-text-secondary text-xs">{t.taskId}</td>
                        <td className="px-3 py-2 text-dash-text-secondary max-w-[140px] truncate">{t.sector}</td>
                        <td className="px-3 py-2 text-dash-text max-w-[140px] truncate">{t.occupation}</td>
                        <td className="px-3 py-2">
                          <span className="inline-block px-1.5 py-0.5 rounded text-xs font-mono bg-dash-bad/10 text-dash-bad">
                            {t.exceptionType}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center text-dash-text-muted">
                          {isExpanded ? <ChevronUp className="w-3 h-3 mx-auto" /> : <ChevronDown className="w-3 h-3 mx-auto" />}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`detail-${t.expId}-${t.taskId}`}>
                          <td colSpan={6} className="bg-dash-bad/[0.04] px-5 py-3">
                            <div className="text-xs text-dash-bad uppercase font-semibold mb-1.5 flex items-center gap-1.5">
                              <AlertCircle className="w-3 h-3" /> Traceback
                            </div>
                            <pre className="text-xs text-dash-text-secondary font-mono whitespace-pre-wrap break-all leading-relaxed max-h-[200px] overflow-y-auto">
                              {t.error}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── Empty state ─── */}
      {!hasErrors && (
        <div className="rounded-xl bg-dash-card border border-dash-border p-8 text-center">
          <RefreshCw className="w-8 h-8 text-dash-text-faint mx-auto mb-3" />
          <p className="text-sm text-dash-text-muted">No error data available for the selected experiments.</p>
        </div>
      )}
    </motion.div>
  )
}

/* ─── small helpers ─── */
function ExpBadge({ id }: { id: string }) {
  return (
    <div className="mb-3">
      <div className="inline-block rounded border border-dash-border bg-dash-surface px-2 py-0.5 text-xs font-semibold text-dash-heading">
        {id}
      </div>
    </div>
  )
}

function FunnelRow({ label, value, color }: { label: string; value: number | string; color: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-dash-text-muted">{label}</span>
      <span className={`font-mono font-semibold ${color}`}>{value}</span>
    </div>
  )
}
/** What the colours of the two charts mean: a piece for each run, in the colour of its model. */
function ModelKey({ models }: { models: ReadonlyMap<string, string> }) {
  return (
    <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-dash-text-secondary">
      {[...new Set(models.values())].map((model) => <li key={model} className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: modelColour(model) }} />{model}</li>)}
      <li className="text-dash-text-muted">One piece for each run</li>
    </ul>
  )
}

