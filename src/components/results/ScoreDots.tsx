import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import { Chip, Numbers } from './ResultCard'
import { monthOf, plural, points, swarm, type Results, type Run } from './readResults'
import { modelColour } from '../../lib/modelColour'

const HEIGHT = 84

/** Every judged task of every full run as one dot, with both averages and the tasks that have no judged score. */
export default function ScoreDots({ results }: { results: Results }) {
  const { runs, tasks } = results
  return (
    <section aria-label="Every task of every full run" className="rounded-md border border-dash-border bg-dash-card px-4 pb-3 pt-4 md:px-6 md:pt-5">
      <div className="hidden grid-cols-[160px_minmax(0,1fr)_104px_104px_150px] items-end gap-x-6 text-[13px]/[1.25] font-semibold text-dash-text-secondary lg:grid">
        <span className="col-start-2">Score of each task, 0 to 100. The line is the average.</span>
        <span>Published average</span>
        <span>No score counts as 0</span>
        <span>Tasks without a judged score</span>
      </div>
      <p className="text-[13px] font-semibold text-dash-text-secondary lg:hidden">Score of each task, 0 to 100. The line is the average.</p>
      <ul className="divide-y divide-dash-border-subtle">
        {runs.map((run, index) => <Row key={run.run} run={run} scores={tasks.map((task) => task.scores[index])} names={tasks} read={tasks.map((task) => task.states[index] === 'judged')} last={index === runs.length - 1} />)}
      </ul>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-[13px] text-dash-text-muted">
        <li className="flex items-center gap-1.5"><svg aria-hidden="true" width="10" height="10"><circle cx="5" cy="5" r="3" fill="currentColor" /></svg>one task that the judge read</li>
        <li className="flex items-center gap-1.5"><svg aria-hidden="true" width="10" height="10"><Lost x={0} y={0} size={10} zero /></svg>not read, counts as 0 in both averages</li>
        <li className="flex items-center gap-1.5"><svg aria-hidden="true" width="10" height="10"><Lost x={0} y={0} size={10} /></svg>no score, left out of the published average</li>
      </ul>
      <Numbers
        of="Every full run"
        table={{
          head: ['Model', 'Published average', 'Over tasks', 'No score counts as 0', 'Read by the judge', '0 without the judge', 'No score'],
          rows: runs.map((run) => [`${run.model} (${run.run})`, run.average.toFixed(2), run.counted, run.all.toFixed(2), run.judged, run.zero, run.none]),
        }}
      />
    </section>
  )
}

function Row({ run, scores, names, read, last }: { run: Run; scores: (number | null)[]; names: Results['tasks']; read: boolean[]; last: boolean }) {
  const colour = modelColour(run.model)
  const layout = useCallback((width: number): Drawing => {
    const places = scores.flatMap((score, index) => (score !== null && read[index] ? [index] : []))
    const { radius, dots } = swarm(places.map((index) => scores[index] as number), width, HEIGHT - 6)
    const at = radius + (run.average / 100) * (width - 2 * radius)
    return {
      height: HEIGHT + (last ? 18 : 0),
      marks: dots.map(({ index, x, y }) => {
        const task = names[places[index]]
        return { x, y: y + 3, r: radius, value: (scores[places[index]] as number).toFixed(1), name: `${task.job}, ${task.sector} (${task.id})` }
      }),
      draw: () => (
        <>
          <line x1={0} x2={width} y1={HEIGHT / 2} y2={HEIGHT / 2} className="stroke-dash-border" />
          {dots.map(({ index, x, y }) => <circle key={index} data-dot cx={x} cy={y + 3} r={radius} fill={colour} />)}
          <line x1={at} x2={at} y1={0} y2={HEIGHT} strokeWidth={2} className="stroke-dash-heading" />
          {last && [0, 25, 50, 75, 100].map((tick) => <text key={tick} x={radius + (tick / 100) * (width - 2 * radius)} y={HEIGHT + 14} textAnchor={tick === 0 ? 'start' : tick === 100 ? 'end' : 'middle'} className="fill-dash-text-muted text-[12px]">{tick}</text>)}
        </>
      ),
    }
  }, [scores, names, read, run.average, colour, last])
  return (
    <li data-testid="full-run" className="grid grid-cols-2 items-start gap-x-6 gap-y-1 py-3 lg:items-center lg:grid-cols-[160px_minmax(0,1fr)_104px_104px_150px] lg:py-1">
      <div className="col-span-2 flex gap-2.5 lg:col-span-1">
        <span className="pt-1.5"><Chip colour={colour} /></span>
        <span className="flex flex-wrap items-baseline gap-x-2 lg:block">
          <Link to={`/grades/${encodeURIComponent(run.grade)}`} className="font-semibold text-dash-heading underline decoration-dash-border-active underline-offset-4 hover:decoration-dash-accent">{run.model}</Link>
          <span className="block text-[13px] text-dash-text-muted">{monthOf(run.date)}, {run.run}</span>
        </span>
      </div>
      <div className="col-span-2 min-w-0 lg:col-span-1">
        <Plot
          layout={layout}
          alt={`${run.model}: the scores of ${plural(run.judged, 'task')} on a line from 0 to 100. Their average is ${points(run.average)}.`}
          keys={`Scores of ${run.model}. Use the arrow keys to go from task to task.`}
        />
      </div>
      <Figure value={run.average} below={`of ${plural(run.counted, 'task')}`} more={run.zero > 1 ? `${run.zero} unread as 0` : undefined} label="Published average" />
      <Figure value={run.all} below={`of all ${names.length}`} label="No score counts as 0" />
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
      <p className="text-[13px]/[1.3] text-dash-text-muted">{below}{more && <><span className="lg:hidden">, </span><span className="lg:block">{more}</span></>}</p>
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
