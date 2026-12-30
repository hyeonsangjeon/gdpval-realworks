import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import FinishedByDate from './FinishedByDate'
import RunList from './RunList'
import SameTasks from './SameTasks'
import ScoreByDate from './ScoreByDate'
import SectorsByRun from './SectorsByRun'
import { addressOf, arrange, choiceIn, modelsOf, monthName, type Choice, type RunsFile } from './readRuns'

/** The runs in one place: how they went over the year, the list to search and sort, and the same runs by kind of work. */
export default function RunsView({ list, error, debug }: { list: RunsFile | null; error: string | null; debug: boolean }) {
  return (
    <div className="space-y-5">
      <header className="max-w-[880px]">
        <h2 className="font-serif text-[28px]/[1.15] font-semibold tracking-[-0.3px] text-dash-heading text-balance md:text-[40px]/[1.12]">The runs, and what was different about each</h2>
        {list ? <Lead list={list} /> : <p className="mt-3 text-base text-dash-text-secondary">In a run, one AI model works through tasks of the GDPval benchmark.</p>}
      </header>
      {error && <p role="alert" className="rounded-md border border-dash-border bg-dash-card p-5 text-dash-text">The list of runs could not be loaded ({error}). Reload the page to try again.</p>}
      {!list && !error && <p role="status" className="h-[460px] rounded-md border border-dash-border bg-dash-card p-5 text-dash-text-secondary">Loading the runs</p>}
      {list && <Loaded list={list} debug={debug} />}
    </div>
  )
}

function Lead({ list: { runs, all } }: { list: RunsFile }) {
  const open = runs.filter(({ hidden }) => !hidden)
  const full = open.filter(({ tasks }) => tasks === all)
  const first = open.reduce((one, run) => (run.from < one ? run.from : one), open[0].from)
  return (
    <p className="mt-3 text-base text-dash-text-secondary">
      In a run, one AI model works through tasks from real office jobs and hands in files. This page has {open.length} runs of {modelsOf(open).length} models since {monthName(first)} {first.slice(0, 4)}: {full.length} over all {all} tasks of the GDPval benchmark, and {open.length - full.length} over fewer, most of them to try something out.
    </p>
  )
}

function Loaded({ list: { runs: every, all, sectors, repeat }, debug }: { list: RunsFile; debug: boolean }) {
  const [search, setSearch] = useSearchParams()
  const choice = useMemo(() => choiceIn(search), [search])
  const open = useMemo(() => every.filter(({ hidden }) => !hidden), [every])
  const runs = debug ? every : open
  const shown = useMemo(() => arrange(runs, choice, all), [runs, choice, all])
  // The list stands in the middle of the page: a click in it must neither scroll nor fill the way back.
  const set = (change: Partial<Choice>) => setSearch((now) => addressOf(now, { ...choiceIn(now), ...change }), { replace: true, preventScrollReset: true })
  return (
    <>
      <div className="grid gap-5 lg:grid-cols-2">
        <FinishedByDate runs={open} all={all} />
        <ScoreByDate runs={open} all={all} />
      </div>
      <RunList runs={runs} shown={shown} trials={every.filter((run) => run.page && !runs.includes(run))} all={all} choice={choice} set={set} />
      {shown.length > 0 && <SectorsByRun runs={shown} sectors={sectors} all={all} />}
      {repeat && <SameTasks repeat={repeat} runs={open} />}
    </>
  )
}
