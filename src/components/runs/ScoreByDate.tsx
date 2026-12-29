import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { inWords, plural } from '../results/readResults'
import { modelColour } from '../../lib/modelColour'
import DateAxis from './DateAxis'
import { Models } from './FinishedByDate'
import { apart, besideDot, byDate, dayNumber, days, ends, lastDay, monthEnd, monthName, panels, placeOf, type Box, type Run } from './readRuns'

const INSET = { left: 32, right: 6, top: 22, height: 268 }
type Judged = Run & { score: number; counted: number }
const isJudged = (run: Run): run is Judged => run.score !== null
/** The area of a dot stands for the number of tasks in its average, with a smallest size that can still be hit. */
const radius = (counted: number, all: number) => 3.4 + 6.6 * Math.sqrt(counted / all)

/** Every judged run by its date and its average score. The runs over fewer than all tasks are hollow. */
export default function ScoreByDate({ runs, all }: { runs: readonly Run[]; all: number }) {
  const judged = useMemo(() => byDate(runs.filter(isJudged)), [runs])
  const full = judged.filter((run) => run.tasks === all)
  const small = judged.filter((run) => run.tasks !== all)
  const layout = useCallback((width: number): Drawing => {
    const end = monthEnd(judged[judged.length - 1].date)
    const axis = panels([['2026-02-01', '2026-10-31'], ['2026-11-01', end]], width < 420 ? [0.3, 0.7] : [0.27, 0.73], INSET.left, width - INSET.right, 10)
    const floor = Math.floor((Math.min(...judged.map(({ score }) => score)) - 3) / 10) * 10
    const bottom = INSET.top + INSET.height
    const y = (value: number) => bottom - ((value - floor) / (100 - floor)) * INSET.height
    const dots = apart(judged.map((run) => ({ x: placeOf(run.date, axis), y: y(run.score), r: radius(run.counted, all) })))
    const ticks = Array.from({ length: (100 - floor) / 10 + 1 }, (_, index) => floor + index * 10)
    const words: (Box & { run: Judged })[] = []
    judged.forEach((run, index) => {
      if (run.tasks !== all) return
      const panel = axis.find(({ to }) => dayNumber(run.date) <= to) ?? axis[axis.length - 1]
      const frame = { left: panel.x + 1, top: INSET.top, width: panel.width - 2, height: INSET.height - 2 }
      words.push({ run, ...besideDot(dots[index], { width: 56, height: 30 }, dots, words, frame) })
    })
    return {
      height: bottom + 24,
      marks: judged.map((run, index) => ({ ...dots[index], value: `${run.score.toFixed(1)}, average of ${plural(run.counted, 'task')}`, name: `${run.model}, ${run.run}, ${days(run)}${run.counted < run.tasks ? `. ${run.tasks - run.counted} of its ${run.tasks} tasks have no score` : ''}` })),
      draw: () => (
        <>
          <DateAxis axis={axis} names={['Feb to Oct', `November to ${monthName(end)}`]} ticks={ticks} y={y} top={INSET.top} bottom={bottom} />
          {judged.map((run, index) => {
            const colour = modelColour(run.model)
            const place = { cx: dots[index].x, cy: dots[index].y, r: dots[index].r }
            return run.tasks === all
              ? <circle key={run.run} data-dot="full" {...place} fill={colour} />
              : <circle key={run.run} data-dot="small" {...place} r={place.r - 1} strokeWidth={2} stroke={colour} className="fill-dash-card" />
          })}
          {words.map(({ run, left, top, width: wide }) => (
            <g key={run.run} textAnchor="middle">
              <text x={left + wide / 2} y={top + 12} className="fill-dash-heading text-[13px] font-semibold">{run.score.toFixed(1)}</text>
              <text x={left + wide / 2} y={top + 27} className="fill-dash-text-muted text-[12px]">{run.counted} tasks</text>
            </g>
          ))}
        </>
      ),
    }
  }, [judged, all])
  const [low, high] = ends(small, (run) => run.score as number)
  const judges = [...new Set(judged.map(({ judge }) => judge))]
  return (
    <ResultCard
      title="What did the judged runs score?"
      lead={`${judged.length} of the ${runs.length} runs were read by an AI judge. Filled: the ${inWords(full.length).toLowerCase()} over all ${all} tasks. Hollow: the ${small.length} over fewer, and the smaller the dot, the fewer tasks.`}
      note={`This is not a ranking. The averages cover different tasks, and from run to run the tools, the instructions and our grader changed too. Small tests jump: theirs go from ${(low.score as number).toFixed(1)} to ${(high.score as number).toFixed(1)}. ${judges.length === 1 ? `The judge is ${judges[0]}, which judged its own runs too.` : ''}`}
      table={{ head: ['Run', 'Last day', 'Average', 'Over tasks', 'Read by the judge'], rows: judged.map((run) => [`${run.model} (${run.run})`, lastDay(run), run.score.toFixed(2), `${run.counted}\u00a0of\u00a0${run.tasks}`, run.read ?? '–']) }}
    >
      <Models runs={judged} />
      <Plot layout={layout} alt={`One dot for each of ${plural(judged.length, 'judged run')} by date. ${full.map((run) => `${run.model} (${run.run}) has ${run.score.toFixed(1)} over ${run.counted} tasks`).join(', ')}. The ${small.length} smaller runs lie between ${(low.score as number).toFixed(1)} and ${(high.score as number).toFixed(1)}.`} keys="The judged runs by date. Use the arrow keys to go from run to run." />
    </ResultCard>
  )
}
