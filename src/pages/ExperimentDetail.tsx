import { useParams } from 'react-router-dom'
import NotFound from '../components/NotFound'
import PageFrame from '../components/PageFrame'
import OnlyJudged from '../components/run/OnlyJudged'
import Run from '../components/run/Run'
import { Way } from '../components/run/RunHead'
import { useRun } from '../hooks/useRun'

/** The page of one run. Its small file says first whether there is a report to show, or only a grading, or nothing. */
export default function ExperimentDetail() {
  const { id = '' } = useParams()
  const { status, file } = useRun(id)
  if (status === 'missing') return <NotFound under="runs" what={`This site has no page for a run with the name ${id}.`} />
  if (!file) {
    return (
      <PageFrame under="runs" title={id}>
        <Way here={id} />
        {status === 'failed'
          ? <p role="alert" data-testid="run-load-error" className="mt-8 text-dash-text">This run could not be loaded. Reload the page to try again.</p>
          : <p role="status" className="mt-8 h-[80vh] text-sm text-dash-text-secondary">Loading the run</p>}
      </PageFrame>
    )
  }
  if (!file.report) return <OnlyJudged file={file} />
  return <PageFrame under="runs" title={`${file.report.meta.model}, ${id}`}><Run key={id} id={id} report={file.report} grade={file.grade} about={file.about} different={file.different} why={file.why} again={file.again ?? null} /></PageFrame>
}
