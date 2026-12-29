import { lazy, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import PageFrame, { TABS } from '../components/PageFrame'
import ResultsView from '../components/results/ResultsView'
import { useRuns } from '../hooks/useRuns'
import { orReload } from '../lib/reloadOnce'

const RunsView = lazy(() => orReload(import('../components/runs/RunsView')))
const ErrorsView = lazy(() => orReload(import('../components/errors/ErrorsView')))
const GradingAnalysisView = lazy(() => orReload(import('../components/dashboard/GradingAnalysisView')))

/** The first page and its tabs. Each tab reads a small file of its own. */
export default function Dashboard() {
  const [searchParams] = useSearchParams()
  // `?debug=1` reveals demo/smoke/subset entries hidden in the default view.
  // Display toggle only (not access control) — these reports are not sensitive.
  const debug = searchParams.get('debug') === '1'
  // The Trends tab is gone. Its charts and what only it said stand on the page of the runs, so its old address leads there.
  const asked = searchParams.get('tab') === 'trends' ? 'runs' : searchParams.get('tab')
  const tab = TABS.find(({ id }) => id === asked)?.id ?? 'results'
  // Every tab has an address, so it has a name of its own in the history, in the bookmarks and for a screen reader.
  useEffect(() => {
    const name = 'GDPVal RealWorks Dashboard'
    if (tab !== 'results') document.title = `${TABS.find(({ id }) => id === tab)?.label} | ${name}`
    return () => { document.title = name }
  }, [tab])
  const { list, error } = useRuns(tab === 'runs')
  return (
    <PageFrame tab={tab} generated={tab === 'runs' ? list?.generated : null}>
      {tab === 'results' ? <ResultsView />
        : tab === 'runs' ? <RunsView list={list} error={error} debug={debug} />
          : tab === 'errors' ? <ErrorsView debug={debug} />
            : <GradingAnalysisView debug={debug} />}
    </PageFrame>
  )
}
