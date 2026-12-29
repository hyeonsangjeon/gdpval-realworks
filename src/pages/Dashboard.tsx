import { useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import LeaderboardView from '../components/dashboard/LeaderboardView'
import RunNumbers from '../components/dashboard/RunNumbers'
import TrendView from '../components/dashboard/TrendView'
import ErrorAnalysisView from '../components/dashboard/ErrorAnalysisView'
import GradingAnalysisView from '../components/dashboard/GradingAnalysisView'
import ResultsView from '../components/results/ResultsView'
import AboutModal from '../components/common/AboutModal'
import { useReports } from '../hooks/useReports'
import { useTheme } from '../contexts/ThemeContext'
import { OFFICIAL_TASK_COUNT } from '../lib/officialFilter'
import { resolveBuildProvenance } from '../lib/buildProvenance'
import { fmtUtcTimestamp } from '../lib/format'
import {
  getDashboardDisplayData,
} from '../lib/officialExperimentScope.js'

type TabKey = 'results' | 'runs' | 'trends' | 'errors' | 'grading'

/** Every tab has an address: `/` is the results, `/?tab=runs` the list of runs. */
const TABS: { id: TabKey; label: string }[] = [
  { id: 'results', label: 'Results' },
  { id: 'runs', label: 'Runs' },
  { id: 'trends', label: 'Trends' },
  { id: 'errors', label: 'Errors' },
  { id: 'grading', label: 'Grading' },
]

const BUILD_PROVENANCE = resolveBuildProvenance({
  version: __APP_VERSION__,
  sha: import.meta.env.VITE_BUILD_SHA,
  repository: import.meta.env.VITE_BUILD_REPOSITORY,
})

// Parse "138m 37s" → seconds for sorting
const parseDuration = (d: string) => {
  const m = d.match(/(\d+)m/)
  const s = d.match(/(\d+)s/)
  return (m ? parseInt(m[1]) * 60 : 0) + (s ? parseInt(s[1]) : 0)
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  // `?debug=1` reveals demo/smoke/subset entries hidden in the default view.
  // Display toggle only (not access control) — these reports are not sensitive.
  const debug = searchParams.get('debug') === '1'
  const tab = TABS.find(({ id }) => id === searchParams.get('tab'))?.id ?? 'results'
  // The tabs stand in a header that never scrolls away: another tab starts at its top, and only the way back keeps the place.
  const moved = useNavigationType()
  useLayoutEffect(() => { if (moved !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' }) }, [tab, moved])
  // Every tab has an address, so it has a name of its own in the history, in the bookmarks and for a screen reader.
  useEffect(() => {
    const name = 'GDPVal RealWorks Dashboard'
    if (tab !== 'results') document.title = `${TABS.find(({ id }) => id === tab)?.label} | ${name}`
    return () => { document.title = name }
  }, [tab])
  // The first screen draws nothing from the reports. The other tabs load them once and keep them.
  const [wanted, setWanted] = useState(tab !== 'results')
  if (!wanted && tab !== 'results') setWanted(true)
  const { reports, experiments, sectorMatrix, generated, loading, error } = useReports(wanted)
  const { isDark, toggle: toggleTheme } = useTheme()
  const [aboutOpen, setAboutOpen] = useState(false)

  // Scope experiments and report narratives/errors together, then sort.
  const { experiments: displayExperiments, reports: displayReports } = useMemo(() => {
    const scoped = getDashboardDisplayData(
      experiments,
      reports,
      { debug },
    )
    scoped.experiments.sort((a, b) => {
      const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime()
      if (dateDiff !== 0) return dateDiff
      return parseDuration(b.duration) - parseDuration(a.duration)
    })
    return scoped
  }, [experiments, reports, debug])
  // Keep global benchmark copy stable even when debug mode reveals subsets.
  const totalTasks = OFFICIAL_TASK_COUNT

  const address = (id: TabKey) => {
    const search = new URLSearchParams()
    if (id !== 'results') search.set('tab', id)
    if (debug) search.set('debug', '1')
    const text = search.toString()
    return { pathname: '/', search: text && `?${text}` }
  }

  return (
    <div className="flex min-h-screen flex-col bg-dash-page">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-dash-card focus:px-3 focus:py-2 focus:text-sm focus:text-dash-heading">Skip to the content</a>
      <header className="sticky top-0 z-40 border-b border-dash-border bg-dash-card print:static">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-1 px-4 md:gap-x-5 md:flex-nowrap md:px-6 lg:gap-x-7">
          <h1 className="shrink-0 py-3 font-serif text-lg font-semibold text-dash-heading md:text-[21px] md:leading-9">GDPVal RealWorks</h1>
          <nav aria-label="Pages" className="scrollbar-hide order-last -mx-4 flex w-[calc(100%+2rem)] gap-x-5 overflow-x-auto px-4 md:order-none md:mx-0 md:w-auto md:gap-x-4 md:px-0 lg:gap-x-6">
            {TABS.map(({ id, label }) => <TabLink key={id} to={address(id)} current={id === tab}>{label}</TabLink>)}
            <TabLink to={{ pathname: '/notes' }}>Notes</TabLink>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1 text-sm text-dash-text-secondary">
            <button type="button" onClick={() => setAboutOpen(true)} className="rounded-md px-2 py-2 underline-offset-4 hover:text-dash-heading hover:underline"><span className="hidden lg:inline">How to read this</span><span className="lg:hidden">Help</span></button>
            <a href="https://github.com/hyeonsangjeon/gdpval-realworks" target="_blank" rel="noopener noreferrer" className="rounded-md px-2 py-2 underline-offset-4 hover:text-dash-heading hover:underline">GitHub</a>
            <button type="button" onClick={toggleTheme} aria-label={isDark ? 'Use the light theme' : 'Use the dark theme'} title={isDark ? 'Light theme' : 'Dark theme'} className="rounded-md p-2 hover:bg-dash-surface hover:text-dash-heading">
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main id="content" tabIndex={-1} className="scroll-mt-24 md:scroll-mt-16 mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 outline-none md:px-6 md:py-9">
        {tab === 'results' ? <ResultsView /> : error ? (
          <div role="alert" className="py-20 text-center">
            <p className="font-semibold text-dash-heading">Error loading reports</p>
            <p className="mt-2 text-sm text-dash-text-secondary">{error}</p>
          </div>
        ) : loading || !generated ? (
          <div role="status" className="py-20 text-center">
            <div aria-hidden="true" className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-2 border-dash-text-faint border-t-dash-heading" />
            <p className="text-dash-text-secondary">Loading experiments...</p>
          </div>
        ) : tab === 'runs' ? (
          <>
            <RunNumbers experiments={displayExperiments} totalTasks={totalTasks} />
            <LeaderboardView
              experiments={displayExperiments}
              sectorMatrix={sectorMatrix}
              onSelectExperiment={(shortId) => navigate(`/experiments/${shortId}`)}
              totalTasks={totalTasks}
            />
          </>
        ) : tab === 'trends' ? <TrendView experiments={displayExperiments} />
          : tab === 'errors' ? <ErrorAnalysisView experiments={displayExperiments} reports={displayReports} />
            : <GradingAnalysisView debug={debug} />}
      </main>

      <footer className="mt-10 border-t border-dash-border bg-dash-card">
        <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-1 px-4 py-5 text-xs text-dash-text-muted md:flex-row md:px-6">
          {generated ? (
            <p aria-label="Dashboard data generation time">
              Data generated {fmtUtcTimestamp(generated)}
            </p>
          ) : <span />}
          {BUILD_PROVENANCE.kind === 'published' ? (
            <a
              href={BUILD_PROVENANCE.commitUrl}
              aria-label={BUILD_PROVENANCE.accessibleLabel}
              title={BUILD_PROVENANCE.accessibleLabel}
              data-build-provenance="published"
              className="max-w-full rounded-sm text-center font-mono text-xs text-dash-text-secondary hover:text-dash-heading transition-colors"
            >
              {BUILD_PROVENANCE.displayLabel}
            </a>
          ) : (
            <span
              aria-label={BUILD_PROVENANCE.accessibleLabel}
              data-build-provenance="local"
              className="max-w-full text-center font-mono text-xs text-dash-text-secondary"
            >
              {BUILD_PROVENANCE.displayLabel}
            </span>
          )}
        </div>
      </footer>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} totalTasks={totalTasks} />
    </div>
  )
}

function TabLink({ to, current = false, children }: { to: { pathname: string; search?: string }; current?: boolean; children: ReactNode }) {
  return (
    <Link
      to={to}
      aria-current={current ? 'page' : undefined}
      className={`whitespace-nowrap border-b-[3px] pb-2 pt-1 text-[15px] md:pb-[15px] md:pt-[18px] ${current ? 'border-dash-accent font-semibold text-dash-accent' : 'border-transparent text-dash-text-secondary hover:text-dash-heading'}`}
    >
      {children}
    </Link>
  )
}
