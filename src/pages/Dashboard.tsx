import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { useNavigationType, useSearchParams } from 'react-router-dom'
import PageFrame, { TABS } from '../components/PageFrame'
import ErrorAnalysisView from '../components/dashboard/ErrorAnalysisView'
import GradingAnalysisView from '../components/dashboard/GradingAnalysisView'
import ResultsView from '../components/results/ResultsView'
import RunsView from '../components/runs/RunsView'
import { useReports } from '../hooks/useReports'
import { useRuns } from '../hooks/useRuns'
import {
  getDashboardDisplayData,
} from '../lib/officialExperimentScope.js'

// Parse "138m 37s" → seconds for sorting
const parseDuration = (d: string) => {
  const m = d.match(/(\d+)m/)
  const s = d.match(/(\d+)s/)
  return (m ? parseInt(m[1]) * 60 : 0) + (s ? parseInt(s[1]) : 0)
}

export default function Dashboard() {
  const [searchParams] = useSearchParams()
  // `?debug=1` reveals demo/smoke/subset entries hidden in the default view.
  // Display toggle only (not access control) — these reports are not sensitive.
  const debug = searchParams.get('debug') === '1'
  // The Trends tab is gone. Its charts and what only it said stand on the page of the runs, so its old address leads there.
  const asked = searchParams.get('tab') === 'trends' ? 'runs' : searchParams.get('tab')
  const tab = TABS.find(({ id }) => id === asked)?.id ?? 'results'
  // The tabs stand in a header that never scrolls away: another tab starts at its top, and only the way back keeps the place.
  const moved = useNavigationType()
  useLayoutEffect(() => { if (moved !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' }) }, [tab, moved])
  // Every tab has an address, so it has a name of its own in the history, in the bookmarks and for a screen reader.
  useEffect(() => {
    const name = 'GDPVal RealWorks Dashboard'
    if (tab !== 'results') document.title = `${TABS.find(({ id }) => id === tab)?.label} | ${name}`
    return () => { document.title = name }
  }, [tab])
  // The first screen and the list of runs have small files of their own. The other tabs load the reports once and keep them.
  const reported = tab !== 'results' && tab !== 'runs'
  const [wanted, setWanted] = useState(reported)
  if (!wanted && reported) setWanted(true)
  const { reports, experiments, generated, loading, error } = useReports(wanted)
  const { list, error: listError } = useRuns(tab === 'runs')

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

  return (
    <PageFrame tab={tab} generated={tab === 'runs' ? list?.generated : generated}>
      {tab === 'results' ? <ResultsView /> : tab === 'runs' ? <RunsView list={list} error={listError} debug={debug} /> : error ? (
        <div role="alert" className="py-20 text-center">
          <p className="font-semibold text-dash-heading">Error loading reports</p>
          <p className="mt-2 text-sm text-dash-text-secondary">{error}</p>
        </div>
      ) : loading || !generated ? (
        <div role="status" className="py-20 text-center">
          <div aria-hidden="true" className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-2 border-dash-text-faint border-t-dash-heading" />
          <p className="text-dash-text-secondary">Loading experiments...</p>
        </div>
      ) : tab === 'errors' ? <ErrorAnalysisView experiments={displayExperiments} reports={displayReports} />
        : <GradingAnalysisView debug={debug} />}
    </PageFrame>
  )
}
