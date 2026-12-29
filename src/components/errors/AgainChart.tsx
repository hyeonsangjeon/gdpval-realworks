import { useCallback } from 'react'
import Plot from '../charts/Plot'
import { softOf, type Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { listed, plural } from '../results/readResults'
import { outcomeOf, percent, together, type Errors, type Outcome, type Run } from './readErrors'

const BESIDE = 400
const PARTS: { id: keyof Outcome; name: string; fill: string; soft?: boolean }[] = [
  { id: 'atOnce', name: 'Finished at once', fill: 'var(--chart-success)', soft: true },
  { id: 'after', name: 'Finished after another try', fill: 'var(--chart-success)' },
  { id: 'own', name: "Finished, but failed the model's own check", fill: 'var(--chart-failed)' },
  { id: 'lost', name: 'Not finished', fill: 'var(--chart-error)' },
]

/** What became of the tasks of each full run, and how many of those that were tried again then finished. */
export default function AgainChart({ errors, runs }: { errors: Errors; runs: readonly Run[] }) {
  const layout = useCallback((width: number): Drawing => {
    const beside = width >= BESIDE
    const [left, right] = beside ? [146, width - 66] : [0, width]
    const [step, bar] = beside ? [17, 11] : [38, 11]
    const x = (tasks: number) => left + (tasks / errors.full) * (right - left)
    const top = 22
    const rows = runs.map((run, row) => {
      const y = top + row * step + (beside ? (step - bar) / 2 : 18)
      let from = 0
      const parts = PARTS.flatMap((part) => {
        const tasks = outcomeOf(run)[part.id]
        if (!tasks) return []
        const place = { ...part, tasks, x: x(from) + (from ? 1 : 0), w: x(from + tasks) - x(from) - (from ? 1 : 0) }
        from += tasks
        return [place]
      })
      return { run, y, parts }
    })
    return {
      height: top + runs.length * step + 4,
      marks: rows.flatMap(({ run, y, parts }, row) => parts.map((part) => ({
        x: part.x, y, w: part.w, h: bar, row,
        value: `${plural(part.tasks, 'task')}, ${percent(part.tasks, run.tasks)}`,
        name: `${run.again || part.id === 'lost' ? part.name : 'Finished'}. ${run.run}, ${run.model}`,
      }))),
      draw: () => (
        <>
          {beside && <text x={left} y={12} className="fill-dash-text-muted text-[12px]">{errors.full} tasks</text>}
          <text x={width} y={12} textAnchor="end" className="fill-dash-text-muted text-[12px]">{beside ? 'then finished' : 'finished of those tried again'}</text>
          {rows.map(({ run, y, parts }) => {
            const line = beside ? y + bar - 1.5 : y - 6
            return (
              <g key={run.run} data-again={run.run} data-parts={parts.map(({ id, tasks }) => `${id} ${tasks}`).join(', ')}>
                <text x={0} y={line} className="fill-dash-text text-[13px]">{run.model}</text>
                <text x={92} y={line} className="fill-dash-text-secondary text-[13px]">{run.run}</text>
                {parts.map((part) => <rect key={part.id} x={part.x} y={y} width={Math.max(1, part.w)} height={bar} rx={1.5} fill={part.fill} fillOpacity={part.soft ? softOf('success') : 1} />)}
                <text x={width} y={line} textAnchor="end" className="fill-dash-text text-[13px]">{run.again ? <><tspan className="font-semibold">{run.again.finished}</tspan> of {run.again.tasks}</> : '–'}</text>
              </g>
            )
          })}
        </>
      ),
    }
  }, [errors, runs])

  const elsewhere = runs.filter(({ again }) => again?.where?.length)
  const checked = runs.filter(({ own }) => own > 0)
  const shown = PARTS.filter(({ id }) => runs.some((run) => outcomeOf(run)[id] > 0))
  return (
    <ResultCard
      title="Did trying again help?"
      lead="What became of the tasks of each full run. The last column says how many of the tasks that were tried again then finished, over all rounds."
      note={checked.length > 0 && `In ${listed(checked.map(({ run }) => run))} a task was also tried again when its answer failed the model's own check. ${listed(checked.map(({ own }) => `${own}`))} answers still failed it at the end. They count as finished here, because an answer is there.`}
      table={{
        head: ['Run', 'At once', 'After another try', 'Failed own check', 'Not finished', 'Tried again', 'Then finished'],
        rows: runs.map((run) => { const outcome = outcomeOf(run); return [together(`${run.run}, ${run.model}`), ...PARTS.map(({ id }) => outcome[id]), run.again?.tasks ?? '–', run.again?.finished ?? '–'] }),
      }}
    >
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]/[1.3] text-dash-text">
        {shown.map(({ id, name, fill, soft }) => <li key={id} className="flex items-center gap-1.5"><svg aria-hidden="true" width="12" height="12" className="shrink-0"><rect width="12" height="12" rx="1.5" fill={fill} fillOpacity={soft ? softOf('success') : 1} /></svg>{name}</li>)}
      </ul>
      <Plot
        layout={layout}
        alt={`Tasks that were tried again and then finished: ${runs.map(({ run, again }) => `${run} ${again ? `${again.finished} of ${again.tasks}` : 'not counted'}`).join(', ')}.`}
        keys="What became of the tasks of each run. Left and right go along the bars, up and down from run to run."
      />
      {elsewhere.length > 0 && (
        <ul data-testid="errors-cross-run-retry" className="mt-3 space-y-1 text-sm text-dash-text-secondary">
          {elsewhere.map(({ run, again, failed }) => again && <li key={run}>{run}: {again.finished === again.tasks ? 'all' : `${again.tasks} were tried again and`} {again.finished} finished in another run, {listed(again.where ?? [])}. Not finished: {failed.length} tasks instead of {again.before}.</li>)}
        </ul>
      )}
    </ResultCard>
  )
}
