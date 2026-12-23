import { ArrowRight, ExternalLink, Table2 } from 'lucide-react'
import { useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { getExperimentHref, isExternalExperimentHref } from '../../../data/journalLinks'
import { OFFICIAL_GRADE_IDS } from '../../../lib/officialExperimentScope'
import type { ReadyChart } from '../../../notes/charts/define'
import { chartText } from '../../../notes/charts/text'
import { useNotes } from '../../../notes/NotesProvider'
import KeepTogether from '../KeepTogether'
import Plot from './Plot'
import { paint, type LegendItem, type TableView } from './view'

const REPOSITORY = 'https://github.com/hyeonsangjeon/gdpval-realworks'

/** What stands around every drawing: what it shows, how to read it, the drawing or its table, its sources, and what it does not say. */
export function ChartFrame({ chart, table, legend, children }: {
  chart: Pick<ReadyChart, 'id' | 'sources' | 'words'>
  table: TableView
  legend?: readonly LegendItem[]
  children: ReactNode
}) {
  const { language } = useNotes()
  const text = chartText[language]
  const words = chart.words[language]
  const [asTable, setAsTable] = useState(false)
  const title = useId()
  const body = useRef<HTMLDivElement>(null)
  /** How tall the drawing was. The table takes exactly its place, so nothing on the page moves. */
  const [tall, setTall] = useState(0)

  return (
    <figure data-note-chart={chart.id} aria-labelledby={title} className="my-12 md:my-14 border-y border-dash-border py-6 md:py-7">
      <h3 id={title} className="font-journal-serif text-[19px]/[1.5] md:text-[21px]/[1.5] text-balance break-keep text-dash-heading"><KeepTogether>{words.title}</KeepTogether></h3>
      <div className="mt-1.5 text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary"><KeepTogether>{words.description}</KeepTogether></div>
      {legend && <Legend items={legend} />}
      <div ref={body} className="mt-4">{asTable ? <Numbers name={words.title} table={table} tall={tall} /> : children}</div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-dash-text-secondary">
        <button
          type="button"
          aria-pressed={asTable}
          onClick={() => { if (!asTable) setTall(body.current?.offsetHeight ?? 0); setAsTable(!asTable) }}
          className="chart-no-print inline-flex min-h-8 items-center gap-1.5 rounded border border-dash-border-active px-2.5 text-[12px] text-dash-text hover:text-dash-heading aria-pressed:bg-dash-card-active aria-pressed:text-dash-heading"
        >
          <Table2 className="h-3.5 w-3.5" aria-hidden="true" /> {text.asTable}
        </button>
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span>{text.source}</span>
          {shortened(chart.sources).map((source) => <Source key={source} source={source} />)}
        </span>
      </div>
      <figcaption className="mt-3 text-xs/[1.75] text-pretty break-keep text-dash-text-secondary"><KeepTogether>{words.caption}</KeepTogether></figcaption>
    </figure>
  )
}

/** A chart in the text of a note. */
export default function NoteChart({ chart }: { chart: ReadyChart }) {
  const { language } = useNotes()
  const words = chart.words[language]
  const view = useMemo(() => chart.view(language), [chart, language])
  return (
    <ChartFrame chart={chart} table={view.table} legend={view.legend}>
      <Plot alt={words.alt} keys={chartText[language].keys} layout={view.layout} />
    </ChartFrame>
  )
}

/** The keys to the colours, drawn like the marks they stand for. */
function Legend({ items }: { items: readonly LegendItem[] }) {
  return (
    <div data-legend className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-dash-text-secondary">
      {items.map(({ role, name, shape = 'box' }) => (
        <span key={role + name} className="inline-flex items-center gap-1.5">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            {shape === 'line' && <line x1="6" x2="6" y1="0" y2="12" stroke={paint(role)} strokeWidth="2.5" />}
            {shape === 'rule' && <line x1="0" x2="12" y1="6" y2="6" strokeWidth="1.5" strokeDasharray="4 3" className="stroke-dash-text-secondary" />}
            {shape === 'dot' && <circle cx="6" cy="6" r="5" fill={paint(role)} />}
            {shape === 'box' && (role === 'none'
              ? <rect x="1" y="1" width="10" height="10" rx="1" fill="none" stroke={paint(role)} strokeWidth="1.5" />
              : <><rect width="12" height="12" rx="2" fill={paint(role)} />{(role === 'failed' || role === 'error') && <rect width="12" height="12" className="chart-hatch" fill={`url(#note-chart-${role})`} />}</>)}
          </svg>
          {name}
        </span>
      ))}
    </div>
  )
}

function Numbers({ name, table, tall }: { name: string; table: TableView; tall: number }) {
  return (
    <div role="region" aria-label={name} tabIndex={0} className="overflow-auto print:!h-auto" style={{ height: Math.max(tall, 180) }}>
      <table className="w-full border-collapse text-[12px]/[1.5] text-dash-text">
        <thead>
          <tr>{table.head.map((cell, index) => <th key={index} scope="col" className={`sticky top-0 border-b border-dash-border-active bg-dash-page px-2 py-1.5 align-bottom font-semibold break-keep text-dash-heading ${index ? 'text-right' : 'text-left'}`}>{cell}</th>)}</tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={index} className="border-b border-dash-border">
              {row.map((cell, column) => (column === 0
                ? <th key={column} scope="row" className="px-2 py-1.5 text-left font-normal break-keep">{typeof cell === 'number' ? cell.toLocaleString('en-US') : cell}</th>
                : <td key={column} className="px-2 py-1.5 text-right tabular-nums break-keep">{cell === null ? '–' : typeof cell === 'number' ? cell.toLocaleString('en-US') : cell}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** More than four reports are named as one: the index of all of them. */
const shortened = (sources: readonly string[]) => {
  const isReport = (source: string) => source.startsWith('report:')
  return sources.filter(isReport).length > 4 ? ['reports', ...sources.filter((source) => !isReport(source))] : sources
}

const sourceClass = 'inline-flex items-center gap-1 underline decoration-dash-border-active underline-offset-4 hover:text-emerald-600 dark:hover:text-emerald-400'

/** A file the chart was made from. The build wrote it down when the chart asked for it. */
function Source({ source }: { source: string }) {
  const notes = useNotes()
  const text = chartText[notes.language]
  const [kind, id = ''] = source.split(':')
  if (kind === 'reports') return <a href={`${import.meta.env.BASE_URL}generated/reports-index.json`} target="_blank" rel="noopener noreferrer" className={sourceClass}>{notes.text.page.allReports} <ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
  if (kind === 'report') {
    const href = getExperimentHref(id)
    return isExternalExperimentHref(href)
      ? <a href={href} target="_blank" rel="noopener noreferrer" className={sourceClass}>{text.report(id)} <ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
      : <Link to={href} className={sourceClass}>{text.report(id)} <ArrowRight className="h-3 w-3" aria-hidden="true" /></Link>
  }
  if (kind === 'grade') {
    const grade = [...OFFICIAL_GRADE_IDS].find((official) => official.startsWith(`${id}_`)) ?? ''
    return <Link to={`/grades/${encodeURIComponent(grade)}`} className={sourceClass}>{text.grade(id)} <ArrowRight className="h-3 w-3" aria-hidden="true" /></Link>
  }
  const [label, path] = kind === 'settings' ? [text.settings(id), 'tree/main/batch-runner/experiments']
      : kind === 'tasks' ? [text.taskList, 'blob/main/batch-runner/experiments/execution_envelope/gdpval_task_catalog.json']
        : [text.ourNotes, 'tree/main/data/notes']
  return <a href={`${REPOSITORY}/${path}`} target="_blank" rel="noopener noreferrer" className={sourceClass}>{label} <ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
}
