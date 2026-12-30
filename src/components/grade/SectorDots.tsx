import { useCallback, useMemo } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { plural } from '../results/readResults'
import { chanceGap, sectorsOf, type Row } from './readGrade'

/** The first row stands below the head of the last column. */
const [HEAD, ROW] = [24, 27]

/** The average of the run in each kind of work, with the other run on the same tasks beside it. */
export default function SectorDots({ rows, model, colour, beside }: { rows: readonly Row[]; model: string; colour: string; beside: { model: string; colour: string } | null }) {
  const sectors = useMemo(() => sectorsOf(rows, beside !== null), [rows, beside])
  const layout = useCallback((width: number): Drawing => {
    const names = width < 420 ? 118 : 148
    const [left, right] = [names + 6, width - 74]
    const from = Math.min(60, Math.floor((Math.min(...sectors.flatMap(({ own, other }) => [own, other ?? 100])) - 2) / 10) * 10)
    const x = (value: number) => left + ((value - from) / (100 - from)) * (right - left)
    const y = (index: number) => HEAD + index * ROW + ROW / 2
    const floor = HEAD + sectors.length * ROW
    return {
      height: floor + 22,
      marks: sectors.flatMap(({ name, own, other, tasks }, row) => [
        { x: x(own), y: y(row), r: 6, row, value: own.toFixed(1), name: `${model}, ${name}, ${plural(tasks, 'task')}` },
        ...(other === null || !beside ? [] : [{ x: x(other), y: y(row), r: 6, row, value: other.toFixed(1), name: `${beside.model}, ${name}, the same ${plural(tasks, 'task')}` }]),
      ]),
      draw: () => (
        <>
          <text x={width - 4} y={14} textAnchor="end" className="fill-dash-text-muted text-[12px]">tasks</text>
          {Array.from({ length: (100 - from) / 10 + 1 }, (_, index) => from + index * 10).map((tick) => (
            <g key={tick}>
              <line x1={x(tick)} x2={x(tick)} y1={HEAD - 4} y2={floor} className="stroke-dash-border-subtle" />
              {(right - left > 230 || (tick - from) % 20 === 0) && <text x={x(tick)} y={floor + 16} textAnchor="middle" className="fill-dash-text-muted text-[12px]">{tick}</text>}
            </g>
          ))}
          {sectors.map(({ name, own, other, tasks }, row) => (
            <g key={name} data-sector={name}>
              <text x={0} y={y(row) + 4.5} className="fill-dash-text text-[13px]">{names < 140 ? name.replace('Professional', 'Prof.') : name}</text>
              {other !== null && beside && <line x1={x(own)} x2={x(other)} y1={y(row)} y2={y(row)} strokeWidth={2} className="stroke-dash-text-muted" />}
              {other !== null && beside && <circle cx={x(other)} cy={y(row)} r={5.4} strokeWidth={2.2} stroke={beside.colour} className="fill-dash-card" />}
              <circle cx={x(own)} cy={y(row)} r={6.2} fill={colour} />
              <text x={width - 34} y={y(row) + 4.5} textAnchor="end" className="fill-dash-heading text-[13px] font-semibold">{own.toFixed(1)}</text>
              <text x={width - 4} y={y(row) + 4.5} textAnchor="end" className="fill-dash-text-muted text-[13px]">{tasks}</text>
            </g>
          ))}
        </>
      ),
    }
  }, [sectors, model, colour, beside])
  const tasks = sectors.reduce((sum, sector) => sum + sector.tasks, 0)
  const counts = sectors.map((sector) => sector.tasks)
  const all = rows.filter(({ sector, state }) => sector && state === 'judged').length
  const marked = rows.filter((row) => row.marked).length
  const gap = chanceGap(rows, beside !== null)
  return (
    <ResultCard
      title="In which kinds of work?"
      lead={beside ? `Average on the ${tasks} tasks that the judge read for both${marked ? `, without the ${plural(marked, 'answer')} that ${marked === 1 ? 'holds' : 'hold'} content of the answer key` : ''}.${all > tasks ? ` Over all ${all} judged tasks the averages and their order can differ: choose "nothing" above.` : ''}` : `Average of the ${tasks} judged tasks.`}
      note={`Each kind of work has ${Math.min(...counts)} to ${Math.max(...counts)} tasks here.${gap === null ? '' : ` With so few, ${beside ? 'the two models can lie' : 'two kinds of work can lie'} about ${Math.round(gap)} points apart${beside ? ' in one of them' : ''} by chance alone.`}`}
      table={{ head: ['Kind of work', 'Tasks', model, ...(beside ? [beside.model === model ? `${beside.model}, other run` : beside.model] : [])], rows: sectors.map(({ name, tasks: count, own, other }) => [name, count, own.toFixed(2), ...(beside ? [other?.toFixed(2) ?? '–'] : [])]) }}
    >
      {beside && (
        <ul className="mb-1 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-dash-text-secondary">
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-full" style={{ backgroundColor: colour }} />{model}</li>
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-full border-2" style={{ borderColor: beside.colour }} />{beside.model}</li>
        </ul>
      )}
      <Plot layout={layout} alt={`The average in each kind of work, best first: ${sectors.map(({ name, own, other }) => `${name} ${own.toFixed(1)}${other === null ? '' : ` against ${other.toFixed(1)}`}`).join(', ')}.`} keys="Averages by kind of work. Left and right go along the list, up and down from one kind to the next." />
    </ResultCard>
  )
}
