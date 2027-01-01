import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { inWords, listed, plural } from '../results/readResults'
import { modelColour } from '../../lib/modelColour'
import DateAxis from './DateAxis'
import { Models } from './FinishedByDate'
import { answerKeyOf } from './answerKey'
import { besideDots, byDate, dayNumber, days, dotDay, ends, monthEnd, monthName, panels, placeOf, sideBySide, type Run } from './readRuns'

const INSET = { left: 32, right: 6, top: 22, height: 268 }
type Judged = Run & { score: number; counted: number }
const isJudged = (run: Run): run is Judged => run.score !== null
/** The area of a dot grows with the number of tasks in its average, from a smallest size that can still be hit. */
const radius = (part: number, phone: boolean) => (3.4 + 6.6 * Math.sqrt(part)) * (phone ? 0.8 : 1)

/** Every judged run by its date and its average score. The runs over fewer than all tasks are hollow. */
export default function ScoreByDate({ runs, all }: { runs: readonly Run[]; all: number }) {
  const judged = useMemo(() => byDate(runs.filter(isJudged)), [runs])
  const full = judged.filter((run) => run.tasks === all)
  const small = judged.filter((run) => run.tasks !== all)
  const layout = useCallback((width: number): Drawing => {
    const end = monthEnd(judged[judged.length - 1].date)
    const phone = width < 420
    const axis = panels([['2026-02-01', '2026-10-31'], ['2026-11-01', end]], phone ? [0.25, 0.75] : [0.27, 0.73], INSET.left, width - INSET.right, 10, radius(1, phone) + 1)
    const floor = Math.floor((Math.min(...judged.map(({ score }) => score)) - 3) / 10) * 10
    const bottom = INSET.top + INSET.height
    const y = (value: number) => bottom - ((value - floor) / (100 - floor)) * INSET.height
    const dots = sideBySide(judged.map((run) => ({ x: placeOf(run.date, axis), y: y(run.score), r: radius(run.counted / all, phone) })), axis)
    const ticks = Array.from({ length: (100 - floor) / 10 + 1 }, (_, index) => floor + index * 10)
    const words = judged.flatMap((run, index) => {
      if (run.tasks !== all) return []
      const panel = axis.find(({ to }) => dayNumber(run.date) <= to) ?? axis[axis.length - 1]
      return [{ run, dot: dots[index], width: Math.min(56, panel.width - 2), height: 30, frame: { left: panel.x + 1, top: INSET.top, width: panel.width - 2, height: INSET.height - 2 } }]
    })
    const places = besideDots(words, dots)
    return {
      height: bottom + 24,
      marks: judged.map((run, index) => ({ ...dots[index], value: `${run.score.toFixed(1)}, average of ${plural(run.counted, 'task')}`, name: `${run.model}, ${run.run}, ${days(run)}${run.counted < run.tasks ? `. ${run.tasks - run.counted} of its ${run.tasks} tasks ${run.tasks - run.counted === 1 ? 'has' : 'have'} no score` : ''}` })),
      draw: () => (
        <>
          <DateAxis axis={axis} names={['Feb to Oct', `November to ${monthName(end)}`]} ticks={ticks} y={y} top={INSET.top} bottom={bottom} />
          {judged.map((run, index) => {
            const colour = modelColour(run.model)
            const place = { cx: dots[index].x, cy: dots[index].y, r: dots[index].r }
            return run.tasks === all
              ? <circle key={run.run} data-dot="full" data-of={run.run} {...place} fill={colour} />
              : <circle key={run.run} data-dot="small" data-of={run.run} {...place} r={place.r - 1} strokeWidth={2} stroke={colour} className="fill-dash-card" />
          })}
          {words.map(({ run, width: wide }, at) => {
            const place = places[at]
            return place && (
              <g key={run.run} data-beside={run.run} textAnchor="middle">
                <text x={place.left + wide / 2} y={place.top + 12} className="fill-dash-heading text-[13px] font-semibold">{run.score.toFixed(1)}</text>
                <text x={place.left + wide / 2} y={place.top + 27} className="fill-dash-text-muted text-[12px]">{run.counted} tasks</text>
              </g>
            )
          })}
        </>
      ),
    }
  }, [judged, all])
  const range = ends(small, (run) => run.score)?.map((run) => run.score.toFixed(1))
  const judges = [...new Set(judged.map(({ judge }) => judge))]
  const [judge] = judges
  const keys = judged.flatMap((run) => { const { tasks, link } = answerKeyOf(run); return tasks.length && link ? [{ run: run.run, link }] : [] })
  return (
    <ResultCard
      title="What did the judged runs score?"
      lead={`${judged.length} of the ${runs.length} runs were read by an AI judge. Filled: the ${inWords(full.length).toLowerCase()} over all ${all} tasks. Hollow: the ${small.length} over fewer, and the smaller the dot, the fewer tasks. Dots that would cover each other stand side by side.`}
      note={<>This is not a ranking. The averages cover different tasks, and from run to run the tools, the instructions and our grader changed too.{range && ` The averages of the smaller tests lie far apart, from ${range[0]} to ${range[1]}.`} {judges.length > 1 ? 'Not all runs had the same judge.' : `The judge is ${judge}${judged.some(({ model }) => model === judge) ? ', which judged its own runs too' : ''}.`}{keys.length > 0 && <> By our own mistake a model with the command-line tool could open the answer key (the checklists and quotes from the expert answers) until 25 December 2026. Some answers of {listed(keys.map(({ run }) => run))} hold content of it. <a className="text-dash-accent underline underline-offset-4" href={keys[0].link.href} target="_blank" rel="noopener noreferrer">{keys[0].link.label}</a></>}</>}
      table={{ head: ['Run', 'Average', 'Over tasks', 'Judge read', 'Date'], whole: true, rows: judged.map((run) => [`${run.run}, ${run.model}`, run.score.toFixed(2), `${run.counted}\u00a0of\u00a0${run.tasks}`, run.read ?? '–', dotDay(run)]) }}
    >
      <Models runs={judged} />
      <Plot layout={layout} alt={`One dot for each of ${plural(judged.length, 'judged run')} by date. ${full.map((run) => `${run.model} (${run.run}) has ${run.score.toFixed(1)} over ${run.counted} tasks`).join(', ')}.${range ? ` The ${small.length} smaller runs lie between ${range[0]} and ${range[1]}.` : ''}`} keys="The judged runs by date. Use the arrow keys to go from run to run." />
    </ResultCard>
  )
}
