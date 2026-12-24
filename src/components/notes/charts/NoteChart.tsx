import { ArrowRight, ChartNoAxesColumn, ExternalLink, Table2 } from 'lucide-react'
import { useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { getExperimentHref, isExternalExperimentHref } from '../../../data/journalLinks'
import { repositoryHref, type RepositoryId } from '../../../data/repositories'
import type { ReadyChart } from '../../../notes/charts/define'
import { chartText } from '../../../notes/charts/text'
import { useNotes } from '../../../notes/NotesProvider'
import KeepTogether from '../KeepTogether'
import ChartControl from './ChartControl'
import Plot from './Plot'
import { KeySign } from './forms/looks'
import { written, type ChartView, type TableView } from './view'

const REPOSITORY = 'https://github.com/hyeonsangjeon/gdpval-realworks'
/** Where the records are that a chart can name as its source: folders of batch-runner/docs/run_records. */
const RECORDS = { 'september-errors': 'exp035_run34685779030_partial', 'listening-test': 'audio_listening_test_20261222' } as const
/** The same grades as in scripts/note-charts/sources.mjs; a test holds the two together. */
export const HEADLINE_GRADES = {
  exp003: 'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_6-sol__regrade_exp003_v2_sol_max_score_excluded__cfg_71c325eee0e48c13__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_9c639f506b8dfd5c0bb8675cb1e0c2a938a3905f__src_595c7254caf8fbd7__v2.2',
  exp035: 'exp035_codex_foundry_full220__judge_gpt-5_6-sol__exp035_codex_foundry_full220_v2_sol_max__cfg_89820de9d9c4e2e3__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_dc36d6837a8f0899f8bfa4d32aae9a9f6805f3b0__src_fd0db9d9d78d6d54__v2.2',
  exp042: 'exp042_sol_full220',
} as const
export const SECOND_GRADES = { exp003: 'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_4__rubric_v2_tools' } as const

/**
 * What stands around every drawing: what it shows, how to read it, what the
 * reader can change, the drawing or its table, its sources, and what it does
 * not say. `control` stays where it is when the table takes the drawing's
 * place, and the table shows the numbers of the choice in force.
 */
export function ChartFrame({ chart, table, legend, legendTitle, control, children }: {
  chart: Pick<ReadyChart, 'id' | 'sources' | 'words'>
  control?: ReactNode
  children: ReactNode
} & Pick<ChartView, 'table' | 'legend' | 'legendTitle'>) {
  const { language } = useNotes()
  const text = chartText[language]
  const words = chart.words[language]
  const [asTable, setAsTable] = useState(false)
  const title = useId()
  const body = useRef<HTMLDivElement>(null)
  /** How tall the drawing was: the table that takes its place is not lower, so nothing above it moves. */
  const [tall, setTall] = useState(0)

  return (
    <figure data-note-chart={chart.id} aria-labelledby={title} className="my-12 md:my-14 border-y border-dash-border py-6 md:py-7">
      <h3 id={title} className="font-journal-serif text-[19px]/[1.5] md:text-[21px]/[1.5] text-balance break-keep text-dash-heading"><KeepTogether>{words.title}</KeepTogether></h3>
      <div className="mt-1.5 text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary"><KeepTogether>{words.description}</KeepTogether></div>
      {control && <div className="mt-4">{control}</div>}
      {legend && legend.length > 0 && <div className="mt-3"><Legend items={legend} title={legendTitle} /></div>}
      <div ref={body} className="mt-4">{asTable ? <Numbers name={words.title} table={table} tall={tall} /> : children}</div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-dash-text-secondary">
        <button
          type="button"
          data-as-table={asTable}
          onClick={() => { if (!asTable) setTall(body.current?.offsetHeight ?? 0); setAsTable(!asTable) }}
          className="chart-no-print inline-flex min-h-8 items-center gap-1.5 rounded border border-dash-border-active px-2.5 text-[12px] text-dash-text hover:text-dash-heading"
        >
          {asTable ? <><ChartNoAxesColumn className="h-3.5 w-3.5" aria-hidden="true" /> {text.asDrawing}</> : <><Table2 className="h-3.5 w-3.5" aria-hidden="true" /> {text.asTable}</>}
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

/** A chart of a note or of the list page. */
export default function NoteChart({ chart }: { chart: ReadyChart }) {
  const { language } = useNotes()
  const words = chart.words[language]
  const control = useMemo(() => chart.control?.(language), [chart, language])
  const [choice, setChoice] = useState(control?.start ?? 0)
  const view = useMemo(() => chart.view(language, choice), [chart, language, choice])
  return (
    <ChartFrame chart={chart} table={view.table} legend={view.legend} legendTitle={view.legendTitle} control={control && <ChartControl control={control} value={choice} onChange={setChoice} />}>
      <Plot alt={view.alt ?? words.alt} keys={chartText[language].keys} layout={view.layout} />
    </ChartFrame>
  )
}

/** The keys to the colours and looks, drawn like the marks they stand for. On a phone their title has a line of its own. */
export function Legend({ items, title }: { items: NonNullable<ChartView['legend']>; title?: string }) {
  return (
    <div data-legend className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]/[1.5] text-dash-text-secondary">
      {title && <span className="basis-full sm:basis-auto break-keep">{title}</span>}
      {items.map((item) => (
        <span key={`${item.role} ${item.look} ${item.shape} ${item.name}`} className="inline-flex items-baseline gap-1.5 break-keep">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="shrink-0 translate-y-[1px]"><KeySign {...item} /></svg>
          {item.name}
        </span>
      ))}
    </div>
  )
}

/** A cell in a narrow column wraps between words, but a date ('March 27', and the same in Korean) stays whole, as a name does ('GPT-5.2-chat'). */
const DAY = /(\d\uC6D4|\b[A-Z][a-z]{2,}) (?=\d{1,2}(?:\uC77C|\b))/g
const Cell = ({ children: cell }: { children: string | number | null }) => (
  cell === null ? '–' : typeof cell === 'number' ? written(cell) : <KeepTogether>{cell.replace(DAY, '$1\u00A0')}</KeepTogether>
)

/** A low drawing leaves room for two rows on a phone, so its table may be this tall. */
const TABLE_ROOM = 360
/** The table in the place of the drawing: as tall as that was, or taller where that was low. Where there is more of it, a shade lies along that edge: see `.chart-table`. */
function Numbers({ name, table, tall }: { name: string; table: TableView; tall: number }) {
  return (
    <div role="region" aria-label={name} tabIndex={0} className="chart-table overflow-auto print:!max-h-none" style={{ minHeight: tall, maxHeight: Math.max(tall, TABLE_ROOM) }}>
      <table className="w-full border-collapse text-[12px]/[1.5] text-dash-text">
        <thead>
          <tr>{table.head.map((cell, index) => <th key={index} scope="col" className={`sticky top-0 border-b border-dash-border-active bg-dash-page px-2 py-1.5 align-bottom font-semibold break-keep text-dash-heading ${index ? 'text-right' : 'text-left'}`}><Cell>{cell}</Cell></th>)}</tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={index} className="border-b border-dash-border">
              {row.map((cell, column) => (column === 0
                ? <th key={column} scope="row" className="px-2 py-1.5 text-left font-normal break-keep"><Cell>{cell}</Cell></th>
                : <td key={column} className="px-2 py-1.5 text-right tabular-nums break-keep"><Cell>{cell}</Cell></td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Where a link would stand twice, it stands once: more than four reports are the index of all of them, more than two settings files are their folder, what we wrote down ourselves is in one folder if it is not a single file, and several folders of one other repository are that repository. */
const shortened = (sources: readonly string[]) => {
  const kindOf = (source: string) => source.split(':')[0]
  const isMany = (kind: string, most: number) => sources.filter((source) => kindOf(source) === kind).length > most
  const own = sources.filter((source) => ['note', 'facts'].includes(kindOf(source))).length
  const together = { report: isMany('report', 4) && 'all-reports', settings: isMany('settings', 2) && 'all-settings', note: 'our-notes', facts: own > 1 && 'our-notes' } as Record<string, string | false | undefined>
  const repositoryOf = (source: string) => source.split('/')[0]
  const isOneOfMany = (source: string) => kindOf(source) === 'records' && sources.some((other) => other !== source && repositoryOf(other) === repositoryOf(source))
  return [...new Set(sources.map((source) => together[kindOf(source)] || (isOneOfMany(source) ? repositoryOf(source) : source)))]
}

const sourceClass = 'inline-flex items-center gap-1 underline decoration-dash-border-active underline-offset-4 hover:text-emerald-600 dark:hover:text-emerald-400'

/** A file the chart was made from. The build wrote it down when the chart asked for it. */
function Source({ source }: { source: string }) {
  const notes = useNotes()
  const text = chartText[notes.language]
  const [kind, id = ''] = source.split(':')
  if (kind === 'all-reports') return <a href={`${import.meta.env.BASE_URL}generated/reports-index.json`} target="_blank" rel="noopener noreferrer" className={sourceClass}>{notes.text.page.allReports} <ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
  if (kind === 'report') {
    const href = getExperimentHref(id)
    return isExternalExperimentHref(href)
      ? <a href={href} target="_blank" rel="noopener noreferrer" className={sourceClass}>{text.report(id)} <ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
      : <Link to={href} className={sourceClass}>{text.report(id)} <ArrowRight className="h-3 w-3" aria-hidden="true" /></Link>
  }
  if (kind === 'grade' || kind === 'second-grade') {
    const grade = kind === 'second-grade' ? SECOND_GRADES[id as keyof typeof SECOND_GRADES] : HEADLINE_GRADES[id as keyof typeof HEADLINE_GRADES]
    return <Link to={`/grades/${encodeURIComponent(grade)}`} className={sourceClass}>{(kind === 'grade' ? text.grade : text.secondGrade)(id)} <ArrowRight className="h-3 w-3" aria-hidden="true" /></Link>
  }
  if (kind === 'records') {
    const [repository, ...folder] = id.split('/')
    return <a href={repositoryHref(repository as RepositoryId, folder.join('/'))} target="_blank" rel="noopener noreferrer" className={sourceClass}>{text.recordsIn(repository)} <ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
  }
  const [label, path] = kind === 'settings' || kind === 'all-settings' ? [kind === 'settings' ? text.settings(id) : text.allSettings, 'tree/main/batch-runner/experiments']
    : kind === 'tasks' ? [text.taskList, 'blob/main/batch-runner/experiments/execution_envelope/gdpval_task_catalog.json']
      : kind === 'record' ? [text.records[id as keyof typeof RECORDS], `tree/main/batch-runner/docs/run_records/${RECORDS[id as keyof typeof RECORDS]}`]
        : [text.ourNotes, kind === 'facts' ? `blob/main/data/notes/charts/${id}.yaml` : 'tree/main/data/notes']
  return <a href={`${REPOSITORY}/${path}`} target="_blank" rel="noopener noreferrer" className={sourceClass}>{label} <ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
}
