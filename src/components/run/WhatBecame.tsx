import { useCallback, useMemo, type ReactNode } from 'react'
import Plot from '../charts/Plot'
import { PHONE, type Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { plural } from '../results/readResults'
import { inSentence, inTime, outcomeName, reasonAlone, sectorsOfRun, type Outcome, type RunRow } from './readRun'

/** One task: full if it finished at once, a frame around a pale square if it took another try, an empty red frame if it did not finish. A stroke through the frame would say that the task counts as 0, as on the first page. */
export function Ended({ outcome, x, y, size, colour }: { outcome: Outcome; x: number; y: number; size: number; colour: string }) {
  if (outcome === 'lost') return <rect x={x + 0.75} y={y + 0.75} width={size - 1.5} height={size - 1.5} rx={1} fill="none" className="stroke-[var(--chart-error)]" strokeWidth={1.5} />
  if (outcome === 'once') return <rect x={x} y={y} width={size} height={size} rx={1} fill={colour} />
  return <rect x={x + 0.75} y={y + 0.75} width={size - 1.5} height={size - 1.5} rx={1} fill={colour} fillOpacity={0.22} stroke={colour} strokeWidth={1.5} />
}

/** Every task of the run as one square, a row for each kind of work. */
export default function WhatBecame({ rows, colour, note }: { rows: readonly RunRow[]; colour: string; note?: ReactNode }) {
  const sectors = useMemo(() => sectorsOfRun(rows), [rows])
  const count = (outcome: Outcome) => rows.filter((row) => row.outcome === outcome).length
  const layout = useCallback((width: number): Drawing => {
    const phone = width < PHONE
    const most = Math.max(...sectors.map(({ rows: some }) => some.length))
    const from = phone ? 0 : 146
    const step = Math.min(20, (width - from) / most)
    const size = step - Math.max(1.5, step * 0.16)
    const row = phone ? 20 + step + 9 : Math.max(26, step + 9)
    const top = (line: number) => line * row + (phone ? 20 : (row - size) / 2)
    const marks = sectors.flatMap(({ name, rows: some }, line) => some.map((task, at) => ({
      x: from + at * step, y: top(line), w: size, h: size, row: line, outcome: task.outcome, id: task.id,
      value: `${outcomeName(task.outcome, rows)}${task.reason ? `: ${inSentence(reasonAlone(task.reason))}` : ''}${task.unchecked ? ", but it did not pass the model's own check" : ''}`,
      name: `${task.job}, ${name} (task ${task.id})`,
    })))
    return {
      height: sectors.length * row,
      marks,
      draw: () => (
        <>
          {sectors.map(({ name, lost, rows: some }, line) => (
            <text key={name} x={0} y={phone ? line * row + 14 : line * row + row / 2 + 4.5} className="fill-dash-text text-[13px]">
              {name}{phone && lost > 0 && <tspan className="fill-dash-text-muted">{`  ${lost} of ${some.length} not finished`}</tspan>}
            </text>
          ))}
          {marks.map(({ id, x, y, outcome }) => <g key={id} data-ended={outcome}><Ended outcome={outcome} x={x} y={y} size={size} colour={colour} /></g>)}
        </>
      ),
    }
  }, [sectors, colour, rows])
  const own = sectors.some((sector) => sector.own !== null)
  const [once, again, lost] = [count('once'), count('again'), count('lost')]
  return (
    <ResultCard
      title={`What became of the ${rows.length} tasks?`}
      close
      lead="One square for each task, a row for each kind of work."
      note={note}
      table={{
        head: ['Kind of work', 'Tasks', ...(again ? ['Finished at once', 'After another try'] : ['Finished']), 'Not finished', ...(own ? ['Own score'] : []), 'Average time'],
        rows: sectors.map((sector) => [sector.name, sector.rows.length, ...(again ? [sector.once, sector.again] : [sector.once]), sector.lost, ...(own ? [sector.own === null ? '–' : sector.own.toFixed(1)] : []), sector.ms === null ? '–' : inTime(sector.ms).split(' ').join('\u00a0')]),
      }}
    >
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-dash-text">
        {([['once', once], ['again', again], ['lost', lost]] as const).filter(([, tasks]) => tasks > 0).map(([outcome, tasks]) => (
          <li key={outcome} className="flex items-center gap-1.5"><svg aria-hidden="true" width="12" height="12"><Ended outcome={outcome} x={0} y={0} size={12} colour={colour} /></svg>{outcomeName(outcome, rows)}: <span className="font-semibold tabular-nums">{tasks}</span></li>
        ))}
      </ul>
      <Plot layout={layout} alt={`${plural(once, 'task')} finished${again ? ` at once, ${again} after another try` : ''} and ${lost} did not finish, in ${sectors.length} kinds of work.`} keys="The tasks of the run. Left and right go from task to task, up and down from one kind of work to the next." />
    </ResultCard>
  )
}
