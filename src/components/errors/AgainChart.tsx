import { useCallback } from 'react'
import Plot from '../charts/Plot'
import RunLinks from '../common/RunLinks'
import { softOf, type Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { listed, plural } from '../results/readResults'
import { neverTriedAgain, outcomeOf, percent, sideBySide, together, triedElsewhere, type Errors, type Outcome, type Run } from './readErrors'

const BESIDE = 400
/** One task out of 220 would be a hair. Every part is at least so wide, with the gap of 1 before it. */
const LEAST = 4
const PARTS: { id: keyof Outcome; name: string; fill: string; soft?: boolean }[] = [
  { id: 'atOnce', name: 'Finished at once', fill: 'var(--chart-success)', soft: true },
  { id: 'after', name: 'Finished after another try', fill: 'var(--chart-success)' },
  { id: 'own', name: "Finished, but failed the model's own check", fill: 'var(--chart-failed)' },
  { id: 'lost', name: 'Not finished', fill: 'var(--chart-error)' },
]

/** A part of a bar. The pale one has an outline, or nothing would show where it ends. */
const Bar = ({ x, y, w, h, fill, soft }: { x: number; y: number; w: number; h: number; fill: string; soft?: boolean }) => (soft
  ? <rect x={x + 0.5} y={y + 0.5} width={w - 1} height={h - 1} rx={1.5} fill={fill} fillOpacity={softOf('success')} stroke={fill} />
  : <rect x={x} y={y} width={w} height={h} rx={1.5} fill={fill} />)

/** What became of the tasks of each full run, and how many of those that were tried again then finished. */
export default function AgainChart({ errors, runs }: { errors: Errors; runs: readonly Run[] }) {
  const layout = useCallback((width: number): Drawing => {
    const beside = width >= BESIDE
    const [left, right] = beside ? [146, width - 66] : [0, width]
    const [step, bar] = beside ? [17, 11] : [38, 11]
    const top = 22
    const rows = runs.map((run, row) => {
      const y = top + row * step + (beside ? (step - bar) / 2 : 18)
      const counts = PARTS.map(({ id }) => outcomeOf(run)[id])
      const parts = sideBySide(counts, right - left, LEAST).flatMap(({ from, to }, index) => {
        const gap = from > 0 ? 1 : 0
        return counts[index] ? [{ ...PARTS[index], tasks: counts[index], x: left + from + gap, w: to - from - gap }] : []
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
                {parts.map((part) => <Bar key={part.id} x={part.x} y={y} w={part.w} h={bar} fill={part.fill} soft={part.soft} />)}
                <text x={width} y={line} textAnchor="end" className="fill-dash-text text-[13px]">{run.again ? <><tspan className="font-semibold">{run.again.finished}</tspan> of {run.again.tasks}</> : '–'}</text>
              </g>
            )
          })}
        </>
      ),
    }
  }, [errors, runs])

  const tries = runs.flatMap((run) => triedElsewhere(run) ?? neverTriedAgain(run) ?? [])
  // The run tried each of them again: that is what the check was for.
  const checked = runs.flatMap(({ run, own, again }) => (own > 0 && again ? [{ run, own, answers: `${again.finished + own} of the ${again.tasks}` }] : []))
  const shown = PARTS.filter(({ id }) => runs.some((run) => outcomeOf(run)[id] > 0))
  return (
    <ResultCard
      title="Did trying again help?"
      lead="What became of the tasks of each full run. The last column counts the tasks that were tried again, and how many of them finished in the end."
      note={checked.length > 0 && `In ${listed(checked.map(({ run }) => run))} a task was also tried again when its answer failed the model's own check. ${listed(checked.map(({ own }) => `${own}`))} answers still failed it at the end. This page counts them as finished, because an answer is there. Only the last column leaves them out: with them it would say ${listed(checked.map(({ answers }) => answers))}.`}
      table={{
        head: ['Run', 'At once', 'After another try', 'Failed own check', 'Not finished', 'Tried again', 'Then finished'],
        rows: runs.map((run) => { const outcome = outcomeOf(run); return [together(`${run.run}, ${run.model}`), ...PARTS.map(({ id }) => outcome[id]), run.again?.tasks ?? '–', run.again?.finished ?? '–'] }),
      }}
    >
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]/[1.3] text-dash-text">
        {shown.map(({ id, name, fill, soft }) => <li key={id} className="flex items-center gap-1.5"><svg aria-hidden="true" width="12" height="12" className="shrink-0"><Bar x={0} y={0} w={12} h={12} fill={fill} soft={soft} /></svg>{name}</li>)}
      </ul>
      <Plot
        layout={layout}
        alt={`Tasks that were tried again and then finished: ${runs.map(({ run, again }) => `${run} ${again ? `${again.finished} of ${again.tasks}` : 'not counted'}`).join(', ')}.`}
        keys="What became of the tasks of each run. Left and right go along the bars, up and down from run to run."
      />
      {tries.length > 0 && (
        <ul data-testid="errors-cross-run-retry" className="mt-3 space-y-1 text-sm text-dash-text-secondary">
          {tries.map((said) => <li key={said}><RunLinks>{said}</RunLinks></li>)}
        </ul>
      )}
    </ResultCard>
  )
}
