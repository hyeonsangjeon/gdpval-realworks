import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter as Router, Navigate, Routes, Route, useLocation, useParams } from 'react-router-dom'
import { ThemeProvider } from './contexts/ThemeContext'
import Boundary from './components/Boundary'
import NotFound from './components/NotFound'
import PageFrame, { ON_ITS_WAY, type TabKey } from './components/PageFrame'
import Dashboard from './pages/Dashboard'
import { useKeptFocus } from './hooks/useKeptFocus'
import { orReload } from './lib/reloadOnce'

const ExperimentDetail = lazy(() => orReload(import('./pages/ExperimentDetail')))
const GradeDetail = lazy(() => orReload(import('./pages/GradeDetail')))
const Journal = lazy(() => orReload(import('./pages/Journal')))
const JournalArticle = lazy(() => orReload(import('./pages/JournalArticle')))

function LegacyJournalRedirect() {
  const { slug } = useParams()
  const { search, hash } = useLocation()
  return <Navigate to={{ pathname: slug ? `/notes/${slug}` : '/notes', search, hash }} replace />
}

/** The old address of the list of runs. */
function RunsRedirect() {
  const search = new URLSearchParams(useLocation().search)
  if (!search.has('tab')) search.set('tab', 'runs')
  return <Navigate to={{ pathname: '/', search: `?${search}` }} replace />
}

/** A page below a tab, in the frame that is already there while its code is on the way. */
function Below({ tab, children }: { tab: TabKey; children: ReactNode }) {
  return <Suspense fallback={<PageFrame under={tab}>{ON_ITS_WAY}</PageFrame>}>{children}</Suspense>
}

/** The page of the bar that an address belongs to. */
const pageOf = (path: string) => (path.startsWith('/experiments') ? 'runs' : path.startsWith('/grades') ? 'grading' : path.startsWith('/notes') ? 'notes' : undefined)

function Pages() {
  const location = useLocation()
  useKeptFocus()
  return (
    <Boundary at={location} frame={(message) => <PageFrame under={pageOf(location.pathname)}>{message}</PageFrame>}>
      <Suspense fallback={
        <div className="min-h-screen bg-dash-page flex items-center justify-center" role="status">
          <div aria-hidden="true" className="inline-block w-8 h-8 border-2 border-dash-text-faint border-t-dash-heading rounded-full animate-spin" />
          <span className="sr-only">Loading page...</span>
        </div>
      }>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/experiments" element={<RunsRedirect />} />
          <Route path="/experiments/:id" element={<Below tab="runs"><ExperimentDetail /></Below>} />
          <Route path="/grades/:gradeId" element={<Below tab="grading"><GradeDetail /></Below>} />
          <Route path="/notes" element={<Journal />} />
          <Route path="/notes/:slug" element={<JournalArticle />} />
          <Route path="/journal" element={<LegacyJournalRedirect />} />
          <Route path="/journal/:slug" element={<LegacyJournalRedirect />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Boundary>
  )
}

/** The last net, for a fault in the frame itself. */
const bare = (message: ReactNode) => (
  <div className="min-h-screen bg-dash-page px-5">
    {message}
    <a href={import.meta.env.BASE_URL} className="text-dash-accent underline underline-offset-4">Back to the results</a>
  </div>
)

function App() {
  return (
    <ThemeProvider>
      <Boundary frame={bare}>
        <Router basename="/gdpval-realworks/">
          <Pages />
        </Router>
      </Boundary>
    </ThemeProvider>
  )
}

export default App
