import { Fragment, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock3,
  ExternalLink,
  FlaskConical,
  FolderGit2,
  Moon,
  Sun,
} from 'lucide-react'
import { Link, useLocation, useNavigate, useNavigationType, useParams } from 'react-router-dom'
import { useTheme } from '../contexts/ThemeContext'
import KeepTogether from '../components/notes/KeepTogether'
import LanguageSwitch from '../components/notes/LanguageSwitch'
import NoteHeroVisual from '../components/notes/NoteHeroVisual'
import Prose from '../components/notes/Prose'
import NoteChart from '../components/notes/charts/NoteChart'
import { ChartPatterns } from '../components/notes/charts/forms'
import { useNotePage } from '../notes/useNotePage'
import { chartAtTop, chartsAt } from '../notes/charts/define'
import { useReports } from '../hooks/useReports'
import { useRuntimeNote } from '../hooks/useRuntimeNote'
import { useIntegrityNote } from '../hooks/useIntegrityNote'
import { usePerceptionNote } from '../hooks/usePerceptionNote'
import { useSuccessNote } from '../hooks/useSuccessNote'
import { selectPromptComplexityBenchmark, type ReadyPromptBenchmark } from '../lib/promptComplexityBenchmark'
import { selectRuntimeNoteBenchmark, type ReadyRuntimeBenchmark } from '../lib/runtimeNoteBenchmark'
import { selectIntegrityNoteBenchmark, type ReadyIntegrityBenchmark } from '../lib/integrityNoteBenchmark'
import { selectPerceptionBenchmark, type ReadyPerceptionBenchmark } from '../lib/perceptionNoteBenchmark'
import { selectSuccessNoteBenchmark, type SuccessBenchmarkReady } from '../lib/successNoteBenchmark'
import type { JournalBackground, JournalEvidence, JournalLens, NoteOrigin } from '../data/journal'
import { getExperimentHref, isExternalExperimentHref } from '../data/journalLinks'
import { repositories, repositoryHref } from '../data/repositories'
import { validateJournalCitations } from '../lib/journalCitations'
import { NOTES_NAME, NotesProvider, useNoteTitle, useNotes } from '../notes/NotesProvider'
import {
  resolveIntegrityArticle,
  resolvePerceptionArticle,
  resolvePromptComplexityArticle,
  resolveRuntimeArticle,
  resolveSuccessArticle,
} from '../notes/resolve'

const lensStyles: Record<JournalLens, string> = {
  experiment: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/20',
  engineering: 'text-blue-700 dark:text-blue-300 bg-blue-500/10 border-blue-500/20',
  task: 'text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/20',
  domain: 'text-rose-700 dark:text-rose-300 bg-rose-500/10 border-rose-500/20',
}

const citationAnchorId = (prefix: string, evidenceId: string) => `citation-${prefix}-${evidenceId}`
const evidenceAnchorId = (evidenceId: string) => `evidence-${evidenceId}`
const sectionNumber = (sectionIndex: number) => String(sectionIndex + 1).padStart(2, '0')

function InlineCitations({
  evidenceIds,
  prefix,
  evidenceLookup,
}: {
  evidenceIds?: string[]
  prefix: string
  evidenceLookup: Map<string, { source: JournalEvidence; index: number }>
}) {
  const { text } = useNotes()
  if (!evidenceIds?.length) return null
  return (
    <sup className="ml-1 inline-flex gap-0.5 align-super font-mono text-[9px] leading-none">
      {evidenceIds.map((evidenceId) => {
        const evidence = evidenceLookup.get(evidenceId)
        if (!evidence) return null
        return (
          <span
            key={evidenceId}
            id={citationAnchorId(prefix, evidenceId)}
            className="inline-block scroll-mt-24"
          >
            <a
              href={`#${evidenceAnchorId(evidenceId)}`}
              data-citation-id={evidenceId}
              aria-label={text.page.citation(evidence.index + 1, evidence.source.label)}
              title={evidence.source.label}
              className="text-emerald-700 dark:text-emerald-400 underline decoration-emerald-500/40 underline-offset-2 hover:text-emerald-600 dark:hover:text-emerald-300"
            >
              [{evidence.index + 1}]
            </a>
          </span>
        )
      })}
    </sup>
  )
}

function ExperimentDetailLink({
  experimentId,
  label,
  className,
}: {
  experimentId: string
  label: string
  className: string
}) {
  const href = getExperimentHref(experimentId)
  return isExternalExperimentHref(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {label} <ExternalLink className="h-3 w-3" />
    </a>
  ) : (
    <Link to={href} className={className}>
      {label} <ArrowRight className="h-3 w-3" />
    </Link>
  )
}

const sourceLinkClass = 'inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400'
const REPOSITORY = 'https://github.com/hyeonsangjeon/gdpval-realworks'
const generatedFile = (name: string) => `${import.meta.env.BASE_URL}generated/${name}`

function SourceLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={sourceLinkClass}>
      {children} <ExternalLink className="h-3 w-3" />
    </a>
  )
}

/** The box under every note that names the files its numbers were read from. */
function DataSource({ links, experiments, paragraphs }: { links: ReactNode; experiments?: ReactNode; paragraphs: ReactNode[] }) {
  const { text } = useNotes()
  return (
    <aside className="mb-12 border-y border-dash-border py-5 text-[11px]/[1.75] text-dash-text-secondary" aria-label={text.page.whereNumbersComeFrom}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">{text.page.whereNumbersComeFrom}</span>
        {links}
      </div>
      {experiments && <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2">{experiments}</div>}
      {paragraphs.map((paragraph, index) => (
        <div key={index} className="mt-3 text-pretty break-keep text-dash-text-muted">{paragraph}</div>
      ))}
    </aside>
  )
}

function BenchmarkDataSource({ benchmark, generated }: { benchmark: ReadyPromptBenchmark; generated: string }) {
  const { text } = useNotes()
  const { numbers, names } = text.prompt.dataSource(benchmark, generated.slice(0, 16).replace('T', ' '))
  return (
    <DataSource
      links={<>
        <SourceLink href={generatedFile('reports-index.json')}>{text.page.allReports}</SourceLink>
        {benchmark.rows.map((row) => (
          <ExperimentDetailLink key={row.shortId} experimentId={row.shortId} label={text.page.experimentPage(row.shortId)} className={sourceLinkClass} />
        ))}
      </>}
      paragraphs={[<KeepTogether>{numbers}</KeepTogether>, names]}
    />
  )
}

function RuntimeDataSource({ benchmark }: { benchmark: ReadyRuntimeBenchmark }) {
  const { text } = useNotes()
  const words = text.runtime.dataSource(benchmark)
  const { incident, sources } = benchmark
  return (
    <DataSource
      links={<>
        <SourceLink href={generatedFile('runtime-note.json')}>{words.note}</SourceLink>
        <SourceLink href={generatedFile('reports-index.json')}>{text.page.allReports}</SourceLink>
        <SourceLink href={`${REPOSITORY}/blob/main/${sources.workflow}`}>{words.workflowNow}</SourceLink>
        <SourceLink href={`${REPOSITORY}/actions/runs/${incident.action_run_id}`}>{words.stoppedRun}</SourceLink>
        <SourceLink href={`${REPOSITORY}/blob/${incident.workflow_commit}/${sources.workflow}`}>{words.workflowThen}</SourceLink>
        <SourceLink href={`${REPOSITORY}/commit/${incident.fix.commit}`}>{words.fix}</SourceLink>
        <SourceLink href={`${REPOSITORY}/blob/${incident.source_record_commit}/CHANGELOG.md`}>{words.record}</SourceLink>
      </>}
      experiments={benchmark.rows.map((row, index) => (
        <ExperimentDetailLink key={row.shortId} experimentId={row.shortId} label={words.experiments[index]} className={sourceLinkClass} />
      ))}
      paragraphs={[words.explanation]}
    />
  )
}

function IntegrityDataSource({ benchmark }: { benchmark: ReadyIntegrityBenchmark }) {
  const { text } = useNotes()
  const words = text.integrity.dataSource(benchmark)
  const { history } = benchmark
  return (
    <DataSource
      links={<>
        <SourceLink href={generatedFile('integrity-note.json')}>{words.note}</SourceLink>
        <SourceLink href={generatedFile('reports-index.json')}>{text.page.allReports}</SourceLink>
        <SourceLink href={`${REPOSITORY}/blob/${history.parent_commit}/batch-runner/core/subprocess_runner.py`}>{words.codeBefore}</SourceLink>
        <SourceLink href={`${REPOSITORY}/commit/${history.core_fix_commit}`}>{words.fix}</SourceLink>
        <SourceLink href={`${REPOSITORY}/commit/${history.followup_commit}`}>{words.followup}</SourceLink>
        <SourceLink href={`${REPOSITORY}/commit/${history.merge_commit}`}>{words.merge}</SourceLink>
      </>}
      experiments={benchmark.rows.map((row, index) => (
        <ExperimentDetailLink key={row.shortId} experimentId={row.shortId} label={words.experiments[index]} className={sourceLinkClass} />
      ))}
      paragraphs={[words.explanation]}
    />
  )
}

function PerceptionDataSource({ benchmark }: { benchmark: ReadyPerceptionBenchmark }) {
  const { text } = useNotes()
  const words = text.perception.dataSource
  const { history, sources } = benchmark
  return (
    <DataSource
      links={<>
        <SourceLink href={generatedFile('perception-note.json')}>{words.note}</SourceLink>
        <SourceLink href={generatedFile('reports-index.json')}>{text.page.allReports}</SourceLink>
        <SourceLink href={`${REPOSITORY}/blob/main/${sources.perception}`}>{words.known}</SourceLink>
        <SourceLink href={`${REPOSITORY}/commit/${history.audio_preprocessor_commit}`}>{words.audioStep}</SourceLink>
        <SourceLink href={`${REPOSITORY}/commit/${history.sandbox_multimodal_commit}`}>{words.sandboxAndVideo}</SourceLink>
        <SourceLink href={`${REPOSITORY}/commit/${history.docker_always_commit}`}>{words.sandboxRequired}</SourceLink>
      </>}
      experiments={benchmark.rows.map((row) => (
        <ExperimentDetailLink key={row.shortId} experimentId={row.shortId} label={text.page.experimentPage(row.shortId)} className={sourceLinkClass} />
      ))}
      paragraphs={[words.explanation]}
    />
  )
}

function SuccessDataSource({ benchmark }: { benchmark: SuccessBenchmarkReady }) {
  const { text } = useNotes()
  const words = text.success.dataSource(benchmark)
  const { huggingface: { repository, revision }, report, workbook, briefing, sources } = benchmark
  const hf = `https://huggingface.co/datasets/${repository}`
  return (
    <DataSource
      links={<>
        <SourceLink href={generatedFile('success-note.json')}>{words.note}</SourceLink>
        <SourceLink href={generatedFile('reports-index.json')}>{text.page.allReports}</SourceLink>
        <SourceLink href={`${hf}/blob/${revision}/self_report.json`}>{words.record}</SourceLink>
        <SourceLink href={`${hf}/tree/${revision}/deliverable_files/${workbook.task_id}`}>{words.workbook}</SourceLink>
        <SourceLink href={`${hf}/tree/${revision}/deliverable_files/${briefing.task_id}`}>{words.briefing}</SourceLink>
        <SourceLink href={`${REPOSITORY}/tree/main/${sources.grades}`}>{words.grades}</SourceLink>
        <ExperimentDetailLink experimentId={report.shortId} label={text.page.experimentPage(report.shortId)} className={sourceLinkClass} />
        {/* The one other experiment of this note: its grades are in a chart. */}
        <ExperimentDetailLink experimentId="exp003" label={text.page.experimentPage('exp003')} className={sourceLinkClass} />
      </>}
      paragraphs={[words.explanation]}
    />
  )
}

function ArticleBackground({ background, origin }: { background: JournalBackground; origin?: readonly NoteOrigin[] }) {
  const { text } = useNotes()
  return (
    <section className="border-b border-dash-border" aria-labelledby="note-background-heading">
      <div className="max-w-[760px] mx-auto px-4 md:px-6 py-10 md:py-14">
        <h2 id="note-background-heading" className="font-journal-serif text-[22px] md:text-[26px] leading-[1.4] text-dash-heading mb-5">{text.page.beforeYouRead}</h2>
        <div className="space-y-4">
          {background.paragraphs.map((paragraph, index) => (
            <p key={index} className="text-[15px]/[1.9] md:text-[16px]/[1.9] text-pretty break-keep text-dash-text"><Prose>{paragraph}</Prose></p>
          ))}
          {origin && (
            <p data-origin className="text-[13px]/[1.8] text-pretty break-keep text-dash-text-secondary">
              {text.page.origin}
              {origin.map(({ title, day, href }, index) => (
                <Fragment key={title}>
                  {index > 0 ? ', ' : ' '}
                  {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-emerald-600 dark:hover:text-emerald-400">{text.page.quoted(title)}</a> : text.page.quoted(title)} <span className="whitespace-nowrap">({day.length > 7 ? day : text.page.issue(day)})</span>
                </Fragment>
              ))}
            </p>
          )}
        </div>
        {background.terms.length > 0 && (
          <dl className="mt-8 border-t border-dash-border divide-y divide-dash-border">
            {background.terms.map((key) => (
              <div key={key} className="grid gap-1 py-4 md:grid-cols-[210px_1fr] md:gap-6">
                <dt className="text-[13px]/[1.75] font-semibold break-keep text-dash-heading">{text.terms[key].term}</dt>
                <dd className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary"><KeepTogether>{text.terms[key].meaning}</KeepTogether></dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  )
}

function BenchmarkDataState({ message, error }: { message: string; error?: boolean }) {
  return (
    <div className="max-w-[1080px] mx-auto px-4 md:px-6 py-8 md:py-10">
      <div className="border-y border-dash-border bg-dash-surface px-5 py-8 text-sm text-pretty break-keep text-dash-text-secondary" role={error ? 'alert' : 'status'}>
        {message}
      </div>
    </div>
  )
}

export default function JournalArticle() {
  const { slug } = useParams()

  return (
    <NotesProvider>
      <JournalArticleContent key={slug ?? 'missing'} slug={slug} />
    </NotesProvider>
  )
}

/** Where a reader stood when they left a note, by its entry in the history. */
const left = new Map<string, number>()

function JournalArticleContent({ slug }: { slug: string | undefined }) {
  const navigate = useNavigate()
  const { isDark, toggle: toggleTheme } = useTheme()
  const { language, text, linkTo } = useNotes()
  const page = useNotePage(slug)
  const fetched = page === 'missing' ? null : page
  const entry = text.entries.find((item) => item.slug === slug)
  // The first six notes have their text at once and wait for their charts. The others wait for both.
  const article = text.articles.find((item) => item.slug === slug) ?? fetched?.articles?.[language]
  // Without its charts a note of the first six is still a whole text.
  const charts = fetched?.charts ?? (page === 'missing' ? [] : undefined)
  useNoteTitle(entry?.title ?? text.page.notFound)
  const usesPromptBenchmark = article?.benchmark?.kind === 'prompt-complexity'
  const isReflective = article?.readingStyle === 'reflective'
  const usesRuntimeBenchmark = article?.benchmark?.kind === 'runtime'
  const usesIntegrityBenchmark = article?.benchmark?.kind === 'integrity'
  const usesPerceptionBenchmark = article?.benchmark?.kind === 'perception'
  const usesSuccessBenchmark = article?.benchmark?.kind === 'success'
  const usesReportBenchmark = usesPromptBenchmark || usesRuntimeBenchmark || usesIntegrityBenchmark || usesPerceptionBenchmark || usesSuccessBenchmark
  const { reports, generated, loading: reportsLoading, error: reportsError } = useReports(usesReportBenchmark)
  const { data: runtimeNote, loading: runtimeLoading, error: runtimeError } = useRuntimeNote(usesRuntimeBenchmark)
  const { data: integrityNote, loading: integrityLoading, error: integrityError } = useIntegrityNote(usesIntegrityBenchmark)
  const { data: perceptionNote, loading: perceptionLoading, error: perceptionError } = usePerceptionNote(usesPerceptionBenchmark)
  const { data: successNote, loading: successLoading, error: successError } = useSuccessNote(usesSuccessBenchmark)
  const promptBenchmark = usesPromptBenchmark && !reportsLoading && !reportsError
    ? selectPromptComplexityBenchmark(reports)
    : null
  const readyPromptBenchmark = promptBenchmark?.status === 'ready' ? promptBenchmark : null
  const runtimeBenchmark = usesRuntimeBenchmark && !reportsLoading && !reportsError && !runtimeLoading && !runtimeError
    ? selectRuntimeNoteBenchmark(reports, runtimeNote)
    : null
  const readyRuntimeBenchmark = runtimeBenchmark?.status === 'ready' ? runtimeBenchmark : null
  const integrityBenchmark = usesIntegrityBenchmark && !reportsLoading && !reportsError && !integrityLoading && !integrityError
    ? selectIntegrityNoteBenchmark(reports, integrityNote)
    : null
  const readyIntegrityBenchmark = integrityBenchmark?.status === 'ready' ? integrityBenchmark : null
  const perceptionBenchmark = usesPerceptionBenchmark && !reportsLoading && !reportsError && !perceptionLoading && !perceptionError
    ? selectPerceptionBenchmark(reports, perceptionNote)
    : null
  const readyPerceptionBenchmark = perceptionBenchmark?.status === 'ready' ? perceptionBenchmark : null
  const successBenchmark = usesSuccessBenchmark && !reportsLoading && !reportsError && !successLoading && !successError
    ? selectSuccessNoteBenchmark(reports, successNote)
    : null
  const readySuccessBenchmark = successBenchmark?.status === 'ready' ? successBenchmark : null
  const resolved = article && readyPromptBenchmark
    ? resolvePromptComplexityArticle(article, readyPromptBenchmark, text)
    : article && readyRuntimeBenchmark
      ? resolveRuntimeArticle(article, readyRuntimeBenchmark, text)
      : article && readyIntegrityBenchmark
        ? resolveIntegrityArticle(article, readyIntegrityBenchmark, text)
        : article && readyPerceptionBenchmark
          ? resolvePerceptionArticle(article, readyPerceptionBenchmark, text)
          : article && readySuccessBenchmark
            ? resolveSuccessArticle(article, readySuccessBenchmark, text)
            : null

  useEffect(() => {
    // At once: the style sheet scrolls smoothly, and from a link far down the next note would first show its middle.
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [slug])

  // Back leads to where the reader stood, at once: by itself the browser rides there through the whole note, or stops at
  // the citation the address still names. Otherwise the address may name a source or a sentence ('#evidence-…').
  // Either place is there only once the text has come.
  const { key, hash } = useLocation()
  const place = useRef('')
  place.current = `${key} ${slug} ${hash}`
  const wanted = useRef<number | string>((useNavigationType() === 'POP' ? left.get(place.current) : undefined) ?? hash.slice(1))
  useLayoutEffect(() => () => { left.set(place.current, window.scrollY) }, [])
  useEffect(() => {
    const { current: to } = wanted
    if (to === '' || !document.querySelector('[data-evidence-id]')) return
    wanted.current = ''
    if (typeof to === 'number') requestAnimationFrame(() => window.scrollTo({ top: to, behavior: 'instant' })) // After the browser's own scrolling.
    else document.getElementById(to)?.scrollIntoView({ behavior: 'instant' })
  })

  if (entry && !article) {
    return (
      <div lang={language} className="min-h-screen bg-dash-page text-dash-text font-journal-sans">
        <BenchmarkDataState error={page === 'missing'} message={page === 'missing' ? text.page.notLoaded : text.page.loading} />
        {page === 'missing' && <p className="text-center"><Link to={linkTo('/notes')} className="text-sm text-emerald-700 dark:text-emerald-400 underline underline-offset-4">{text.page.toNotes}</Link></p>}
      </div>
    )
  }

  if (!article) {
    return (
      <div lang={language} className="min-h-screen bg-dash-page flex items-center justify-center px-4">
        <div className="text-center">
          <BookOpen className="w-8 h-8 text-dash-text-faint mx-auto mb-4" />
          <h1 className="text-lg font-semibold text-dash-heading mb-2">{text.page.notFound}</h1>
          <Link to={linkTo('/notes')} className="text-sm text-emerald-600 dark:text-emerald-400 hover:underline">{text.page.toNotes}</Link>
        </div>
      </div>
    )
  }

  const related = (entry?.readNext
    ? entry.readNext.flatMap((next) => text.entries.filter((item) => item.slug === next))
    : text.entries.filter((item) => item.slug !== article.slug && item.relatedExperiments.some((id) => article.relatedExperiments.includes(id)))
  ).slice(0, 2)
  const records = entry?.repositories ?? []
  const opening = charts && chartAtTop(charts)
  const displayedMetrics = resolved?.metrics ?? article.metrics
  const benchmarkReady = readyPromptBenchmark || readyRuntimeBenchmark || readyIntegrityBenchmark || readyPerceptionBenchmark || readySuccessBenchmark
  const displayedSections = (usesRuntimeBenchmark && !readyRuntimeBenchmark) || (usesIntegrityBenchmark && !readyIntegrityBenchmark) || (usesPerceptionBenchmark && !readyPerceptionBenchmark) || (usesSuccessBenchmark && !readySuccessBenchmark)
    ? []
    : (resolved?.sections ?? article.sections)
      .filter((section) => !section.benchmarkNarrative || benchmarkReady)
  const hasCitationContract = Boolean(
    article.thesisCitations?.length
    || article.evidence.some((source) => source.id)
    || article.sections.some((section) => (
      section.paragraphCitations?.length || section.calloutCitations?.length
    )),
  )
  const citationsReady = !hasCitationContract || !usesReportBenchmark || Boolean(benchmarkReady)
  const citationError = citationsReady
    ? validateJournalCitations(article, displayedSections)
    : null
  if (citationError) {
    return (
      <div lang={language} className="min-h-screen bg-dash-page text-dash-text font-journal-sans">
        <BenchmarkDataState error message={text.page.brokenCitations(citationError)} />
      </div>
    )
  }
  const evidenceLookup = citationsReady
    ? new Map(
      article.evidence.flatMap((source, index) => source.id ? [[source.id, { source, index }] as const] : []),
    )
    : new Map<string, { source: JournalEvidence; index: number }>()
  const citationBackrefs = new Map<string, { anchorId: string; place: string }[]>()
  const registerBackrefs = (evidenceIds: string[] | undefined, prefix: string, place: string) => {
    for (const evidenceId of evidenceIds ?? []) {
      if (!evidenceLookup.has(evidenceId)) continue
      const refs = citationBackrefs.get(evidenceId) ?? []
      refs.push({ anchorId: citationAnchorId(prefix, evidenceId), place })
      citationBackrefs.set(evidenceId, refs)
    }
  }
  if (citationsReady) {
    registerBackrefs(article.thesisCitations, 'thesis', text.page.inShort)
    displayedSections.forEach((section, sectionIndex) => {
      // The same number and label the section carries above its heading.
      const sectionName = [sectionNumber(sectionIndex), section.label].filter(Boolean).join(' ')
      section.paragraphCitations?.forEach((evidenceIds, paragraphIndex) => {
        registerBackrefs(evidenceIds, `section-${sectionIndex + 1}-paragraph-${paragraphIndex + 1}`, text.page.paragraphOf(sectionName, paragraphIndex + 1))
      })
      registerBackrefs(section.calloutCitations, `section-${sectionIndex + 1}-callout`, text.page.addedTo(sectionName))
    })
  }

  return (
    <div lang={language} className="min-h-screen bg-dash-page text-dash-text font-journal-sans">
      <header className="border-b border-dash-border bg-dash-page/90 backdrop-blur-md sticky top-0 z-40 print:static">
        {/* On a phone the switch goes under the name, where there is room for it. */}
        <div className="max-w-[980px] mx-auto px-4 md:px-6 py-3 grid grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_1fr_auto_auto] items-center gap-x-3">
          <button
            onClick={() => navigate(linkTo('/notes'))}
            className="row-span-2 sm:row-span-1 inline-flex items-center justify-center w-9 h-9 rounded-lg border border-dash-border bg-dash-card hover:bg-dash-card-hover text-dash-text-secondary hover:text-dash-heading transition-colors"
            title={text.page.toNotes}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <Link to={linkTo('/notes')} className="justify-self-start flex items-center gap-2 text-sm font-semibold text-dash-heading">
            <BookOpen className="w-4 h-4 text-emerald-500" />
            {NOTES_NAME}
          </Link>
          <LanguageSwitch className="col-start-2 row-start-2 pl-6 sm:col-start-3 sm:row-start-1 sm:pl-0" />
          <button
            onClick={toggleTheme}
            className="col-start-3 row-start-1 row-span-2 sm:col-start-4 sm:row-span-1 inline-flex items-center justify-center w-9 h-9 rounded-lg border border-dash-border bg-dash-card hover:bg-dash-card-hover text-dash-text-secondary hover:text-dash-heading transition-colors"
            title={isDark ? text.page.lightMode : text.page.darkMode}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <ChartPatterns />
      <article>
        <header className="border-b border-dash-border bg-dash-surface">
          <div className="max-w-[860px] mx-auto px-4 md:px-6 py-12 md:py-20">
            <div className="flex flex-wrap items-center gap-3 mb-6">
              <span className={`inline-flex border rounded px-2 py-1 text-[10px] font-medium ${lensStyles[article.lens]}`}>
                {text.lensLabels[article.lens]}
              </span>
              <span className="text-[11px] break-keep text-dash-text-muted">{text.page.ranIn(article.period)}</span>
            </div>
            <h1 className="font-journal-serif text-[34px] md:text-[52px] leading-[1.13] tracking-normal text-balance break-keep text-dash-heading mb-6"><KeepTogether>{article.title}</KeepTogether></h1>
            <p className="max-w-[720px] text-[15px] md:text-[17px] text-dash-text-secondary leading-[1.8] text-pretty break-keep mb-7"><KeepTogether>{article.dek}</KeepTogether></p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-5 border-t border-dash-border text-[11px] text-dash-text-muted">
              <span>{text.page.dates(article.publishedAt, article.revisedAt)}</span>
              <span className="inline-flex items-center gap-1.5"><Clock3 className="w-3.5 h-3.5" /> {text.page.readingTime(article.readingMinutes)}</span>
              {article.relatedExperiments.length > 0 && <span className="inline-flex items-center gap-1.5"><FlaskConical className="w-3.5 h-3.5" /> {text.page.experimentCount(article.relatedExperiments.length)}</span>}
              {records.length > 0 && <span className="inline-flex items-center gap-1.5"><FolderGit2 className="w-3.5 h-3.5" /> {text.page.repositoryCount(records.length)}</span>}
            </div>
          </div>
        </header>

        {article.background && <ArticleBackground background={article.background} origin={article.origin} />}

        {article.hero && (!usesReportBenchmark || benchmarkReady) && (
          <NoteHeroVisual
            hero={resolved?.hero ?? article.hero}
            promptBenchmark={readyPromptBenchmark ?? undefined}
            runtimeBenchmark={readyRuntimeBenchmark ?? undefined}
            integrityBenchmark={readyIntegrityBenchmark ?? undefined}
            perceptionBenchmark={readyPerceptionBenchmark ?? undefined}
            successBenchmark={readySuccessBenchmark ?? undefined}
          />
        )}
        {/* A note without a drawn picture may have one of its charts in the same place. */}
        {opening && <div className="max-w-[1080px] mx-auto px-4 md:px-6"><div className="mx-auto max-w-[940px] [&>figure]:mb-0"><NoteChart chart={opening} /></div></div>}
        {usesPromptBenchmark && reportsLoading && <BenchmarkDataState message={text.prompt.states.loading} />}
        {usesPromptBenchmark && reportsError && <BenchmarkDataState error message={text.prompt.states.reportsError(reportsError)} />}
        {usesPromptBenchmark && promptBenchmark?.status === 'missing' && (
          <BenchmarkDataState error message={text.prompt.states.missing(promptBenchmark.missingIds.join(', '))} />
        )}
        {usesPromptBenchmark && promptBenchmark?.status === 'invalid' && (
          <BenchmarkDataState error message={text.prompt.states.invalid(promptBenchmark.invalidIds.join(', '))} />
        )}
        {usesRuntimeBenchmark && (reportsLoading || runtimeLoading) && <BenchmarkDataState message={text.runtime.states.loading} />}
        {usesRuntimeBenchmark && reportsError && <BenchmarkDataState error message={text.runtime.states.reportsError(reportsError)} />}
        {usesRuntimeBenchmark && runtimeError && <BenchmarkDataState error message={text.runtime.states.noteError(runtimeError)} />}
        {usesRuntimeBenchmark && runtimeBenchmark?.status === 'missing' && (
          <BenchmarkDataState error message={text.runtime.states.missing(runtimeBenchmark.missingIds.join(', '))} />
        )}
        {usesRuntimeBenchmark && runtimeBenchmark?.status === 'invalid' && (
          <BenchmarkDataState error message={text.runtime.states.invalid(runtimeBenchmark.invalidSources.join(', '))} />
        )}
        {usesIntegrityBenchmark && (reportsLoading || integrityLoading) && <BenchmarkDataState message={text.integrity.states.loading} />}
        {usesIntegrityBenchmark && reportsError && <BenchmarkDataState error message={text.integrity.states.reportsError(reportsError)} />}
        {usesIntegrityBenchmark && integrityError && <BenchmarkDataState error message={text.integrity.states.noteError(integrityError)} />}
        {usesIntegrityBenchmark && integrityBenchmark?.status === 'missing' && (
          <BenchmarkDataState error message={text.integrity.states.missing(integrityBenchmark.missingIds.join(', '))} />
        )}
        {usesIntegrityBenchmark && integrityBenchmark?.status === 'invalid' && (
          <BenchmarkDataState error message={text.integrity.states.invalid(integrityBenchmark.invalidSources.join(', '))} />
        )}
        {usesPerceptionBenchmark && (reportsLoading || perceptionLoading) && <BenchmarkDataState message={text.perception.states.loading} />}
        {usesPerceptionBenchmark && reportsError && <BenchmarkDataState error message={text.perception.states.reportsError(reportsError)} />}
        {usesPerceptionBenchmark && perceptionError && <BenchmarkDataState error message={text.perception.states.noteError(perceptionError)} />}
        {usesPerceptionBenchmark && perceptionBenchmark?.status === 'missing' && (
          <BenchmarkDataState error message={text.perception.states.missing(perceptionBenchmark.missingIds.join(', '))} />
        )}
        {usesPerceptionBenchmark && perceptionBenchmark?.status === 'invalid' && (
          <BenchmarkDataState error message={text.perception.states.invalid(perceptionBenchmark.invalidSources.join(', '))} />
        )}
        {usesSuccessBenchmark && (reportsLoading || successLoading) && <BenchmarkDataState message={text.success.states.loading} />}
        {usesSuccessBenchmark && reportsError && <BenchmarkDataState error message={text.success.states.reportsError(reportsError)} />}
        {usesSuccessBenchmark && successError && <BenchmarkDataState error message={text.success.states.noteError(successError)} />}
        {usesSuccessBenchmark && successBenchmark?.status === 'missing' && (
          <BenchmarkDataState error message={text.success.states.missing(successBenchmark.missingIds.join(', '))} />
        )}
        {usesSuccessBenchmark && successBenchmark?.status === 'invalid' && (
          <BenchmarkDataState error message={text.success.states.invalid(successBenchmark.invalidSources.join(', '))} />
        )}

        {page === 'missing' && <BenchmarkDataState error message={text.page.chartsNotLoaded} />}
        {citationsReady && charts && <div className="max-w-[760px] mx-auto px-4 md:px-6 py-12 md:py-16">
          <div className="mb-14 md:mb-16">
            <div className="flex items-center gap-3 mb-4" aria-hidden="true">
              <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">{text.page.inShort}</span>
              <span className="h-px w-10 bg-emerald-500/40" />
            </div>
            <blockquote className="border-l-2 border-emerald-500 pl-4 md:pl-7 py-1 font-journal-serif text-[19px] md:text-[25px] leading-[1.75] md:leading-[1.65] tracking-normal text-pretty break-keep text-dash-heading">
              <KeepTogether>{article.thesis}</KeepTogether>
              <InlineCitations evidenceIds={article.thesisCitations} prefix="thesis" evidenceLookup={evidenceLookup} />
            </blockquote>
          </div>

          {displayedMetrics.length > 0 && (
            <div className="grid grid-cols-3 border-y border-dash-border mb-16 md:mb-20">
              {displayedMetrics.map((metric, index) => (
                <div key={index} className="py-6 md:py-7 px-2 md:px-4 text-center border-r border-dash-border last:border-r-0">
                  <div className="font-mono text-xl md:text-[28px] font-semibold text-dash-heading mb-2">{metric.value}</div>
                  <div className="text-[10px] md:text-xs text-balance break-keep text-dash-text-muted leading-[1.5]">{metric.label}</div>
                  {metric.note && <div className="text-[10px]/[1.5] text-balance break-keep text-dash-text-muted mt-1.5">{metric.note}</div>}
                </div>
              ))}
            </div>
          )}

          <div className={isReflective ? 'space-y-20 md:space-y-28' : 'space-y-16 md:space-y-20'}>
            {displayedSections.map((section, sectionIndex) => (
              <section key={sectionIndex} className={isReflective ? 'scroll-mt-24' : undefined}>
                <div className={isReflective ? 'mb-8 md:mb-10' : 'mb-6 md:mb-8'}>
                  <div className={isReflective ? 'flex items-center gap-3 mb-4' : 'flex items-center gap-3 mb-3'} aria-hidden="true">
                    <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                      {sectionNumber(sectionIndex)}
                    </span>
                    <span className="h-px w-8 bg-dash-border-active" />
                    {section.label && (
                      <span className="font-mono text-[10px] text-dash-text-muted">{section.label}</span>
                    )}
                  </div>
                  <h2 className={isReflective
                    ? 'max-w-[660px] font-journal-serif text-[28px] md:text-[34px] leading-[1.42] tracking-normal text-balance break-keep text-dash-heading'
                    : 'font-journal-serif text-[26px] md:text-[30px] leading-[1.35] tracking-normal text-balance break-keep text-dash-heading'}>
                    <KeepTogether>{section.heading}</KeepTogether>
                  </h2>
                </div>
                <div className={isReflective ? 'space-y-7 md:space-y-8' : 'space-y-5'}>
                  {section.paragraphs.map((paragraph, paragraphIndex) => (
                    <Fragment key={paragraphIndex}>
                      <p
                        className={isReflective
                          ? `max-w-[700px] text-[16px]/[2.05] md:text-[17px]/[2.05] text-pretty break-keep ${paragraphIndex === 0 ? 'text-dash-heading' : 'text-dash-text'}`
                          : 'text-[15px]/[1.9] md:text-[16px]/[1.9] text-pretty break-keep text-dash-text'}
                      >
                        <Prose>{paragraph}</Prose>
                        <InlineCitations
                          evidenceIds={section.paragraphCitations?.[paragraphIndex]}
                          prefix={`section-${sectionIndex + 1}-paragraph-${paragraphIndex + 1}`}
                          evidenceLookup={evidenceLookup}
                        />
                      </p>
                      {chartsAt(charts, sectionIndex + 1, paragraphIndex + 1).map((chart) => <NoteChart key={chart.id} chart={chart} />)}
                    </Fragment>
                  ))}
                </div>
                {section.points && (
                  <ul className="mt-7 border-y border-dash-border divide-y divide-dash-border">
                    {section.points.map((point, pointIndex) => (
                      <li key={pointIndex} className="flex gap-4 py-4 text-[15px] md:text-base leading-[1.75] text-pretty break-keep text-dash-text-secondary">
                        <span className="font-mono text-[10px] text-emerald-500 pt-1.5">{String(pointIndex + 1).padStart(2, '0')}</span>
                        <span><Prose>{point}</Prose></span>
                      </li>
                    ))}
                  </ul>
                )}
                {section.callout && (
                  <div className={isReflective
                    ? 'mt-10 border-y border-dash-border px-1 md:px-6 py-6 font-journal-serif text-[15px]/[1.9] md:text-[16px]/[1.9] text-pretty break-keep text-dash-text-secondary'
                    : 'mt-8 bg-dash-surface/60 border-y border-dash-border px-5 py-5 text-[13px] md:text-sm text-pretty break-keep text-dash-text leading-7'}>
                    <Prose>{section.callout}</Prose>
                    <InlineCitations
                      evidenceIds={section.calloutCitations}
                      prefix={`section-${sectionIndex + 1}-callout`}
                      evidenceLookup={evidenceLookup}
                    />
                  </div>
                )}
              </section>
            ))}
          </div>

          <section className="mt-20 md:mt-24 pt-9 border-t border-dash-border">
            <div className="flex items-center gap-4 mb-5">
              <h2 className="font-journal-serif text-xl text-dash-heading">{article.relatedExperiments.length ? text.page.experimentsHeading : text.page.recordsHeading}</h2>
              <span className="h-px flex-1 bg-dash-border" aria-hidden="true" />
            </div>
            <div className="flex flex-wrap gap-2">
              {article.relatedExperiments.map((experiment) => {
                const href = getExperimentHref(experiment)
                const className = 'inline-flex items-center gap-1.5 font-mono text-[11px] text-dash-text-secondary bg-dash-card border border-dash-border rounded px-2.5 py-1.5 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-500/30 transition-colors'
                return isExternalExperimentHref(href) ? (
                  <a key={experiment} href={href} target="_blank" rel="noopener noreferrer" className={className}>
                    {experiment} <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <Link key={experiment} to={href} className={className}>
                    {experiment} <ArrowRight className="w-3 h-3" />
                  </Link>
                )
              })}
              {records.map((id) => (
                <a key={id} href={repositoryHref(id)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-mono text-[11px] text-dash-text-secondary bg-dash-card border border-dash-border rounded px-2.5 py-1.5 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-500/30 transition-colors">
                  {id}@{repositories[id].slice(0, 7)} <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          </section>

          <section className="mt-14">
            <div className="flex items-center gap-4 mb-5">
              <h2 className="font-journal-serif text-xl text-dash-heading">{text.page.sources}</h2>
              <span className="h-px flex-1 bg-dash-border" aria-hidden="true" />
            </div>
            <div className="border-t border-dash-border">
              {article.evidence.map((source, sourceIndex) => {
                const sourceId = source.id ?? `source-${sourceIndex + 1}`
                const backrefs = citationBackrefs.get(sourceId) ?? []
                return (
                <div
                  key={source.id ?? source.href}
                  id={evidenceAnchorId(sourceId)}
                  data-evidence-id={sourceId}
                  className="scroll-mt-24 grid grid-cols-[28px_1fr] gap-3 md:gap-4 py-5 border-b border-dash-border target:bg-emerald-500/5 transition-colors"
                >
                  <span className="font-mono text-[10px] font-semibold text-dash-text-secondary pt-0.5">{String(sourceIndex + 1).padStart(2, '0')}</span>
                  <div>
                    <a
                      href={source.href}
                      target={source.href.startsWith('http') ? '_blank' : undefined}
                      rel={source.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                      className="group/source grid grid-cols-[1fr_auto] gap-3 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                    >
                      <span className="text-[13px] font-medium text-pretty break-keep text-dash-heading group-hover/source:text-emerald-600 dark:group-hover/source:text-emerald-400">{source.label}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-dash-text-faint group-hover/source:text-emerald-500 flex-shrink-0 mt-0.5" />
                    </a>
                    <div className="text-xs text-pretty break-keep text-dash-text-secondary leading-[1.7]"><KeepTogether>{source.detail}</KeepTogether></div>
                    {source.source && <div className="mt-2 font-mono text-[10px]/[1.6] text-dash-text-faint [overflow-wrap:anywhere]"><KeepTogether>{source.source}</KeepTogether></div>}
                    {backrefs.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1" role="group" aria-label={text.page.citedIn}>
                        {backrefs.map(({ anchorId, place }) => (
                          <a
                            key={anchorId}
                            href={`#${anchorId}`}
                            aria-label={text.page.backTo(place, source.label)}
                            className="inline-flex min-h-6 items-center gap-1 py-1 text-[10px] whitespace-nowrap text-dash-text-muted hover:text-emerald-600 dark:hover:text-emerald-400"
                          >
                            <ArrowLeft className="w-2.5 h-2.5" /> {place}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )})}
            </div>
            <div className="mt-10">
              {readyPromptBenchmark && <BenchmarkDataSource benchmark={readyPromptBenchmark} generated={generated} />}
              {readyRuntimeBenchmark && <RuntimeDataSource benchmark={readyRuntimeBenchmark} />}
              {readyIntegrityBenchmark && <IntegrityDataSource benchmark={readyIntegrityBenchmark} />}
              {readyPerceptionBenchmark && <PerceptionDataSource benchmark={readyPerceptionBenchmark} />}
              {readySuccessBenchmark && <SuccessDataSource benchmark={readySuccessBenchmark} />}
            </div>
          </section>

          {related.length > 0 && (
            <section className="mt-20 pt-9 border-t border-dash-border">
              <div className="flex items-center gap-4 mb-6">
                <h2 className="font-journal-serif text-xl text-dash-heading">{text.page.readNext}</h2>
                <span className="h-px flex-1 bg-dash-border" aria-hidden="true" />
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                {related.map((item) => (
                  <Link key={item.slug} to={linkTo(`/notes/${item.slug}`)} className="group bg-dash-card border border-dash-border rounded-lg p-5 hover:bg-dash-card-hover transition-colors">
                    <div className="text-[10px] text-dash-text-muted mb-3">{text.lensLabels[item.lens]}</div>
                    <h3 className="font-journal-serif text-[19px] leading-[1.45] tracking-normal text-pretty break-keep text-dash-heading group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors mb-4">{item.title}</h3>
                    <span className="inline-flex items-center gap-1 text-[10px] text-dash-text-muted">{text.page.read} <ArrowRight className="w-3 h-3" /></span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>}
      </article>
    </div>
  )
}