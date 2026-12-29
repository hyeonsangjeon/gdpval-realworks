import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import PageFrame, { TABS } from '../components/PageFrame'
import LeaderboardView from '../components/dashboard/LeaderboardView'
import RunNumbers from '../components/dashboard/RunNumbers'
import TrendView from '../components/dashboard/TrendView'
import ErrorAnalysisView from '../components/dashboard/ErrorAnalysisView'
import GradingAnalysisView from '../components/dashboard/GradingAnalysisView'
import ResultsView from '../components/results/ResultsView'
import { useReports } from '../hooks/useReports'
import { OFFICIAL_TASK_COUNT } from '../lib/officialFilter'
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
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  // `?debug=1` reveals demo/smoke/subset entries hidden in the default view.
  // Display toggle only (not access control) — these reports are not sensitive.
  const debug = searchParams.get('debug') === '1'
  const tab = TABS.find(({ id }) => id === searchParams.get('tab'))?.id ?? 'results'
  const { reports, experiments, sectorMatrix, generated, loading, error } = useReports()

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

  return (
    <PageFrame tab={tab} generated={generated}>
      {tab === 'results' ? <ResultsView /> : error ? (
        <div role="alert" className="py-20 text-center">
          <p className="font-semibold text-dash-heading">Error loading reports</p>
          <p className="mt-2 text-sm text-dash-text-secondary">{error}</p>
        </div>
      ) : loading ? (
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
    </PageFrame>
  )
}
