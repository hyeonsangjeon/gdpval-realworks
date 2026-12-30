import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard, { Chip } from '../results/ResultCard'
import { inWords, listed, plural } from '../results/readResults'
import { modelColour } from '../../lib/modelColour'
import DateAxis from './DateAxis'
import { besideDots, byDate, dayOf, days, dotDay, ends, later, modelsOf, monthEnd, panels, placeOf, sideBySide, type Run } from './readRuns'

const INSET = { left: 32, right: 6, top: 22, height: 240 }
/** Nineteen of the full runs lie within the six weeks up to this day, so these weeks have a scale of their own. */
const SPRING = '2026-04-10'
/** The first run with the Codex command-line tool. Every full run since then used it, and none before. */
const TOOL = '2026-09-10'
/** Four runs that differ only in a setting that never reached the model. */
const SAME = ['exp017', 'exp018', 'exp019', 'exp020']

/** Every full run by its date and by how many of its tasks it finished. */
export default function FinishedByDate({ runs, all }: { runs: readonly Run[]; all: number }) {
  const full = useMemo(() => byDate(runs.filter((run) => run.tasks === all)), [runs, all])
  const [fewest, most] = ends(full, (run) => run.finished) as [Run, Run]
  const layout = useCallback((width: number): Drawing => {
    const early = full.filter(({ date }) => date <= SPRING)
    const late = full.filter(({ date }) => date > SPRING)
    const phone = width < 420
    const R = phone ? 4.2 : 5
    // The busy weeks end a few days after their last run, and the rest of the year starts on the day after, so every day has a place.
    const quiet = later(early.length ? early[early.length - 1].date : SPRING, 5)
    const axis = panels([['2026-02-24', later(quiet, -1)], [quiet, monthEnd(full[full.length - 1].date)]], phone ? [0.52, 0.48] : [0.46, 0.54], INSET.left, width - INSET.right, 10, R + 1)
    const floor = Math.floor((fewest.finished - 5) / 20) * 20
    const bottom = INSET.top + INSET.height
    const y = (value: number) => bottom - ((value - floor) / (all + 7 - floor)) * INSET.height
    const dots = sideBySide(full.map((run) => ({ x: placeOf(run.date, axis), y: y(run.finished), r: R })), axis)
    const ticks = Array.from({ length: (all - floor) / 20 + 1 }, (_, index) => floor + index * 20)
    const [low, high] = ends(early, (run) => run.finished) ?? []
    const words = full.flatMap((run, index) => {
      if (!late.includes(run) && run !== low && run !== high) return []
      const panel = axis[late.includes(run) ? 1 : 0]
      const text = run === fewest ? `${run.run}: ${run.finished}` : String(run.finished)
      return [{ run, text, dot: dots[index], width: text.length * 8 + 4, height: 13, above: run !== low, frame: { left: panel.x + 1, top: INSET.top, width: panel.width - 2, height: INSET.height - 2 } }]
    })
    const places = besideDots(words, dots)
    const change = placeOf(TOOL, axis)
    return {
      height: bottom + 52,
      marks: full.map((run, index) => ({ ...dots[index], value: `${run.finished} of ${run.tasks} tasks`, name: `${run.model}, ${run.run}, ${days(run)}` })),
      draw: () => (
        <>
          <DateAxis axis={axis} names={[`${early.length} runs in six weeks`, `Since ${dayOf(quiet)}`]} ticks={ticks} y={y} top={INSET.top} bottom={bottom} />
          {full.map((run, index) => <circle key={run.run} data-dot data-of={run.run} cx={dots[index].x} cy={dots[index].y} r={dots[index].r} fill={modelColour(run.model)} className="stroke-dash-card" strokeWidth={1} />)}
          {words.map(({ run, text, width: wide }, at) => {
            const place = places[at]
            return place && <text key={run.run} data-beside={run.run} x={place.left + wide / 2} y={place.top + 11} textAnchor="middle" className="fill-dash-heading text-[13px] font-semibold">{text}</text>
          })}
          <line x1={axis[0].x} x2={change - 4} y1={bottom + 30} y2={bottom + 30} strokeWidth={3} className="stroke-dash-border-active" />
          <line x1={change + 1} x2={axis[1].x + axis[1].width} y1={bottom + 30} y2={bottom + 30} strokeWidth={3} className="stroke-dash-heading" />
          <text x={axis[0].x} y={bottom + 48} className="fill-dash-text-secondary text-[13px]">Wrote programs</text>
          <text x={axis[1].x + axis[1].width} y={bottom + 48} textAnchor="end" className="fill-dash-text-secondary text-[13px]">Command-line tool</text>
        </>
      ),
    }
  }, [full, fewest, all])
  const others = ends(full.filter((run) => run !== fewest), (run) => run.finished)
  const same = full.filter(({ run }) => SAME.includes(run))
  const range = same.length > 1 ? ends(same, (run) => run.finished) : null
  return (
    <ResultCard
      title="How many tasks did each run finish?"
      lead={`One dot for each of the ${full.length} runs over all ${all} tasks, by the day it started, or for a run of several parts the day its last part started. Dots that would cover each other stand side by side. ${fewest.run} finished ${fewest.finished}${others ? `, every other run ${others[0].finished} to ${others[1].finished}` : ''}.`}
      note={`Finished means that the run left an answer, good or bad. More than the model changed over the year: until July the model wrote programs that were run for it, since September it works step by step with a command-line tool.${range ? ` ${inWords(same.length)} runs with the same set-up (${listed(same.map(({ run }) => run))}) finished ${range[0].finished} to ${range[1].finished}, so a few tasks more or less say little.` : ''}`}
      table={{ head: ['Run', 'Date', 'Finished'], whole: true, rows: full.map((run) => [`${run.run}, ${run.model}`, dotDay(run), `${run.finished}\u00a0of\u00a0${run.tasks}`]) }}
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
