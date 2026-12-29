import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard, { Chip } from '../results/ResultCard'
import { listed, plural } from '../results/readResults'
import { modelColour } from '../../lib/modelColour'
import DateAxis from './DateAxis'
import { apart, byDate, days, ends, lastDay, modelsOf, monthEnd, monthName, panels, placeOf, type Run } from './readRuns'

const INSET = { left: 32, right: 6, top: 22, height: 240 }
const R = 5
/** Nineteen of the full runs lie within six weeks, so these weeks have a scale of their own. */
const SPRING = '2026-04-10'
/** The first run with the Codex command-line tool. Every full run since then used it, and none before. */
const TOOL = '2026-09-10'

/** Every full run by its date and by how many of its tasks it finished. */
export default function FinishedByDate({ runs, all }: { runs: readonly Run[]; all: number }) {
  const full = useMemo(() => byDate(runs.filter((run) => run.tasks === all)), [runs, all])
  const [fewest, most] = ends(full, (run) => run.finished)
  const layout = useCallback((width: number): Drawing => {
    const early = full.filter(({ date }) => date <= SPRING)
    const late = full.filter(({ date }) => date > SPRING)
    const end = monthEnd(full[full.length - 1].date)
    const axis = panels([['2026-02-24', SPRING], ['2026-05-01', end]], width < 420 ? [0.52, 0.48] : [0.46, 0.54], INSET.left, width - INSET.right, 10)
    const floor = Math.floor((fewest.finished - 5) / 20) * 20
    const bottom = INSET.top + INSET.height
    const y = (value: number) => bottom - ((value - floor) / (all + 7 - floor)) * INSET.height
    const dots = apart(full.map((run) => ({ x: placeOf(run.date, axis), y: y(run.finished), r: R })))
    const ticks = Array.from({ length: (all - floor) / 20 + 1 }, (_, index) => floor + index * 20)
    const [low, high] = ends(early, (run) => run.finished)
    const labels = full.flatMap((run, index) => {
      const below = run === low || run === late[late.length - 1]
      if (!late.includes(run) && run !== low && run !== high) return []
      const panel = axis[late.includes(run) ? 1 : 0]
      return [{ run, x: Math.max(panel.x + 15, Math.min(dots[index].x, panel.x + panel.width - 15)), y: y(run.finished) + (below ? 19 : -10), text: run === fewest ? `${run.run}: ${run.finished}` : String(run.finished) }]
    })
    const change = placeOf(TOOL, axis)
    return {
      height: bottom + 52,
      marks: full.map((run, index) => ({ ...dots[index], value: `${run.finished} of ${run.tasks} tasks`, name: `${run.model}, ${run.run}, ${days(run)}` })),
      draw: () => (
        <>
          <DateAxis axis={axis} names={[`${early.length} runs in six weeks`, `May to ${monthName(end)}`]} ticks={ticks} y={y} top={INSET.top} bottom={bottom} />
          {full.map((run, index) => <circle key={run.run} data-dot={run.run} cx={dots[index].x} cy={dots[index].y} r={R} fill={modelColour(run.model)} className="stroke-dash-card" strokeWidth={1} />)}
          {labels.map(({ run, x, y: at, text }) => <text key={run.run} x={x} y={at} textAnchor="middle" className="fill-dash-heading text-[13px] font-semibold">{text}</text>)}
          <line x1={axis[0].x} x2={change - 4} y1={bottom + 30} y2={bottom + 30} strokeWidth={3} className="stroke-dash-border-active" />
          <line x1={change + 1} x2={axis[1].x + axis[1].width} y1={bottom + 30} y2={bottom + 30} strokeWidth={3} className="stroke-dash-heading" />
          <text x={axis[0].x} y={bottom + 48} className="fill-dash-text-secondary text-[13px]">Wrote programs</text>
          <text x={axis[1].x + axis[1].width} y={bottom + 48} textAnchor="end" className="fill-dash-text-secondary text-[13px]">Command-line tool</text>
        </>
      ),
    }
  }, [full, fewest, all])
  const others = full.filter((run) => run !== fewest)
  const [low, high] = ends(others, (run) => run.finished)
  const same = full.filter(({ run }) => ['exp017', 'exp018', 'exp019', 'exp020'].includes(run))
  const [least, best] = ends(same, (run) => run.finished)
  return (
    <ResultCard
      title="How many tasks did each run finish?"
      lead={`One dot for each of the ${full.length} runs over all ${all} tasks, by its last day, side by side where they would cover each other. ${fewest.run} finished ${fewest.finished}, every other run ${low.finished} to ${high.finished}.`}
      note={`Finished means that the run left an answer, good or bad. More than the model changed over the year: until July the model wrote one program for each task, since September it works step by step with a command-line tool. And four runs with the same set-up (${same[0].run} to ${same[same.length - 1].run}) finished ${least.finished} to ${best.finished}, so a few tasks more or less say little.`}
      table={{ head: ['Run', 'Last day', 'Finished', 'Not finished'], rows: full.map((run) => [`${run.model} (${run.run})`, lastDay(run), run.finished, run.tasks - run.finished]) }}
    >
      <Models runs={full} />
      <Plot layout={layout} alt={`One dot for each of ${plural(full.length, 'full run')} from ${days(full[0])} to ${days(full[full.length - 1])}. ${most.run} finished the most, ${most.finished} of ${all}, and ${fewest.run} the fewest, ${fewest.finished}. The runs are of ${listed(modelsOf(full))}.`} keys="The full runs by date. Use the arrow keys to go from run to run." />
    </ResultCard>
  )
}

/** The key to the colours, in the order in which the models came. */
export function Models({ runs }: { runs: readonly Run[] }) {
  return (
    <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-dash-text-secondary">
      {modelsOf(runs).map((model) => <li key={model} className="flex items-center gap-1.5"><Chip colour={modelColour(model)} />{model}</li>)}
    </ul>
  )
}
