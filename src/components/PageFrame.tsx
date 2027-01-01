import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useSearchParams, type Location } from 'react-router-dom'
import { AlertTriangle, BookOpen, ClipboardCheck, LayoutGrid, List, Moon, Sun, type LucideIcon } from 'lucide-react'
import Boundary from './Boundary'
import AboutModal from './common/AboutModal'
import { useTheme } from '../contexts/ThemeContext'
import { useKeptPlace } from '../hooks/useKeptPlace'
import { OFFICIAL_TASK_COUNT } from '../lib/officialFilter'
import { resolveBuildProvenance } from '../lib/buildProvenance'
import { fmtUtcTimestamp } from '../lib/format'

export type TabKey = 'results' | 'runs' | 'errors' | 'grading'

/** Every tab has an address: `/` is the results, `/?tab=runs` the list of runs. */
export const TABS: { id: TabKey; label: string }[] = [
  { id: 'results', label: 'Results' },
  { id: 'runs', label: 'Runs' },
  { id: 'errors', label: 'Errors' },
  { id: 'grading', label: 'Grading' },
]

/** The pages at the bottom of a phone's screen. */
const SIGNS: Partial<Record<string, LucideIcon>> = { results: LayoutGrid, runs: List, errors: AlertTriangle, grading: ClipboardCheck, notes: BookOpen }

const SITE = 'GDPVal RealWorks Dashboard'

/** Stands where a page will be while its code is fetched, about as tall as the page, so that nothing below it jumps. */
export const ON_ITS_WAY = <p role="status" className="h-[80vh] text-sm text-dash-text-secondary">Loading the page</p>

const BUILD_PROVENANCE = resolveBuildProvenance({
  version: __APP_VERSION__,
  sha: import.meta.env.VITE_BUILD_SHA,
  repository: import.meta.env.VITE_BUILD_REPOSITORY,
})

/** The address of a tab. `?debug=1` stays on while a reader goes from page to page. `more` is a choice that the tab then opens with, such as a model. */
export function tabAddress(id: TabKey, debug: boolean, more: Record<string, string> = {}) {
  const search = new URLSearchParams(id === 'results' ? more : { tab: id, ...more })
  if (debug) search.set('debug', '1')
  const text = search.toString()
  return { pathname: '/', search: text && `?${text}` }
}

/** The address of the page of a run or of a grading. `?debug=1` stays on here too. `more` is what else belongs behind the question mark, such as the task to open. */
export function pageAddress(page: 'experiments' | 'grades', id: string, debug: boolean, more: Record<string, string> = {}) {
  const text = new URLSearchParams({ ...more, ...(debug ? { debug: '1' } : {}) }).toString()
  return { pathname: `/${page}/${encodeURIComponent(id)}`, search: text && `?${text}` }
}

export const useDebug = () => useSearchParams()[0].get('debug') === '1'

/**
 * What stands around every page of the dashboard: the name, the tabs, the theme,
 * the help and the build. `tab` is the tab that is open. A page below a tab
 * passes none, names itself in its own heading and in `title`, and says with
 * `under` which tab it belongs to. On a phone the tabs are at the bottom of the
 * screen, in reach of a thumb.
 */
export default function PageFrame({ tab, under, title, generated, children }: { tab?: TabKey; under?: TabKey | 'notes'; title?: string; generated?: string | null; children: ReactNode }) {
  useKeptPlace()
  const location = useLocation()
  useEffect(() => {
    if (!title) return undefined
    document.title = `${title} | ${SITE}`
    return () => { document.title = SITE }
  }, [title])
  const debug = useDebug()
  const { isDark, toggle: toggleTheme } = useTheme()
  /** Where the window "How to read this" was opened. It belongs to that place, so the way back closes it. */
  const [aboutAt, setAboutAt] = useState<Location | null>(null)
  const address = (id: TabKey) => tabAddress(id, debug)
  const Site = tab ? 'h1' : 'p'
  const pages = [...TABS.map(({ id, label }) => ({ id: id as string, label, to: address(id) })), { id: 'notes', label: 'Notes', to: { pathname: '/notes', search: '' } }]
  const mark = (id: string) => (id === tab ? 'page' : id === under ? 'true' : undefined)

  return (
    <div className="flex min-h-screen flex-col bg-dash-page pb-[calc(49px+env(safe-area-inset-bottom))] md:pb-0 print:pb-0">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-dash-card focus:px-3 focus:py-2 focus:text-sm focus:text-dash-heading">Skip to the content</a>
      <header className="sticky top-0 z-40 border-b border-dash-border bg-dash-card print:static">
        <div className="mx-auto flex max-w-[1240px] items-center px-4 min-[360px]:gap-x-1 md:gap-x-5 md:px-6 lg:gap-x-7">
          <Site data-site className="shrink-0 py-3 font-serif text-[17px]/7 font-semibold min-[360px]:text-lg text-dash-heading md:text-[21px] md:leading-9">{tab ? 'GDPVal RealWorks' : <Link to={address('results')}>GDPVal RealWorks</Link>}</Site>
          <nav aria-label="Pages" className="hidden gap-x-4 md:flex lg:gap-x-6">
            {pages.map(({ id, label, to }) => <Link key={id} to={to} aria-current={mark(id)} className={`whitespace-nowrap border-b-[3px] pb-[15px] pt-[18px] text-[15px] ${mark(id) ? 'border-dash-accent font-semibold text-dash-accent' : 'border-transparent text-dash-text-secondary hover:text-dash-heading'}`}>{label}</Link>)}
          </nav>
          <div className="ml-auto flex shrink-0 items-center text-sm min-[360px]:gap-1 text-dash-text-secondary">
            <button type="button" onClick={() => setAboutAt(location)} className="rounded-md px-1.5 py-2 underline-offset-4 sm:px-2 hover:text-dash-heading hover:underline"><span className="hidden lg:inline">How to read this</span><span className="lg:hidden">Help</span></button>
            <a href="https://github.com/hyeonsangjeon/gdpval-realworks" target="_blank" rel="noopener noreferrer" className="rounded-md px-1.5 py-2 underline-offset-4 sm:px-2 hover:text-dash-heading hover:underline">GitHub</a>
            <button type="button" onClick={toggleTheme} aria-label={isDark ? 'Use the light theme' : 'Use the dark theme'} title={isDark ? 'Light theme' : 'Dark theme'} className="rounded-md p-2 hover:bg-dash-surface hover:text-dash-heading">
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main id="content" tabIndex={-1} className="mx-auto scroll-mt-16 w-full max-w-[1240px] flex-1 px-4 py-6 outline-none md:px-6 md:py-9">
        <Boundary at={location} heading={tab ? 'h2' : 'h1'} frame={(message) => message}>
          <Suspense fallback={ON_ITS_WAY}>{children}</Suspense>
        </Boundary>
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

      <nav aria-label="Pages" data-bottom-bar className="fixed inset-x-0 bottom-0 z-40 flex border-t border-dash-border bg-dash-card pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
        {pages.map(({ id, label, to }) => {
          const Sign = SIGNS[id]
          return Sign && (
            <Link key={id} to={to} aria-current={mark(id)} className={`-mt-px flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 border-t-2 text-xs/[1.1] ${mark(id) ? 'border-dash-accent font-semibold text-dash-accent' : 'border-transparent text-dash-text-secondary'}`}>
              <Sign aria-hidden="true" className="h-[18px] w-[18px]" />
              {label}
            </Link>
          )
        })}
      </nav>

      {aboutAt === location && <AboutModal onClose={() => setAboutAt(null)} totalTasks={OFFICIAL_TASK_COUNT} />}
    </div>
  )
}
