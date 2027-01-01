import { useCallback } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard, { Chip } from './ResultCard'
import { Lost } from './ScoreDots'
import { inWords, plural, type Results, type Run } from './readResults'
import { modelColour } from '../../lib/modelColour'

/** All 220 tasks of every full run: a row for each kind of work, the best scores first. */
export default function TaskSquares({ results }: { results: Results }) {
  const { runs, sectors, tasks } = results
  const over = (index: number, from: number, to: number) => tasks.filter(({ scores, states }) => { const score = scores[index]; return states[index] === 'judged' && score !== null && score >= from && score < to }).length
  return (
    <ResultCard
      title={`All ${tasks.length} tasks, one square each`}
      lead={`The ${inWords(sectors.length).toLowerCase()} rows are the kinds of work, in the order of the table above, each with its best scores first. The fuller the colour, the higher the score. Hollow squares have no judged score. Those with a stroke count as 0 in both averages.`}
      table={{ head: ['Judged score', ...runs.map(({ model }) => model)], rows: [['90 to 100', 90, 101], ['80 to 90', 80, 90], ['70 to 80', 70, 80], ['50 to 70', 50, 70], ['below 50', 0, 50]].map(([name, from, to]) => [name, ...runs.map((_, index) => over(index, Number(from), Number(to)))]).concat([['No judged score', ...runs.map((run) => run.zero + run.none)]]) }}
    >
      <div className={`grid gap-y-6 sm:grid-cols-2 ${runs.length === 5 ? 'gap-x-5 lg:grid-cols-3 xl:grid-cols-5' : 'gap-x-7 xl:grid-cols-4'}`}>
        {runs.map((run, index) => <Grid key={run.run} run={run} index={index} sectors={sectors} tasks={tasks} />)}
      </div>
    </ResultCard>
  )
}

function Grid({ run, index, sectors, tasks }: { run: Run; index: number; sectors: string[]; tasks: Results['tasks'] }) {
  const layout = useCallback((width: number): Drawing => {
    const rows = sectors.map((sector) => tasks.filter((task) => task.sector === sector).sort((a, b) => rank(b, index) - rank(a, index)))
    const step = width / Math.max(...rows.map((row) => row.length))
    const size = step - Math.max(1.2, step * 0.14)
    const marks = rows.flatMap((row, line) => row.map((task, at) => {
      const [score, state] = [task.scores[index], task.states[index]]
      return {
        x: at * step, y: line * step, w: size, h: size, row: line, state, score,
        value: state === 'judged' ? `Judged score ${(score as number).toFixed(1)}` : state === 'zero' ? 'Not read, counts as 0' : 'No score',
        name: `${task.job}, ${task.sector} (task ${task.id})`, id: task.id,
      }
    }))
    return {
      height: rows.length * step,
      marks,
      draw: () => marks.map(({ id, x, y, state, score }) => (state === 'judged'
        ? <rect key={id} data-square="judged" x={x} y={y} width={size} height={size} rx={1} fill={modelColour(run.model)} fillOpacity={0.14 + 0.86 * ((score as number) / 100) ** 2.2} />
        : <g key={id} data-square={state}><Lost x={x} y={y} size={size} zero={state === 'zero'} /></g>)),
    }
  }, [run.model, index, sectors, tasks])
  return (
    <div className="min-w-0">
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-dash-heading"><Chip colour={modelColour(run.model)} />{run.model}</p>
      <Plot layout={layout} alt={`${run.model}: ${plural(run.judged, 'task')} with a judged score and ${run.zero + run.none} without, in ${sectors.length} kinds of work.`} keys={`The tasks of ${run.model}. Left and right go from task to task, up and down from one kind of work to the next.`} />
    </div>
  )
}

/** Judged tasks by score, then those that count as 0, then those without any score. */
const rank = (task: Results['tasks'][number], index: number) => (task.states[index] === 'judged' ? 2 + (task.scores[index] as number) : task.states[index] === 'zero' ? 1 : 0)
