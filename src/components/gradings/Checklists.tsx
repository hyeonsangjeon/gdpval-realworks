import { useMemo } from 'react'
import { written } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { plural } from '../results/readResults'
import { useIsMobile } from '../../hooks/useIsMobile'
import { WorkRows } from './DotRows'
import { ends, plain, type Judging } from './readJudging'

const TICKS = [0, 35, 70, 105, 140]

/** How many lines the checklists have, by kind of work, and what one point is worth on a short and on a long one. */
export default function Checklists({ judging: { checklists, sectors } }: { judging: Judging }) {
  // On a phone the number of tasks stands only above the dots, so that the table fits.
  const phone = useIsMobile()
  const rows = useMemo(() => sectors.map((name, sector) => {
    const some = checklists.filter((task) => task.sector === sector)
    return {
      name, count: plural(some.length, 'task'), lines: ends(some.map(({ lines }) => lines)), points: ends(some.map(({ points }) => points)), tasks: some.length,
      line: ends(some.map(({ lines }) => lines)).middle,
      dots: some.map(({ id, job, lines, points }) => ({ at: lines, value: `${plural(lines, 'line')}, ${plural(points, 'point')}`, name: `${job}, task ${id}` })),
    }
  }), [checklists, sectors])
  const all = ends(checklists.map(({ lines }) => lines))
  const worth = ends(checklists.map(({ points }) => 100 / points))
  return (
    <ResultCard
      title="How long is a checklist?"
      lead={`Each dot is one of the ${checklists.length} tasks, at the number of lines on its checklist. The upright line is the middle one of its row.`}
      note={`On a short checklist each line counts for more. One point on the checklist moves the score by ${plain(worth.middle)} in the middle task, and by ${plain(worth.least)} to ${plain(worth.most)} at the ends. The length does not say how hard a task is.`}
      table={{ head: ['Kind of work', ...(phone ? [] : ['Tasks']), 'Fewest lines', 'Middle', 'Most lines', 'Points in the middle'], rows: rows.map(({ name, tasks, lines, points }) => [name, ...(phone ? [] : [tasks]), lines.least, plain(lines.middle), written(lines.most), plain(points.middle)]) }}
    >
      <WorkRows rows={rows} ticks={TICKS} unit="lines" alt={`One dot for each of ${checklists.length} checklists, in a row for each kind of work. They have ${all.least} to ${all.most} lines, ${plain(all.middle)} in the middle.`} keys="The checklists by kind of work and length. Use the arrow keys to go from dot to dot." />
    </ResultCard>
  )
}
