import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { listed } from '../results/readResults'
import { Finished, Key, Square } from './Reasons'
import { month, reasonsOf, repeated, together, usesCommands, type Errors, type Run } from './readErrors'

/** A task is drawn when it ended without an answer in at least a quarter of the runs. The table has them all. */
const SHARE = 4
/** The name of a job gets what the runs leave, and stands above its squares where that is too little. */
const NAME = { least: 250, most: 480 }
/** So wide is the number of a run, with the room before the next one. */
const NUMBER = 23
const TIMES = 74
/** The numbers of the runs in one cell. A narrow column breaks after every fourth, and not after each of them. */
const inFours = (runs: readonly string[]) => runs.map((run, index) => run + (index === runs.length - 1 ? '' : index % 4 === 3 ? ', ' : ',\u00a0')).join('')
/** Cuts a name that would run into what stands beside it. The box of a square has all of it. */
const cut = (name: string, room: number) => { const letters = Math.floor(room / 6.7); return name.length <= letters ? name : `${name.slice(0, letters - 1).trimEnd()}…` }

/** The tasks that ended without an answer most often: a row for each task, a square for each full run, the oldest run first. */
export default function RepeatedTasks({ errors, runs }: { errors: Errors; runs: readonly Run[] }) {
  const inOrder = useMemo(() => [...runs].reverse(), [runs])
  const tasks = useMemo(() => repeated(inOrder), [inOrder])
  const least = Math.ceil(runs.length / SHARE)
  const shown = useMemo(() => tasks.filter(({ times }) => times >= least), [tasks, least])
  const layout = useCallback((width: number): Drawing => {
    const name = Math.min(NAME.most, width - TIMES - inOrder.length * NUMBER)
    const beside = name >= NAME.least
    const [left, right] = beside ? [name, width - TIMES] : [0, width]
    const step = (right - left) / inOrder.length
    const size = { w: step - (beside ? 3 : 2), h: beside ? 15 : 12 }
    const line = beside ? 20 : 37
    const top = beside ? 38 : 20
    const nameOf = new Map(errors.reasons.map(({ id, name }) => [id, name]))
    const yOf = (row: number) => top + row * line + (beside ? 3 : 18)
    // A month stands over its first run. On a phone there is only room for the first and the last.
    const months = inOrder.flatMap(({ date }, index) => (index && month(date) === month(inOrder[index - 1].date) ? [] : [{ name: month(date), index }]))
    return {
      height: top + shown.length * line + 2,
      marks: shown.flatMap((task, row) => task.runs.flatMap((one, index) => (one ? [{ x: left + index * step, y: yOf(row), ...size, row, value: nameOf.get(one.reason)!, name: `${task.job}, task ${task.id}. ${inOrder[index].run}, ${inOrder[index].model}: ${one.word}` }] : []))),
      draw: () => (
        <>
          {beside
            ? <>
                {months.map((one) => <text key={one.index} x={left + one.index * step + size.w / 2} y={12} textAnchor="middle" className="fill-dash-text-secondary text-[12px] font-semibold">{one.name}</text>)}
                <text x={left - 12} y={29} textAnchor="end" className="fill-dash-text-muted text-[12px]">Run (exp)</text>
                {inOrder.map(({ run }, index) => <text key={run} x={left + index * step + size.w / 2} y={29} textAnchor="middle" className="fill-dash-text-muted text-[12px]">{run.replace('exp', '')}</text>)}
              </>
            : <>
                <text x={0} y={11} className="fill-dash-text-muted text-[12px]">{inOrder[0].run}, {months[0].name}</text>
                <text x={width} y={11} textAnchor="end" className="fill-dash-text-muted text-[12px]">{inOrder[inOrder.length - 1].run}, {months[months.length - 1].name}</text>
              </>}
          {shown.map((task, row) => {
            const words = beside ? yOf(row) + 12 : yOf(row) - 6
            const job = cut(task.job, beside ? name - 88 : width - 92)
            return (
              <g key={task.id} data-repeated={task.id} data-times={task.times}>
                <text x={0} y={words} className="fill-dash-text text-[13px]">{job}{job !== task.job && <title>{task.job}</title>}</text>
                <text x={beside ? name - 12 : width - 24} y={words} textAnchor="end" className="fill-dash-text-muted font-mono text-[12px]">{task.id}</text>
                {task.runs.map((one, index) => (one
                  ? <Square key={index} x={left + index * step} y={yOf(row)} {...size} reason={one.reason} />
                  : <Finished key={index} x={left + index * step} y={yOf(row)} {...size} />))}
                <text x={width} y={words} textAnchor="end" className="fill-dash-text-secondary text-[13px]"><tspan className="fill-dash-heading font-semibold">{task.times}</tspan>{beside ? ` of ${inOrder.length}` : ''}</text>
              </g>
            )
          })}
        </>
      ),
    }
  }, [errors, inOrder, shown])
  const withCommands = inOrder.flatMap((run, index) => (usesCommands(run) ? [index] : []))
  const there = shown.reduce((sum, task) => sum + withCommands.filter((index) => task.runs[index]).length, 0)
  const once = tasks.filter(({ times }) => times === 1).length
  return (
    <ResultCard
      title="Which tasks fail again and again?"
      lead={`The ${shown.length} tasks that ended without an answer in ${least} or more of the ${runs.length} full runs, by the job they belong to. One square for each run, the oldest on the left. Hollow: the task was finished.`}
      note={`${tasks.length} of the ${errors.full} tasks ended without an answer in at least one full run, ${once} of them in only one. The table lists them all.${withCommands.length ? ` ${listed(withCommands.map((index) => inOrder[index].run))}, which worked with commands, ${withCommands.length === 1 ? 'has' : 'have'} ${there || 'none'} of the coloured squares above.` : ''}`}
      table={{ head: ['Job', 'Task', 'Kind of work', 'Runs without an answer', 'Which runs (exp), oldest first'], words: [1, 2, 4], rows: tasks.map((task) => [task.job, task.id, together(task.sector), together(`${task.times} of ${runs.length}`), inFours(task.runs.flatMap((one, index) => (one ? [inOrder[index].run.replace('exp', '')] : [])))]) }}
    >
      <Key reasons={reasonsOf(shown.flatMap((task) => task.runs.flatMap((one) => one ?? [])), errors.reasons)} />
      <Plot
        layout={layout}
        alt={`Full runs without an answer, by task: ${shown.map(({ job, id, times }) => `${job} (${id}) ${times}`).join(', ')}.`}
        keys="Runs without an answer to a task. Left and right go from run to run, up and down from task to task."
      />
    </ResultCard>
  )
}
