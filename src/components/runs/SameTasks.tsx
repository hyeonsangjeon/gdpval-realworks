import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import { PHONE, type Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { inWords, listed } from '../results/readResults'
import { modelColour } from '../../lib/modelColour'
import { Models } from './FinishedByDate'
import { apart, averages, widest, type Repeat, type Run } from './readRuns'

const R = 4.5

/** The same few tasks, done by several runs: how far each task and the average of the run move. */
export default function SameTasks({ repeat, runs }: { repeat: Repeat; runs: readonly Run[] }) {
  const of = useMemo(() => repeat.runs.map((id) => runs.find(({ run }) => run === id) as Run), [repeat, runs])
  const jumpy = widest(repeat)
  const rows = useMemo(() => {
    const line = (name: string, scores: readonly (number | null)[], strong = false) => ({ name, strong, dots: scores.flatMap((score, run) => (score === null ? [] : [{ score, run: of[run] }])), missing: scores.filter((score) => score === null).length })
    const spread = (scores: readonly (number | null)[]) => { const some = scores.filter((score): score is number => score !== null); return Math.max(...some) - Math.min(...some) }
    return [line('Average of the run', averages(repeat), true), ...[...repeat.tasks].sort((a, b) => spread(b.scores) - spread(a.scores)).map(({ job, scores }) => line(job, scores))]
  }, [repeat, of])
  const layout = useCallback((width: number): Drawing => {
    const phone = width < PHONE
    const [left, right] = [phone ? R : 290, width - R - 2]
    const x = (score: number) => left + (score / 100) * (right - left)
    // Scores that are nearly the same stand above and below each other, and such a row is as high as they need.
    let bottom = 0
    const lines = rows.map(({ dots, missing }) => {
      const flat = apart(dots.map(({ score }) => ({ x: x(score), y: 0, r: R })), true)
      const reach = Math.max(12, ...flat.map(({ y }) => Math.abs(y) + R + 3))
      const top = bottom + (phone ? (missing ? 40 : 24) : 0)
      const y = top + (phone ? reach : Math.max(reach, 18))
      bottom = y + (phone ? reach + 8 : Math.max(reach, 18) + 4)
      return { y, reach, words: phone ? top - (missing ? 24 : 8) : y + (missing ? -3 : 4), dots: flat.map((dot) => ({ ...dot, y: y + dot.y })) }
    })
    return {
      height: bottom + 20,
      marks: rows.flatMap(({ name, dots }, row) => dots.map(({ score, run }, index) => ({ ...lines[row].dots[index], row, same: run.run, value: `${score.toFixed(1)} points`, name: `${name}, ${run.model}, ${run.run}` }))),
      draw: () => (
        <>
          {[0, 25, 50, 75, 100].map((tick) => (
            <g key={tick}>
              {rows.map(({ name }, row) => <line key={name} x1={x(tick)} x2={x(tick)} y1={lines[row].y - lines[row].reach} y2={lines[row].y + lines[row].reach} className="stroke-dash-border-subtle" />)}
              <text x={x(tick)} y={bottom + 14} textAnchor={tick === 0 ? 'start' : tick === 100 ? 'end' : 'middle'} className="fill-dash-text-muted text-[12px]">{tick}</text>
            </g>
          ))}
          {rows.map(({ name, dots, missing, strong }, row) => {
            const { y, words, dots: places } = lines[row]
            return (
              <g key={name}>
                <text x={0} y={words} className={`text-[13px] ${strong ? 'fill-dash-heading font-semibold' : 'fill-dash-text'}`}>{name}</text>
                {missing > 0 && <text x={0} y={words + 16} className="fill-dash-text-muted text-[12px]">{missing === 1 ? 'one run left no file' : `${inWords(missing).toLowerCase()} runs left no file`}</text>}
                <line x1={left} x2={right} y1={y} y2={y} className="stroke-dash-border" />
                {dots.map(({ run }, index) => <circle key={run.run} data-dot cx={places[index].x} cy={places[index].y} r={R} fill={modelColour(run.model)} className="stroke-dash-card" strokeWidth={0.8} />)}
              </g>
            )
          })}
        </>
      ),
    }
  }, [rows])
  const model = [...new Set(of.map((run) => run.model))].map((name) => ({ name, runs: of.filter((run) => run.model === name).length })).sort((a, b) => b.runs - a.runs)[0]
  const own = (values: readonly (number | null)[]) => values.filter((value, index): value is number => value !== null && of[index].model === model.name)
  const range = (values: readonly number[]) => `${Math.min(...values).toFixed(1)} to ${Math.max(...values).toFixed(1)}`
  const [all, without] = [own(averages(repeat)), own(averages(repeat, jumpy.id))]
  const wide = jumpy.scores.filter((score): score is number => score !== null)
  return (
    <ResultCard
      title={`How much can a test of ${inWords(repeat.tasks.length).toLowerCase()} tasks swing?`}
      lead={`${inWords(of.length)} runs did the same ${inWords(repeat.tasks.length).toLowerCase()} tasks, ${inWords(model.runs).toLowerCase()} of them with ${model.name}. The averages of these ${inWords(model.runs).toLowerCase()} go from ${range(all)}.`}
      note={`One task makes most of the difference: it scored ${range(wide)}. Without it, the ${inWords(model.runs).toLowerCase()} averages lie between ${Math.min(...without).toFixed(1)} and ${Math.max(...without).toFixed(1)}. So one average of a small test says little about a model.`}
      table={{ head: ['Task', ...of.map((run) => run.run)], rows: [...repeat.tasks.map(({ job, id, scores }) => [`${job} (${id})`, ...scores.map((score) => score?.toFixed(1) ?? '–')]), ['Average of the run', ...averages(repeat).map((score) => score?.toFixed(1) ?? '–')], [`Average without ${jumpy.id}`, ...averages(repeat, jumpy.id).map((score) => score?.toFixed(1) ?? '–')]] }}
    >
      <Models runs={of} />
      <Plot layout={layout} alt={`For each of ${repeat.tasks.length} tasks one dot for the score of each of ${of.length} runs (${listed(repeat.runs)}), and above them the averages of the runs, ${range(averages(repeat).filter((score): score is number => score !== null))}.`} keys="The scores of the runs on the same tasks. Use the arrow keys to go from dot to dot." />
    </ResultCard>
  )
}
