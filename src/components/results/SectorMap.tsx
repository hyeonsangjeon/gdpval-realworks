import { useMemo } from 'react'
import { chanceGaps } from '../grade/readGrade'
import ResultCard, { Chip } from './ResultCard'
import { inWords, shade, way, type Results } from './readResults'
import { modelColour } from '../../lib/modelColour'

/** `about 8 to 15`, or `about 8` where both ends are the same. */
const about = (ends: readonly number[]) => `about ${[...new Set(ends.map((end) => end.toFixed(0)))].join(' to ')}`

/** The average of every model in every kind of work, only over the tasks that the judge read for all of them. */
export default function SectorMap({ results: { runs, sectors, shared, pair, tasks } }: { results: Results }) {
  const head = ['Kind of work (tasks)', ...runs.map(({ model }) => model)]
  const counts = shared.sectors.map((row) => row.tasks)
  const all = `all ${inWords(runs.length).toLowerCase()}`
  // The two newest runs can change places here, because the tasks that every model got through are not the rest.
  const [one, other] = pair.runs
  const here = shared.averages[other] - shared.averages[one]
  const turns = here * pair.without.mean < 0
  const chance = useMemo(() => chanceGaps(tasks, runs.length), [tasks, runs])
  return (
    <ResultCard
      title="The average in each kind of work"
      lead={`Average score on the ${shared.tasks} tasks that the judge read for ${all}. The more a cell stands out, the higher its score.`}
      note={`Only ${Math.min(...counts)} to ${Math.max(...counts)} tasks in each.${chance ? ` By chance alone two kinds of work of one model can lie ${about(chance.sectors)} points apart, and two models in one kind of work ${about(chance.models)}.` : ''}${turns ? ` Over these ${shared.tasks} tasks ${runs[other].model} is ${way(here)} than ${runs[one].model}. Over the ${pair.without.tasks} tasks on which only these two are compared it is ${way(pair.without.mean)}.` : ''}`}
      table={{ head, rows: [...shared.sectors.map((row) => [`${sectors[row.sector]} (${row.tasks})`, ...row.averages.map((average) => average?.toFixed(2) ?? '–')]), [`All nine (${shared.tasks})`, ...shared.averages.map((average) => average.toFixed(2))]] }}
    >
      <table className="w-full table-fixed border-separate border-spacing-[2px] text-sm">
        <colgroup><col className="w-[34%] md:w-[38%]" />{runs.map(({ run }) => <col key={run} />)}</colgroup>
        <thead>
          <tr>
            <th scope="col" className="pb-1.5 pr-2 text-left align-bottom text-[13px] font-semibold text-dash-text-secondary">Kind of work <span className="font-normal text-dash-text-muted">(tasks)</span></th>
            {runs.map(({ run, model }) => <th key={run} scope="col" className="pb-1.5 align-bottom text-[13px]/[1.2] font-semibold text-dash-text-secondary"><span className="flex flex-col items-center gap-1"><Chip colour={modelColour(model)} />{model.replace('gpt-', '')}</span></th>)}
          </tr>
        </thead>
        <tbody>
          {shared.sectors.map((row) => (
            <tr key={row.sector}>
              <th scope="row" className="pr-2 text-left font-normal text-dash-text">{sectors[row.sector]} <span className="text-[13px] text-dash-text-muted">{row.tasks}</span></th>
              {row.averages.map((average, index) => (average === null
                ? <td key={index} className="text-center text-dash-text-muted">–</td>
                : <td key={index} data-shade={shade(average)} className="h-[34px] rounded-[2px] lg:h-[40px] text-center tabular-nums" style={{ backgroundColor: `var(--score-${shade(average)})`, color: `var(--on-score-${shade(average)})` }}>{average.toFixed(0)}</td>))}
            </tr>
          ))}
          <tr>
            <th scope="row" className="pr-2 pt-1 text-left font-semibold text-dash-heading">All <span className="text-[13px] font-normal text-dash-text-muted">{shared.tasks}</span></th>
            {shared.averages.map((average, index) => <td key={index} className="pt-1 text-center font-semibold tabular-nums text-dash-heading">{average.toFixed(1)}</td>)}
          </tr>
        </tbody>
      </table>
    </ResultCard>
  )
}
