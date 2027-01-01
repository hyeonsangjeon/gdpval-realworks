import { useMemo } from 'react'
import { useGenerated } from '../../hooks/useGenerated'
import AgainChart from './AgainChart'
import RepeatedTasks from './RepeatedTasks'
import RunTable from './RunTable'
import SectorBars from './SectorBars'
import WhyChart from './WhyChart'
import { lostInFullRuns, notHere, readErrors, runsOf } from './readErrors'

/** The tasks that ended without an answer: why, whether another try helped, in which work, and which of them keep failing. */
export default function ErrorsView({ debug }: { debug: boolean }) {
  const { data: errors, error } = useGenerated('errors.json', readErrors)
  const runs = useMemo(() => errors && runsOf(errors, debug), [errors, debug])
  return (
    <div className="space-y-5">
      <header className="max-w-[880px]">
        <h2 className="font-serif text-[28px]/[1.15] font-semibold tracking-[-0.3px] text-dash-heading text-balance md:text-[40px]/[1.12]">Tasks that ended without an answer</h2>
        <p className="mt-3 text-base text-dash-text-secondary">
          A full run gives one model the same 220 tasks. {runs && lostInFullRuns(runs.all.map(({ failed }) => failed.length))}"Finished" means here that the run recorded no error for the task and left an answer. It does not say that the answer is good.
        </p>
      </header>
      {error && <p role="alert" className="rounded-md border border-dash-border bg-dash-card p-5 text-dash-text">The page could not be loaded ({error}). Reload it to try again.</p>}
      {!errors && !error && <p role="status" className="h-[760px] rounded-md border border-dash-border bg-dash-card p-5 text-dash-text-secondary">Loading the runs</p>}
      {errors && runs && (
        <>
          <WhyChart errors={errors} all={runs.all} tests={runs.tests} />
          {runs.all.length > 0 && (
            <>
              <div className="grid gap-5 lg:grid-cols-2">
                <AgainChart errors={errors} runs={runs.all} />
                <SectorBars errors={errors} runs={runs.all} />
              </div>
              <RepeatedTasks errors={errors} runs={runs.all} />
            </>
          )}
          <RunTable runs={runs.seen} reasons={errors.reasons} absent={notHere(errors.withoutReport)} />
        </>
      )}
    </div>
  )
}
