import { useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { pageAddress, useDebug } from '../PageFrame'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import { APART } from './GapBars'
import { Chip, Numbers } from './ResultCard'
import { monthOf, plural, points, swarm, type Results, type Run } from './readResults'
import { modelColour } from '../../lib/modelColour'
import { answerKeyNote } from '../../lib/scoreBasis.js'

const HEIGHT = 84

/** Every judged task of every full run as one dot, with both averages and the tasks that have no judged score. */
export default function ScoreDots({ results }: { results: Results }) {
  const { runs, tasks } = results
  const judged = useMemo(() => runs.map((_, index) => tasks.flatMap(({ scores, states }) => (states[index] === 'judged' ? [scores[index] as number] : []))), [runs, tasks])
  return (
    <section aria-label="Every task of the full runs that were judged" className="rounded-md border border-dash-border bg-dash-card px-4 pb-3 pt-4 md:px-6 md:pt-5">
      <div className="hidden grid-cols-[160px_minmax(0,1fr)_104px_104px_150px] items-end gap-x-6 text-[13px]/[1.25] font-semibold text-dash-text-secondary lg:grid">
        <span className="col-start-2">One dot for each task that the judge read, 0 to 100. The line is the published average.</span>
        <span>Published average</span>
        <span>Missing scores as 0</span>
        <span>Tasks without a judged score</span>
      </div>
      <p className="text-[13px] font-semibold text-dash-text-secondary lg:hidden">One dot for each task that the judge read, 0 to 100. The line is the published average.</p>
      <ul className="divide-y divide-dash-border-subtle">
        {runs.map((run, index) => <Row key={run.run} run={run} every={judged} scores={tasks.map((task) => task.scores[index])} names={tasks} read={tasks.map((task) => task.states[index] === 'judged')} last={index === runs.length - 1} />)}
      </ul>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-[13px] text-dash-text-muted">
        <li className="flex items-center gap-1.5"><svg aria-hidden="true" width="10" height="10"><circle cx="5" cy="5" r="3" fill="currentColor" /></svg>one task that the judge read</li>
        <li className="flex items-center gap-1.5"><svg aria-hidden="true" width="10" height="10"><Lost x={0} y={0} size={10} zero /></svg>not read, counts as 0 in both averages</li>
        <li className="flex items-center gap-1.5"><svg aria-hidden="true" width="10" height="10"><Lost x={0} y={0} size={10} /></svg>no score, left out of the published average</li>
      </ul>
      <p className="mt-2 text-[13px] text-dash-text-muted">These averages do not say which model is better. How far the two newest full runs lie apart, task by task, stands in <a href={`#${APART}`} className="text-dash-accent underline underline-offset-4">the last card</a>.</p>
      {runs.map(({ run, grade }) => ({ run, note: answerKeyNote(grade.split('__')[0]) })).filter(({ note }) => note?.beside).map(({ run, note }) => <p key={run} data-testid={`beside-${run}`} className="mt-1.5 text-[13px] text-dash-text-secondary">{note?.beside} <a className="text-dash-accent underline underline-offset-4" href={note?.link.href} target="_blank" rel="noopener noreferrer">{note?.link.label}</a></p>)}
      <Numbers
        of="The full runs that were judged"
        table={{
          head: ['Figure', ...runs.map(({ model }) => model)],
          rows: [
            ['Run', ...runs.map(({ run }) => run)],
            ['Published average', ...runs.map((run) => run.average.toFixed(2))],
            ['Over tasks', ...runs.map((run) => run.counted)],
            ['Missing scores as 0', ...runs.map((run) => run.all.toFixed(2))],
            ['Read by the judge', ...runs.map((run) => run.judged)],
            ['Not read, counts as 0', ...runs.map((run) => run.zero)],
            ['No score', ...runs.map((run) => run.none)],
          ],
        }}
      />
    </section>
  )
}

function Row({ run, every, scores, names, read, last }: { run: Run; every: number[][]; scores: (number | null)[]; names: Results['tasks']; read: boolean[]; last: boolean }) {
  const debug = useDebug()
  const colour = modelColour(run.model)
  const layout = useCallback((width: number): Drawing => {
    const places = scores.flatMap((score, index) => (score !== null && read[index] ? [index] : []))
    // One dot is one task in every row, so all rows take the size of the row that needs the smallest dots.
    const smallest = Math.min(...every.map((one) => swarm(one, width, HEIGHT - 6).radius))
    const { radius, dots } = swarm(places.map((index) => scores[index] as number), width, HEIGHT - 6, smallest)
    const ticks = [0, 25, 50, 75, 100].map((tick) => ({ tick, x: radius + (tick / 100) * (width - 2 * radius) }))
    const at = radius + (run.average / 100) * (width - 2 * radius)
    return {
      height: HEIGHT + 18,
      marks: dots.map(({ index, x, y }) => {
        const task = names[places[index]]
        return { x, y: y + 3, r: radius, value: `Judged score ${(scores[places[index]] as number).toFixed(1)}`, name: `${task.job}, ${task.sector} (task ${task.id})` }
      }),
      draw: () => (
        <>
          {ticks.map(({ tick, x }) => <line key={tick} x1={x} x2={x} y1={0} y2={HEIGHT} className="stroke-dash-border-subtle" />)}
          <line x1={0} x2={width} y1={HEIGHT / 2} y2={HEIGHT / 2} className="stroke-dash-border" />
          {dots.map(({ index, x, y }) => <circle key={index} data-dot cx={x} cy={y + 3} r={radius} fill={colour} />)}
          <line x1={at} x2={at} y1={0} y2={HEIGHT} strokeWidth={2} className="stroke-dash-heading" />
          {ticks.map(({ tick, x }) => <text key={tick} x={x} y={HEIGHT + 14} textAnchor={tick === 0 ? 'start' : tick === 100 ? 'end' : 'middle'} className={`fill-dash-text-muted text-[12px]${last ? '' : ' lg:hidden'}`}>{tick}</text>)}
        </>
      ),
    }
  }, [scores, every, names, read, run.average, colour, last])
  return (
    <li data-testid="full-run" className="grid break-inside-avoid grid-cols-2 items-start gap-x-6 gap-y-1 py-3 lg:items-center lg:grid-cols-[160px_minmax(0,1fr)_104px_104px_150px] lg:py-1 lg:last:pb-6">
      <div className="col-span-2 flex gap-2.5 lg:col-span-1">
        <span className="pt-1.5"><Chip colour={colour} /></span>
        <span className="flex flex-wrap items-baseline gap-x-2 lg:block">
          <Link to={pageAddress('grades', run.grade, debug)} className="font-semibold text-dash-heading underline decoration-dash-border-active underline-offset-4 hover:decoration-dash-accent">{run.model}</Link>
          <span className="block text-[13px] text-dash-text-muted">{monthOf(run.date)}, {run.run}</span>
        </span>
      </div>
      <div className="col-span-2 min-w-0 lg:col-span-1 lg:-mb-[18px]">
        <Plot
          layout={layout}
          alt={`${run.model}: one dot for each of the ${plural(run.judged, 'task')} that the judge read, on a line from 0 to 100. The upright line is the published average, ${points(run.average)} over ${plural(run.counted, 'task')}${run.zero ? `, ${run.zero} of them unread and counted as 0` : ''}.`}
          keys={`Scores of ${run.model}. Use the arrow keys to go from task to task.`}
        />
      </div>
      <Figure value={run.average} below={`of ${plural(run.counted, 'task')}`} more={run.zero > 0 ? `${run.zero} of them as 0` : undefined} label="Published average" />
      <Figure value={run.all} below={`of all ${names.length}`} more={`${run.zero + run.none} of them as 0`} label="Missing scores as 0" />
      <div className="col-span-2 mt-1 flex items-center gap-3 lg:col-span-1 lg:mt-0 lg:block">
        <LostTasks run={run} />
        <p className="text-[13px] text-dash-text-muted lg:mt-1">{run.zero + run.none}<span className="lg:sr-only"> tasks without a judged score</span></p>
      </div>
    </li>
  )
}

function Figure({ value, below, more, label }: { value: number; below: string; more?: string; label: string }) {
  return (
    <div>
      <p className="text-[13px] text-dash-text-secondary lg:sr-only">{label}</p>
      <p className="font-serif text-[30px]/[1.1] font-semibold tabular-nums text-dash-heading">{value.toFixed(1)}</p>
      <p className="text-[13px]/[1.3] text-dash-text-muted">{below}<span className={more ? 'block' : 'hidden lg:block'}>{more ?? '\u00a0'}</span></p>
    </div>
  )
}

/** One square for a task that the judge did not score: crossed where it counts as 0, empty where it was left out. */
export function Lost({ x, y, size, zero = false }: { x: number; y: number; size: number; zero?: boolean }) {
  const box = { x: x + 0.75, y: y + 0.75, width: size - 1.5, height: size - 1.5 }
  return zero
    ? <g className="stroke-[var(--chart-error)]" fill="none" strokeWidth={1.4}><rect {...box} /><path d={`M${box.x} ${box.y + box.height}L${box.x + box.width} ${box.y}`} /></g>
    : <rect {...box} fill="none" strokeWidth={1.2} className="stroke-dash-text-muted" />
}

function LostTasks({ run }: { run: Run }) {
  const [size, step, wide] = [8, 10, 15]
  const count = run.zero + run.none
  return (
    <svg aria-hidden="true" width={Math.min(count, wide) * step} height={Math.ceil(count / wide) * step} className="shrink-0">
      {Array.from({ length: count }, (_, index) => <Lost key={index} x={(index % wide) * step} y={Math.floor(index / wide) * step} size={size} zero={index < run.zero} />)}
    </svg>
  )
}
