import { Fragment } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'
import type { JournalHero } from '../../data/journal'
import { getExperimentHref, isExternalExperimentHref } from '../../data/journalLinks'
import type { ReadyPromptBenchmark } from '../../lib/promptComplexityBenchmark'
import { STOPPED_RUN_FIRST_PASS_MINUTES, type ReadyRuntimeBenchmark } from '../../lib/runtimeNoteBenchmark'
import type { ReadyIntegrityBenchmark } from '../../lib/integrityNoteBenchmark'
import type { ReadyPerceptionBenchmark } from '../../lib/perceptionNoteBenchmark'
import type { SuccessBenchmarkReady } from '../../lib/successNoteBenchmark'
import { languageNames, type NoteLanguage } from '../../notes/language'
import { useNotes } from '../../notes/NotesProvider'
import KeepTogether from './KeepTogether'
import { SOFT, paint, softOf, type Role } from './charts/view'

/*
 * The pictures have the colours of the charts below them, one meaning each: see
 * `Role` in charts/view.ts. A colour that stands for one of the things a note
 * compares stands for the same thing here, and what has no such meaning is gray.
 */

const resolveAsset = (src: string) => (
  src.startsWith('http') ? src : `${import.meta.env.BASE_URL}${src.replace(/^\/+/, '')}`
)

function PromptComplexityVisual({ benchmark }: { benchmark: ReadyPromptBenchmark }) {
  const words = useNotes().text.prompt.picture(benchmark)
  const gray = paint('context-strong')
  return (
    <>
      <text x="70" y="56" fill="hsl(var(--dash-text-secondary))" fontSize="19">{words.title}</text>
      {benchmark.rows.map((row, index) => {
        const card = words.cards[index]
        const x = 70 + index * 380
        return (
          <g key={row.shortId}>
            <rect x={x} y="84" width="300" height="336" rx="8" fill="hsl(var(--dash-card))" stroke={gray} strokeWidth="2" />
            <text x={x + 24} y="122" fill="hsl(var(--dash-heading))" fontSize="19" fontWeight="700">{`${row.shortId} · ${card.name}`}</text>
            <text x={x + 24} y="148" fill="hsl(var(--dash-text-secondary))" fontSize="14">{card.mode}</text>
            {card.steps.map((step, stepIndex) => (
              <g key={stepIndex}>
                <rect
                  x={x + 24}
                  y={166 + stepIndex * 30}
                  width="252"
                  height="25"
                  rx="3"
                  fill={gray}
                  opacity={card.steps.length > 3 && stepIndex === 1 ? SOFT : 0.12}
                />
                <text x={x + 34} y={183 + stepIndex * 30} fill="hsl(var(--dash-heading))" fontSize="13.5">{step}</text>
              </g>
            ))}
            <text x={x + 24} y="366" fill="hsl(var(--dash-heading))" fontSize="29" fontWeight="700">{card.success}</text>
            <text x={x + 24} y="396" fill="hsl(var(--dash-text-secondary))" fontSize="14">{card.detail}</text>
          </g>
        )
      })}
    </>
  )
}

function RuntimeVisual({ benchmark }: { benchmark: ReadyRuntimeBenchmark }) {
  const { currentPolicy, incident } = benchmark
  const words = useNotes().text.runtime.picture(benchmark)
  const left = 90
  const scaleX = (minutes: number) => left + (minutes / currentPolicy.job_timeout_minutes) * 920
  const firstPassX = scaleX(STOPPED_RUN_FIRST_PASS_MINUTES)
  const stoppedX = scaleX(incident.approx_minute)
  const watchdogX = scaleX(currentPolicy.watchdog_minutes)
  const stepX = scaleX(currentPolicy.step_timeout_minutes)
  const jobX = scaleX(currentPolicy.job_timeout_minutes)
  const heading = 'hsl(var(--dash-heading))'
  const secondary = 'hsl(var(--dash-text-secondary))'
  // The run that was shut down is the experiment of May, which is `a` in the charts of this note. The rest is a rule, not a run.
  const [may, gray, ink] = [paint('a'), paint('context'), paint('ink')]

  return (
    <>
      <text x={left} y="52" fill={secondary} fontSize="18">{words.title}</text>
      <text x={jobX} y="88" fill={secondary} fontSize="14" textAnchor="middle">{words.desktop.jobLimit}</text>
      <line x1={jobX} y1="98" x2={jobX} y2="366" stroke={secondary} strokeWidth="2" strokeDasharray="5 5" />

      <text x={left} y="138" fill={heading} fontSize="16" fontWeight="700">{words.stoppedRun}</text>
      <text x={stoppedX} y="138" fill={secondary} fontSize="14" textAnchor="end">{words.desktop.stepLimitBefore}</text>
      <rect x={left} y="152" width={jobX - left} height="44" fill="hsl(var(--dash-card))" stroke="hsl(var(--dash-border-active))" />
      <rect x={left} y="152" width={firstPassX - left} height="44" fill={may} fillOpacity={SOFT} />
      <rect x={firstPassX} y="152" width={stoppedX - firstPassX} height="44" fill={may} fillOpacity="0.55" />
      <text x={(left + firstPassX) / 2} y="179" fill={heading} fontSize="15" textAnchor="middle">{words.desktop.firstPass}</text>
      <text x={(firstPassX + stoppedX) / 2} y="179" fill={heading} fontSize="15" textAnchor="middle">{words.desktop.reruns}</text>
      <line x1={stoppedX} y1="146" x2={stoppedX} y2="204" stroke={ink} strokeWidth="4" />
      <text x={stoppedX + 12} y="230" fill={heading} fontSize="20" fontWeight="700" textAnchor="end">{words.desktop.stopped}</text>
      <text x={stoppedX + 12} y="252" fill={secondary} fontSize="14" textAnchor="end">{words.desktop.whyStopped}</text>

      <text x={left} y="308" fill={heading} fontSize="16" fontWeight="700">{words.fixedRun}</text>
      <text x={stepX} y="308" fill={secondary} fontSize="14" textAnchor="end">{words.desktop.stepLimitAfter}</text>
      <rect x={left} y="322" width={jobX - left} height="44" fill="hsl(var(--dash-card))" stroke="hsl(var(--dash-border-active))" />
      <rect x={left} y="322" width={watchdogX - left} height="44" fill={gray} fillOpacity="0.5" />
      <rect x={watchdogX} y="322" width={stepX - watchdogX} height="44" fill={gray} fillOpacity="0.18" />
      <text x={(left + watchdogX) / 2} y="349" fill={heading} fontSize="15" textAnchor="middle">{words.desktop.bothTimed}</text>
      <text x={(watchdogX + stepX) / 2} y="349" fill={heading} fontSize="15" textAnchor="middle">{words.desktop.spare}</text>
      <line x1={watchdogX} y1="316" x2={watchdogX} y2="374" stroke={ink} strokeWidth="4" />
      <line x1={stepX} y1="316" x2={stepX} y2="374" stroke={secondary} strokeWidth="2" />
      <text x={watchdogX + 12} y="400" fill={heading} fontSize="20" fontWeight="700" textAnchor="end">{words.desktop.stopsItself}</text>
      <text x={watchdogX + 12} y="422" fill={secondary} fontSize="14" textAnchor="end">{words.desktop.afterStop}</text>
    </>
  )
}

/** Both experiments as one bar of all their tasks, split by what the self-check said. The large part is soft, as in the charts. */
const integrityBars = (benchmark: ReadyIntegrityBenchmark) => [benchmark.before, benchmark.after].map((row) => ({
  row,
  segments: [
    { key: 'passed', tasks: row.successCount - row.successBelowPassMark, color: paint('success'), strength: softOf('success') },
    { key: 'below-pass-mark', tasks: row.belowPassMarkTaskIds.length, color: paint('failed'), strength: 0.6 },
    { key: 'error', tasks: row.errorCount, color: paint('error'), strength: 0.75 },
  ],
}))

/** Where the rule starts on the line that begins with the experiment's name. */
const ruleOffset: Record<NoteLanguage, number> = { ko: 196, en: 262 }

function IntegrityVisual({ benchmark }: { benchmark: ReadyIntegrityBenchmark }) {
  const { language, text } = useNotes()
  const words = text.integrity.picture(benchmark)
  const left = 90
  const width = 1020
  const heading = 'hsl(var(--dash-heading))'
  const secondary = 'hsl(var(--dash-text-secondary))'
  return (
    <>
      <text x={left} y="52" fill={secondary} fontSize="18">{words.title}</text>
      {integrityBars(benchmark).map(({ row, segments }, index) => {
        const labels = words.bars[index]
        const top = 104 + index * 164
        const unit = width / row.totalTasks
        const successWidth = row.successCount * unit
        const [passed, belowPassMark, error] = segments
        const belowX = left + passed.tasks * unit
        const errorX = belowX + belowPassMark.tasks * unit
        return (
          <g key={row.shortId}>
            <text x={left} y={top} fill={heading} fontSize="16" fontWeight="700">{labels.name}</text>
            <text x={left + ruleOffset[language]} y={top} fill={secondary} fontSize="15">{labels.rule}</text>
            <text x={left + successWidth / 2} y={top + 32} fill={heading} fontSize="20" fontWeight="700" textAnchor="middle">{labels.success}</text>
            {row.residualCount > 0 && (
              <text x={(belowX + errorX) / 2} y={top + 32} fill={heading} fontSize="14" fontWeight="700" textAnchor="middle">{labels.failed}</text>
            )}
            <text x={left + width} y={top + 32} fill={secondary} fontSize="14" textAnchor="end">{labels.errors}</text>
            <path d={`M${left + 1} ${top + 50} V${top + 41} H${left + successWidth - 1} V${top + 50}`} fill="none" stroke={heading} strokeWidth="2" />
            <rect x={left} y={top + 56} width={passed.tasks * unit} height="44" fill={passed.color} fillOpacity={passed.strength} data-tasks={passed.tasks} />
            <rect x={belowX} y={top + 56} width={belowPassMark.tasks * unit} height="44" fill={belowPassMark.color} fillOpacity={belowPassMark.strength} data-tasks={belowPassMark.tasks} />
            <rect x={errorX} y={top + 56} width={error.tasks * unit} height="44" fill={error.color} fillOpacity={error.strength} data-tasks={error.tasks} />
            <text x={left + (passed.tasks * unit) / 2} y={top + 83} fill={heading} fontSize="15" textAnchor="middle">{words.passed}</text>
            <text x={(belowX + errorX) / 2} y={top + 83} fill={heading} fontSize="15" textAnchor="middle">{labels.belowPassMark}</text>
          </g>
        )
      })}
      <text x={left + width / 2} y="424" fill={heading} fontSize="15" textAnchor="middle">{words.notComparable}</text>
    </>
  )
}

/**
 * The last lines of a card. What is known of the listening model stands beside
 * the score, and under it in English, where it is too long for that.
 */
const lastLines: Record<NoteLanguage, { scoreY: number; listener: { x: number; y: number; textAnchor: 'start' | 'end' } }> = {
  ko: { scoreY: 350, listener: { x: 276, y: 350, textAnchor: 'end' } },
  en: { scoreY: 342, listener: { x: 24, y: 366, textAnchor: 'start' } },
}

/** What each experiment added: tools only, a model that hears, a look at video. The charts of the note have `a` for sound and `b` for video. */
const stageRoles: readonly Role[] = ['ink', 'a', 'b']

function PerceptionVisual({
  reduceMotion,
  benchmark,
}: {
  reduceMotion: boolean | null
  benchmark: ReadyPerceptionBenchmark
}) {
  const { language, text } = useNotes()
  const words = text.perception.picture(benchmark)
  const { scoreY, listener } = lastLines[language]
  return (
    <>
      <text x="55" y="58" fill="hsl(var(--dash-text-secondary))" fontSize="18">{words.title}</text>
      <text x="1145" y="58" fill="hsl(var(--dash-text-secondary))" fontSize="14" textAnchor="end">{words.changedOnce}</text>
      {benchmark.rows.map((row, index) => {
        const x = 55 + index * 395
        const stage = words.stages[index]
        return (
          <g key={row.shortId}>
            <rect x={x} y="100" width="300" height="286" rx="8" fill="hsl(var(--dash-card))" stroke={paint(stageRoles[index])} strokeWidth="2" />
            <text x={x + 24} y="140" fill="hsl(var(--dash-text-secondary))" fontSize="14">{row.shortId} · {row.date}</text>
            <text x={x + 276} y="140" fill="hsl(var(--dash-text-secondary))" fontSize="13" textAnchor="end">{row.model.replace(/^gpt/, 'GPT')}</text>
            <text x={x + 24} y="180" fill="hsl(var(--dash-heading))" fontSize="20" fontWeight="700">{stage.title}</text>
            <text x={x + 24} y="207" fill="hsl(var(--dash-text-secondary))" fontSize="14">{stage.detail}</text>
            <text x={x + 24} y="262" fill="hsl(var(--dash-heading))" fontSize="44" fontWeight="700">{row.information.success} / {row.information.total}</text>
            <text x={x + 24} y="294" fill="hsl(var(--dash-text-secondary))" fontSize="14">{words.recordedSuccess}</text>
            <line x1={x + 24} x2={x + 276} y1="316" y2="316" stroke="hsl(var(--dash-border))" />
            <text x={x + 24} y={scoreY} fill="hsl(var(--dash-heading))" fontSize="16">{words.selfChecks[index]}</text>
            <text x={x + listener.x} y={listener.y} fill="hsl(var(--dash-text-secondary))" fontSize="14" textAnchor={listener.textAnchor}>{words.listeners[index]}</text>
          </g>
        )
      })}
      {[355, 750].map((startX) => (
        <g key={startX}>
          <path d={`M${startX + 12} 242 H${startX + 78}`} stroke="hsl(var(--dash-border-active))" strokeWidth="3" />
          <path d={`M${startX + 60} 230 L${startX + 80} 242 L${startX + 60} 254`} fill="none" stroke="hsl(var(--dash-border-active))" strokeWidth="3" />
          {reduceMotion ? (
            <circle cx={startX + 32} cy="242" r="5" fill={paint('context-strong')} />
          ) : (
            <motion.circle
              cx={startX + 18}
              cy="242"
              r="5"
              fill={paint('context-strong')}
              animate={{ x: [0, 42], opacity: [0.25, 1, 0.25] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
        </g>
      ))}
    </>
  )
}

function TaskContrastVisual({ benchmark }: { benchmark: SuccessBenchmarkReady }) {
  const words = useNotes().text.success.picture(benchmark)
  const cards = [
    { ...words.workbook, x: 70, color: paint('failed') },
    { ...words.briefing, x: 660, color: paint('success') },
  ]
  return (
    <>
      <text x="70" y="54" fill="hsl(var(--dash-text-secondary))" fontSize="18">{words.title}</text>
      <text x="1130" y="54" fill="hsl(var(--dash-text-secondary))" fontSize="14" textAnchor="end">{words.bothTasks}</text>
      {cards.map((card) => (
        <g key={card.x}>
          <rect x={card.x} y="86" width="470" height="300" rx="8" fill="hsl(var(--dash-card))" stroke={card.color} strokeWidth="2" />
          <text x={card.x + 24} y="128" fill="hsl(var(--dash-heading))" fontSize="20" fontWeight="700">{card.title}</text>
          {card.rows.map(([label, value], index) => (
            <g key={index}>
              <text x={card.x + 24} y={184 + index * 52} fill="hsl(var(--dash-text-secondary))" fontSize="14">{label}</text>
              <text x={card.x + 134} y={184 + index * 52} fill="hsl(var(--dash-heading))" fontSize="18" fontWeight={index === 0 ? 700 : 500}>{value}</text>
              {index < card.rows.length - 1 && <line x1={card.x + 24} x2={card.x + 446} y1={204 + index * 52} y2={204 + index * 52} stroke="hsl(var(--dash-border))" />}
            </g>
          ))}
        </g>
      ))}
      <rect x="390" y="406" width="420" height="34" rx="4" fill={paint('context')} opacity={SOFT} />
      <text x="600" y="428" fill="hsl(var(--dash-heading))" fontSize="14" textAnchor="middle">{words.notGraded}</text>
    </>
  )
}

/** Our own server, Azure's environment, the sandbox: in the order the note tells about them, and with the roles they have in its charts. */
const runPlaceRoles: readonly Role[] = ['a', 'b', 'c']

function RunPlaceLines({ x, y, label, lines }: { x: number; y: number; label: string; lines: readonly string[] }) {
  return (
    <>
      <text x={x} y={y} fill="hsl(var(--dash-text-secondary))" fontSize="14">{label}</text>
      {lines.map((line, index) => (
        <text key={index} x={x} y={y + 30 + index * 28} fill="hsl(var(--dash-heading))" fontSize="18">{line}</text>
      ))}
    </>
  )
}

function SandboxVisual() {
  const { title, good, bad, places } = useNotes().text.sandbox.picture
  return (
    <>
      <text x="70" y="56" fill="hsl(var(--dash-text-secondary))" fontSize="19">{title}</text>
      {places.map((place, index) => {
        const x = 70 + index * 380
        return (
          <g key={index}>
            <rect x={x} y="84" width="300" height="336" rx="8" fill="hsl(var(--dash-card))" stroke={paint(runPlaceRoles[index])} strokeWidth="2" />
            <text x={x + 24} y="124" fill="hsl(var(--dash-heading))" fontSize="20" fontWeight="700">{place.name}</text>
            <text x={x + 24} y="150" fill="hsl(var(--dash-text-secondary))" fontSize="14">{place.when}</text>
            <RunPlaceLines x={x + 24} y={194} label={good} lines={place.good} />
            <line x1={x + 24} x2={x + 276} y1="278" y2="278" stroke="hsl(var(--dash-border))" />
            <RunPlaceLines x={x + 24} y={312} label={bad} lines={place.bad} />
            {index < places.length - 1 && (
              <path d={`M${x + 320} 252 H${x + 356} M${x + 344} 240 L${x + 358} 252 L${x + 344} 264`} fill="none" stroke="hsl(var(--dash-border-active))" strokeWidth="3" />
            )}
          </g>
        )
      })}
    </>
  )
}

function MobileVisualSummary({
  variant,
  alt,
  promptBenchmark,
  runtimeBenchmark,
  integrityBenchmark,
  perceptionBenchmark,
  successBenchmark,
}: {
  variant: Extract<JournalHero, { kind: 'visual' }>['variant']
  alt: string
  promptBenchmark?: ReadyPromptBenchmark
  runtimeBenchmark?: ReadyRuntimeBenchmark
  integrityBenchmark?: ReadyIntegrityBenchmark
  perceptionBenchmark?: ReadyPerceptionBenchmark
  successBenchmark?: SuccessBenchmarkReady
}) {
  const { text } = useNotes()

  if (variant === 'prompt-complexity') {
    if (!promptBenchmark) return null
    const words = text.prompt.picture(promptBenchmark)
    return (
      <div className="md:hidden min-h-[220px] px-3 py-6 bg-dash-surface border-y border-dash-border">
        <span className="sr-only">{alt}</span>
        <div className="text-[12px] text-pretty text-dash-text-secondary mb-5">{words.title}</div>
        <nav className="grid grid-cols-3 gap-2" aria-label={words.cardsLabel}>
          {promptBenchmark.rows.map((row, index) => {
            const card = words.cards[index]
            return (
              <Link
                key={row.shortId}
                to={getExperimentHref(row.shortId)}
                className="min-w-0 border bg-dash-card px-2 py-4 text-center"
                style={{ borderColor: paint('context-strong') }}
                aria-label={text.page.openExperimentPage(`${card.name} ${row.shortId}`)}
              >
                <div className="text-[12px] font-semibold break-keep text-dash-heading">{card.name}</div>
                <div className="mt-1 text-[11px]/[1.55] break-keep text-dash-text-secondary">{row.shortId}<br />{card.phone.mode}<br />{card.phone.checks}</div>
                <div className="mt-3 text-xl font-semibold text-dash-heading">{card.phone.success}</div>
                <div className="mt-1 text-[11px]/[1.55] break-keep text-dash-text-secondary">{card.phone.detail}</div>
              </Link>
            )
          })}
        </nav>
      </div>
    )
  }

  if (variant === 'runtime') {
    if (!runtimeBenchmark) return null
    const words = text.runtime.picture(runtimeBenchmark)
    return (
      <div role="img" aria-label={alt} className="md:hidden min-h-[220px] px-4 py-6 bg-dash-surface border-y border-dash-border">
        <div className="text-[12px] text-pretty text-dash-text-secondary mb-5">{words.title}</div>
        <div className="border-l-2 pl-4 py-2" style={{ borderColor: paint('a') }}>
          <div className="text-[11px] font-semibold text-dash-heading">{words.stoppedRun}</div>
          <div className="mt-2 text-2xl font-semibold text-dash-heading">{words.phone.stopped}</div>
          <div className="mt-1 text-xs/[1.7] text-pretty break-keep text-dash-text-secondary">{words.phone.whyStopped}</div>
        </div>
        <div className="mt-5 border-l-2 pl-4 py-2" style={{ borderColor: paint('context-strong') }}>
          <div className="text-[11px] font-semibold text-dash-heading">{words.fixedRun}</div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {words.phone.limits.map(({ value, label }, index) => (
              <div key={index}>
                <div className="font-mono text-xl font-semibold text-dash-heading">{value}</div>
                <div className="mt-1 text-[11px]/[1.5] text-balance break-keep text-dash-text-secondary">{label}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 text-xs/[1.7] text-pretty break-keep text-dash-text-secondary">{words.phone.afterStop}</div>
        </div>
      </div>
    )
  }

  if (variant === 'integrity') {
    if (!integrityBenchmark) return null
    const words = text.integrity.picture(integrityBenchmark)
    return (
      <div className="md:hidden min-h-[220px] px-4 py-6 bg-dash-surface border-y border-dash-border">
        <span className="sr-only">{alt}</span>
        <div className="text-[12px] text-pretty text-dash-text-secondary mb-5">{words.title}</div>
        <nav className="space-y-6" aria-label={words.barsLabel}>
          {integrityBars(integrityBenchmark).map(({ row, segments }, index) => (
            <Link key={row.shortId} to={getExperimentHref(row.shortId)} className="block" aria-label={text.page.openExperimentPage(row.shortId)}>
              <div className="text-[13px] font-semibold text-dash-heading">{words.bars[index].name}</div>
              <div className="mt-0.5 text-[11px] break-keep text-dash-text-secondary">{words.bars[index].shortRule}</div>
              <div className="mt-2 flex h-7 border border-dash-border-active" aria-hidden="true">
                {segments.map((segment) => (
                  <span key={segment.key} data-tasks={segment.tasks} style={{ width: `${(segment.tasks / row.totalTasks) * 100}%`, backgroundColor: segment.color, opacity: segment.strength }} />
                ))}
              </div>
              <div className="mt-2 text-xs/[1.7] text-pretty break-keep text-dash-text-secondary">{words.bars[index].phoneSummary}</div>
            </Link>
          ))}
        </nav>
        <p className="mt-5 text-center text-xs/[1.7] text-pretty break-keep text-dash-text-secondary">{words.notComparable}.</p>
      </div>
    )
  }

  if (variant === 'perception') {
    if (!perceptionBenchmark) return null
    const words = text.perception.picture(perceptionBenchmark)
    const cardClass = 'min-w-0 border bg-dash-card px-1.5 py-4 text-center'
    return (
      <div className="md:hidden min-h-[220px] px-3 py-6 bg-dash-surface border-y border-dash-border">
        <span className="sr-only">{alt}</span>
        <div className="text-[12px] text-pretty text-dash-text-secondary mb-5">{words.title}</div>
        <nav className="grid grid-cols-3 gap-2" aria-label={words.stagesLabel}>
          {perceptionBenchmark.rows.map((row, index) => {
            const href = getExperimentHref(row.shortId)
            const style = { borderColor: paint(stageRoles[index]) }
            const content = (
              <>
                <div className="font-mono text-xs font-semibold text-dash-heading">{row.shortId}</div>
                <div className="mt-1 min-h-8 text-[10px]/4 text-dash-text-secondary break-keep">{words.stages[index].title}</div>
                <div className="mt-3 font-mono text-xl font-semibold text-dash-heading">{row.information.success}/{row.information.total}</div>
                <div className="mt-2 text-[10px]/4 text-dash-text-secondary break-keep">{words.selfChecks[index]}</div>
              </>
            )
            return isExternalExperimentHref(href) ? (
              <a key={row.shortId} href={href} target="_blank" rel="noopener noreferrer" className={cardClass} style={style} aria-label={text.page.openExperimentPage(row.shortId)}>
                {content}
              </a>
            ) : (
              <Link key={row.shortId} to={href} className={cardClass} style={style} aria-label={text.page.openExperimentPage(row.shortId)}>
                {content}
              </Link>
            )
          })}
        </nav>
        <p className="mt-5 text-center text-xs/[1.7] text-pretty break-keep text-dash-text-secondary">{words.phoneNote}</p>
      </div>
    )
  }

  if (variant === 'task-contrast') {
    if (!successBenchmark) return null
    const words = text.success.picture(successBenchmark)
    const cards = [
      { ...words.workbook, color: paint('failed') },
      { ...words.briefing, color: paint('success') },
    ]
    return (
      <div role="img" aria-label={alt} className="md:hidden min-h-[220px] px-4 py-6 bg-dash-surface border-y border-dash-border">
        <div className="text-[12px] text-pretty text-dash-text-secondary mb-5">{words.title}</div>
        <div className="grid grid-cols-2 gap-3">
          {cards.map((card, index) => (
            <div key={index} className="border bg-dash-card p-3.5" style={{ borderColor: card.color }}>
              <div className="min-h-10 text-xs/5 break-keep text-dash-text-secondary"><KeepTogether>{card.title}</KeepTogether></div>
              <div className="mt-2 text-lg font-semibold text-dash-heading">{card.status}</div>
              <div className="mt-3 text-[11px]/[1.8] break-keep text-dash-text-secondary">
                {card.phone.map((line, lineIndex) => <Fragment key={lineIndex}>{lineIndex > 0 && <br />}{line}</Fragment>)}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-5 text-center text-xs/[1.7] break-keep text-dash-text-secondary">{words.phoneNotGraded}</p>
      </div>
    )
  }

  const { title, good, bad, places } = text.sandbox.picture
  return (
    <div role="img" aria-label={alt} className="md:hidden px-4 py-6 bg-dash-surface border-y border-dash-border">
      <div className="text-[12px] text-pretty text-dash-text-secondary mb-5">{title}</div>
      <div className="space-y-3">
        {places.map((place, index) => (
          <div key={index} className="border bg-dash-card px-4 py-3.5" style={{ borderColor: paint(runPlaceRoles[index]) }}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <div className="text-[14px] font-semibold break-keep text-dash-heading">{place.name}</div>
              <div className="text-[11px] text-dash-text-secondary">{place.when}</div>
            </div>
            <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[12px]/[1.6] break-keep">
              <dt className="text-dash-text-secondary">{good}</dt>
              <dd className="text-dash-heading">{place.good.join(', ')}</dd>
              <dt className="text-dash-text-secondary">{bad}</dt>
              <dd className="text-dash-heading">{place.bad.join(', ')}</dd>
            </dl>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function NoteHeroVisual({
  hero,
  promptBenchmark,
  runtimeBenchmark,
  integrityBenchmark,
  perceptionBenchmark,
  successBenchmark,
}: {
  hero: JournalHero
  promptBenchmark?: ReadyPromptBenchmark
  runtimeBenchmark?: ReadyRuntimeBenchmark
  integrityBenchmark?: ReadyIntegrityBenchmark
  perceptionBenchmark?: ReadyPerceptionBenchmark
  successBenchmark?: SuccessBenchmarkReady
}) {
  const reduceMotion = useReducedMotion()

  if (hero.kind === 'video') {
    return (
      <figure className="max-w-[1080px] mx-auto px-4 md:px-6 py-8 md:py-10">
        <video
          className="w-full aspect-video object-cover bg-black border-y border-dash-border"
          src={resolveAsset(hero.src)}
          poster={hero.poster ? resolveAsset(hero.poster) : undefined}
          aria-label={hero.alt}
          autoPlay={!reduceMotion}
          controls
          loop
          muted
          playsInline
          preload="metadata"
        >
          {hero.captionsSrc && <track kind="captions" src={resolveAsset(hero.captionsSrc)} srcLang="ko" label={languageNames.ko} />}
        </video>
        <figcaption className="mt-3 text-xs/[1.7] text-pretty break-keep text-dash-text-secondary"><KeepTogether>{hero.caption}</KeepTogether></figcaption>
      </figure>
    )
  }

  return (
    <figure className="max-w-[1080px] mx-auto px-4 md:px-6 py-8 md:py-10">
      <MobileVisualSummary variant={hero.variant} alt={hero.alt} promptBenchmark={promptBenchmark} runtimeBenchmark={runtimeBenchmark} integrityBenchmark={integrityBenchmark} perceptionBenchmark={perceptionBenchmark} successBenchmark={successBenchmark} />
      <div className="hidden md:block overflow-hidden border-y border-dash-border bg-dash-surface">
        <svg viewBox="0 0 1200 460" role="img" aria-label={hero.alt} className="block w-full aspect-[12/5]">
          {hero.variant === 'prompt-complexity' && promptBenchmark && (
            <PromptComplexityVisual benchmark={promptBenchmark} />
          )}
          {hero.variant === 'runtime' && runtimeBenchmark && <RuntimeVisual benchmark={runtimeBenchmark} />}
          {hero.variant === 'integrity' && integrityBenchmark && <IntegrityVisual benchmark={integrityBenchmark} />}
          {hero.variant === 'perception' && perceptionBenchmark && <PerceptionVisual reduceMotion={reduceMotion} benchmark={perceptionBenchmark} />}
          {hero.variant === 'task-contrast' && successBenchmark && <TaskContrastVisual benchmark={successBenchmark} />}
          {hero.variant === 'sandbox' && <SandboxVisual />}
        </svg>
      </div>
      <figcaption className="mt-3 text-xs/[1.7] text-pretty break-keep text-dash-text-secondary"><KeepTogether>{hero.caption}</KeepTogether></figcaption>
    </figure>
  )
}