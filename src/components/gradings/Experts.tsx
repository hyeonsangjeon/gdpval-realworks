import { useMemo } from 'react'
import ResultCard from '../results/ResultCard'
import { plural } from '../results/readResults'
import { useIsMobile } from '../../hooks/useIsMobile'
import { WorkRows } from './DotRows'
import { ends, mean, type Judging } from './readJudging'
import { longDay } from './words'

const TICKS = [0, 25, 50, 75, 100]

/** What the same judge gave to the answers of the experts: the one anchor for what a score means. They never stand beside the average of a model. */
export default function Experts({ judging: { checklists, sectors, experts: { day, scores }, all } }: { judging: Judging }) {
  const phone = useIsMobile()
  const rows = useMemo(() => {
    const of = new Map(checklists.map((task) => [task.id, task]))
    return sectors.map((name, sector) => {
      const some = scores.flatMap(([id, score]) => { const task = of.get(id); return task?.sector === sector ? [{ ...task, score }] : [] })
      const values = some.map(({ score }) => score)
      return {
        name, values, count: plural(some.length, 'answer'), line: ends(values).middle,
        dots: some.map(({ id, job, score }) => ({ at: score, value: score.toFixed(1), name: `${job}, task ${id}` })),
      }
    })
  }, [checklists, sectors, scores])
  const every = scores.map(([, score]) => score)
  const together = ends(every)
  // On a phone the number of answers stands only above the dots, so that the table fits.
  const row = (name: string, values: readonly number[]) => { const { least, middle, most } = ends(values); return [name, ...(phone ? [] : [values.length]), ...[least, middle, most, mean(values)].map((value) => value.toFixed(1))] }
  return (
    <ResultCard
      title="What do the answers of experts score?"
      lead={`OpenAI published the answer of an expert to ${every.length} of the ${all} tasks. On ${longDay(day)} the judge marked them against the same checklists. Each dot is one answer, and the upright line is the middle one of its row.`}
      note={`All ${every.length} together got ${mean(every).toFixed(1)} on average and ${together.middle.toFixed(1)} in the middle. ${together.least === 0 ? 'The 0 is a ZIP file that cannot be opened, not even in the copy of OpenAI. ' : ''}Our program has changed since, so do not set these scores beside those of a model: a higher average does not show better work than an expert's.`}
      table={{ head: ['Kind of work', ...(phone ? [] : ['Answers']), 'Low', 'Middle', 'High', 'Average'], rows: [...rows.map(({ name, values }) => row(name, values)), row('All', every)] }}
    >
      <WorkRows rows={rows} ticks={TICKS} alt={`One dot for the score of each of ${every.length} answers of experts, in a row for each kind of work. The middle one of all has ${together.middle.toFixed(1)}.`} keys="The scores of the experts' answers by kind of work. Use the arrow keys to go from dot to dot." />
    </ResultCard>
  )
}
