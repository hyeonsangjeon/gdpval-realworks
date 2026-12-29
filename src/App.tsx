import { Component, lazy, ReactNode, Suspense } from 'react'
import { BrowserRouter as Router, Navigate, Routes, Route, useLocation, useParams } from 'react-router-dom'
import { ThemeProvider } from './contexts/ThemeContext'
import NotFound from './components/NotFound'
import PageFrame, { ON_ITS_WAY, type TabKey } from './components/PageFrame'
import Dashboard from './pages/Dashboard'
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

class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; error: Error | null }
> {
  state = { hasError: false, error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-dash-page flex items-center justify-center" data-testid="error-boundary">
          <div className="px-5 text-center">
            <p className="mb-2 font-semibold text-dash-heading">This page could not be shown</p>
            <p className="mb-4 text-sm text-dash-text-secondary">Load it again, or go back to the results.</p>
            <p className="mb-4 max-w-[560px] break-words text-[13px] text-dash-text-muted">{this.state.error?.message}</p>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null })
                window.location.href = '/gdpval-realworks/'
              }}
              className="px-4 py-2 rounded-lg bg-dash-card border border-dash-border text-sm hover:bg-dash-card-hover"
            >
              Back to the results
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

function App() {
  return (
    <ThemeProvider>
      <Router basename="/gdpval-realworks/">
        <ErrorBoundary>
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
        </ErrorBoundary>
      </Router>
    </ThemeProvider>
  )
}

export default App
