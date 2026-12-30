import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import { PHONE, type Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { inWords, listed, plural } from '../results/readResults'
import { modelColour } from '../../lib/modelColour'
import { Models } from './FinishedByDate'
import { answerKeyOf } from './answerKey'
import { apart, averages, bases, sameBase, widest, withoutAnswers, type Repeat, type Run } from './readRuns'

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
  // An answer that holds content of the answer key is drawn as a cross and counts in no average here.
  const marked = useMemo(() => new Map(of.map((run) => [run.run, answerKeyOf(run).tasks])), [of])
  const fair = useMemo(() => withoutAnswers(repeat, (run, task) => marked.get(run)?.includes(task) ?? false), [repeat, marked])
  const jumpy = widest(fair)
  const average = `Average of the run (${over(bases(fair))} of ${count} tasks)`
  const rows = useMemo(() => {
    const line = (name: string, scores: readonly (number | null)[], id = '') => ({ name, id, dots: scores.flatMap((score, at) => (score === null ? [] : [{ score, run: of[at], crossed: marked.get(of[at].run)?.includes(id) ?? false }])), missing: scores.length - some(scores).length })
    const wide = new Map(fair.tasks.map(({ id, scores }) => [id, spread(some(scores))]))
    return [line(average, averages(fair)), ...[...repeat.tasks].sort((a, b) => (wide.get(b.id) ?? 0) - (wide.get(a.id) ?? 0)).map(({ id, job, scores }) => line(job, scores, id))]
  }, [repeat, fair, of, marked, average])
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
      marks: rows.flatMap(({ name, dots }, row) => dots.map(({ score, run, crossed }, index) => ({ ...lines[row].dots[index], row, same: run.run, value: `${score.toFixed(1)} points${crossed ? ', do not compare' : ''}`, name: `${name}, ${run.model}, ${run.run}${crossed ? '. The answer holds content of the answer key' : ''}` }))),
      draw: () => (
        <>
          {[0, 25, 50, 75, 100].map((tick) => (
            <g key={tick} data-tick={tick} data-at={x(tick)}>
              {rows.map(({ name }, row) => <line key={name} x1={x(tick)} x2={x(tick)} y1={lines[row].y - lines[row].reach} y2={lines[row].y + lines[row].reach} className="stroke-dash-border-subtle" />)}
              <text x={x(tick)} y={bottom + 14} textAnchor={tick === 0 ? 'start' : tick === 100 ? 'end' : 'middle'} className="fill-dash-text-muted text-[12px]">{tick}</text>
            </g>
          ))}
          {rows.map(({ name, id, dots, missing }, row) => {
            const { y, words, dots: places } = lines[row]
            return (
              <g key={name} data-same-task={id || 'average'}>
                <text x={0} y={words} className={`text-[13px] ${id ? 'fill-dash-text' : 'fill-dash-heading font-semibold'}`}>{name}</text>
                {missing > 0 && <text x={0} y={words + 16} className="fill-dash-text-muted text-[12px]">no score in {low(missing)} {missing === 1 ? 'run' : 'runs'}</text>}
                <line x1={left} x2={right} y1={y} y2={y} className="stroke-dash-border" />
                {dots.map(({ run, crossed }, index) => {
                  const { x: cx, y: cy } = places[index]
                  return crossed
                    ? <path key={run.run} data-dot="crossed" data-of={run.run} d={`M${cx - 4} ${cy - 4}l8 8m0-8l-8 8`} strokeWidth={2.2} stroke={modelColour(run.model)} />
                    : <circle key={run.run} data-dot="scored" data-of={run.run} cx={cx} cy={cy} r={R} fill={modelColour(run.model)} className="stroke-dash-card" strokeWidth={0.8} />
                })}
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
  const [all, without] = [own(averages(fair)), own(averages(fair, jumpy.id))]
  const [base, rest, given] = [bases(fair), bases(fair, jumpy.id), bases(repeat)]
  const missing = repeat.noFile ? 'a file' : 'a score'
  const row = (name: string, scores: readonly (number | null)[], id = '') => [name, ...scores.map((score, at) => (score === null ? '–' : `${score.toFixed(1)}${marked.get(of[at].run)?.includes(id) ? ', do not compare' : ''}`))]
  const crossed = rows.flatMap(({ name, dots }) => dots.flatMap((dot) => (dot.crossed ? [`${dot.run.run}'s answer for ${name} (${dot.score.toFixed(1)})`] : [])))
  // The list of runs has the published averages, which still count these answers.
  const other = of.flatMap((run, at) => { const mine = averages(fair)[at]; return mine !== null && base[at] < given[at] && run.score !== null ? [`${run.run}'s average here is ${mine.toFixed(1)} over ${plural(base[at], 'task')}, not the published ${run.score.toFixed(1)} over ${run.counted}`] : [] })
  const left = [
    ...(given.every((tasks) => tasks === count) ? [] : [given.every((tasks) => tasks === given[0]) ? `Each run left ${low(count - given[0])} ${count - given[0] === 1 ? 'task' : 'tasks'} without ${missing}` : `Some runs left tasks without ${missing}`]),
    ...(crossed.length ? [`${crossed.length === 1 ? 'the crossed answer is' : 'the crossed answers are'} not counted`] : []),
  ].join(', and ')
  return (
    <ResultCard
      title={`How far apart are ${low(of.length)} runs over the same ${low(count)} tasks?`}
      lead={`${inWords(of.length)} runs were given the same ${low(count)} tasks. ${model.runs === of.length ? `All of them were with ${model.name}, and their` : `${inWords(model.runs)} of the runs were with ${model.name}, and their`} averages go from ${range(all)}. ${left ? `${left[0].toUpperCase()}${left.slice(1)}, so an average covers ${over(base, low)} tasks${sameBase(fair) ? '' : ', and not always the same ones'}.` : 'Every average covers all of the tasks.'}`}
      note={`${spread(without) * 2 < spread(all) ? `One task makes most of the difference: it scored ${range(some(jumpy.scores))}. Without it, the averages of these ${low(model.runs)} runs lie between ${range(without, 'and')}, each over ${over(rest, low)} tasks. ` : ''}The runs also differ in their tools and settings, as the list above says, so we cannot tell how much of this is chance.${crossed.length ? ` Do not compare ${listed(crossed)}: ${crossed.length === 1 ? 'it holds' : 'they hold'} content of the answer key.${other.length ? ` Without ${crossed.length === 1 ? 'it' : 'them'} ${listed(other)}.` : ''}` : ''} One average of a small test says little about a model.`}
      table={{ head: ['Task', ...of.map((run) => run.run)], rows: [...repeat.tasks.map(({ job, id, scores }) => row(`${job} (${id})`, scores, id)), row(average, averages(fair)), row(`The same without ${jumpy.id} (${over(rest)} tasks)`, averages(fair, jumpy.id))] }}
    >
      <Models runs={of} />
      <Plot layout={layout} alt={`For each of ${repeat.tasks.length} tasks one dot for the score of each of ${of.length} runs (${listed(repeat.runs)}), and above them the averages of the runs, ${range(averages(fair).filter((score): score is number => score !== null))}.${crossed.length ? ` ${plural(crossed.length, 'answer')} ${crossed.length === 1 ? 'is a cross and is' : 'are crosses and are'} not counted.` : ''}`} keys="The scores of the runs on the same tasks. Use the arrow keys to go from dot to dot." />
    </ResultCard>
  )
}
