import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import { PHONE, type Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { inWords, listed } from '../results/readResults'
import { modelColour } from '../../lib/modelColour'
import { answerKeyNote } from '../../lib/scoreBasis.js'
import { Models } from './FinishedByDate'
import { apart, averages, bases, sameBase, widest, type Repeat, type Run } from './readRuns'

const R = 4.5

const low = (count: number) => inWords(count).toLowerCase()
const some = (scores: readonly (number | null)[]) => scores.filter((score): score is number => score !== null)
const spread = (scores: readonly number[]) => (scores.length ? Math.max(...scores) - Math.min(...scores) : 0)
/** `4`, or `3 or 4`, or `2 to 4`. */
const over = (counts: readonly number[], say: (count: number) => string = String) => { const [least, most] = [Math.min(...counts), Math.max(...counts)]; return least === most ? say(least) : `${say(least)} ${most - least === 1 ? 'or' : 'to'} ${say(most)}` }

/** The same few tasks, done by several runs: how far each task and the average of the run move. */
export default function SameTasks({ repeat, runs }: { repeat: Repeat; runs: readonly Run[] }) {
  const of = useMemo(() => repeat.runs.map((id) => runs.find(({ run }) => run === id) as Run), [repeat, runs])
  const count = repeat.tasks.length
  const jumpy = widest(repeat)
  const average = `Average of the run (${over(bases(repeat))} of ${count} tasks)`
  const rows = useMemo(() => {
    const line = (name: string, scores: readonly (number | null)[], strong = false) => ({ name, strong, dots: scores.flatMap((score, run) => (score === null ? [] : [{ score, run: of[run] }])), missing: scores.length - some(scores).length })
    return [line(average, averages(repeat), true), ...[...repeat.tasks].sort((a, b) => spread(some(b.scores)) - spread(some(a.scores))).map(({ job, scores }) => line(job, scores))]
  }, [repeat, of, average])
  const layout = useCallback((width: number): Drawing => {
    const phone = width < PHONE
    const [left, right] = [phone ? R : 290, width - R - 2]
    const x = (score: number) => left + (score / 100) * (right - left)
    // Scores that are nearly the same stand above and below each other, and such a row is as high as they need.
    let bottom = 0
    const lines = rows.map(({ dots, missing }) => {
      const flat = apart(dots.map(({ score }) => ({ x: x(score), y: 0, r: R })))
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
                {missing > 0 && <text x={0} y={words + 16} className="fill-dash-text-muted text-[12px]">no score in {low(missing)} {missing === 1 ? 'run' : 'runs'}</text>}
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
  const range = (values: readonly number[], and = 'to') => `${Math.min(...values).toFixed(1)} ${and} ${Math.max(...values).toFixed(1)}`
  const [all, without] = [own(averages(repeat)), own(averages(repeat, jumpy.id))]
  const [base, rest] = [bases(repeat), bases(repeat, jumpy.id)]
  const missing = repeat.noFile ? 'a file' : 'a score'
  const row = (name: string, scores: readonly (number | null)[]) => [name, ...scores.map((score) => score?.toFixed(1) ?? '–')]
  const keys = repeat.tasks.flatMap(({ id, job, scores }) => scores.flatMap((score, at) => (score !== null && answerKeyNote(of[at].grade?.split('__')[0])?.tasks.includes(id) ? [`${of[at].run}'s answer for ${job} (${score.toFixed(1)})`] : [])))
  return (
    <ResultCard
      title={`How far apart are ${low(of.length)} runs over the same ${low(count)} tasks?`}
      lead={`${inWords(of.length)} runs were given the same ${low(count)} tasks. ${model.runs === of.length ? `All of them were with ${model.name}, and their` : `${inWords(model.runs)} of the runs were with ${model.name}, and their`} averages go from ${range(all)}. ${base.every((tasks) => tasks === count) ? 'Every average covers all of the tasks.' : `${base.every((tasks) => tasks === base[0]) ? `Each run left ${low(count - base[0])} ${count - base[0] === 1 ? 'task' : 'tasks'} without ${missing}` : `Some runs left tasks without ${missing}`}, so an average covers ${over(base, low)} tasks${sameBase(repeat) ? '' : ', and not always the same ones'}.`}`}
      note={`${spread(without) * 2 < spread(all) ? `One task makes most of the difference: it scored ${range(some(jumpy.scores))}. Without it, the averages of these ${low(model.runs)} runs lie between ${range(without, 'and')}, each over ${over(rest, low)} tasks. ` : ''}The runs also differ in their tools and settings, as the list above says, so we cannot tell how much of this is chance.${keys.length ? ` Do not compare ${listed(keys)}: ${keys.length === 1 ? 'it holds' : 'they hold'} content of the answer key.` : ''} One average of a small test says little about a model.`}
      table={{ head: ['Task', ...of.map((run) => run.run)], rows: [...repeat.tasks.map(({ job, id, scores }) => row(`${job} (${id})`, scores)), row(average, averages(repeat)), row(`The same without ${jumpy.id} (${over(rest)} tasks)`, averages(repeat, jumpy.id))] }}
    >
      <Models runs={of} />
      <Plot layout={layout} alt={`For each of ${repeat.tasks.length} tasks one dot for the score of each of ${of.length} runs (${listed(repeat.runs)}), and above them the averages of the runs, ${range(averages(repeat).filter((score): score is number => score !== null))}.`} keys="The scores of the runs on the same tasks. Use the arrow keys to go from dot to dot." />
    </ResultCard>
  )
}
