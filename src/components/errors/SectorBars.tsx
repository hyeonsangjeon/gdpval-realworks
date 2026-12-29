import { useCallback, useMemo, useState } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { plural } from '../results/readResults'
import { Key, Square } from './Reasons'
import { bySector, modelsOf, percent, reasonsOf, type Errors, type Run } from './readErrors'

/** The model that a reader chose is still chosen on the way back from a run. */
let picked = ''

/** The share of tasks without an answer in each kind of work, over the runs of one model or of all. */
export default function SectorBars({ errors, runs }: { errors: Errors; runs: readonly Run[] }) {
  const [choice, setChoice] = useState(picked)
  const model = runs.some((run) => run.model === choice) ? choice : ''
  const chosen = useMemo(() => runs.filter((run) => !model || run.model === model), [runs, model])
  const sectors = useMemo(() => bySector(errors, chosen), [errors, chosen])
  const layout = useCallback((width: number): Drawing => {
    const beside = width >= 400
    const [left, right] = beside ? [146, width - 118] : [0, width]
    const [step, bar] = beside ? [43, 20] : [44, 14]
    const most = Math.max(...sectors.map(({ failed, base }) => failed.length / base))
    const x = (share: number) => (share / most) * (right - left)
    const rows = sectors.map((sector, row) => {
      const y = row * step + (beside ? (step - bar) / 2 : 20)
      let from = 0
      const parts = reasonsOf(sector.failed, errors.reasons).map((reason) => {
        const at = x(from / sector.base)
        from += reason.tasks
        return { ...reason, x: left + at + (at ? 1 : 0), w: Math.max(1.5, x(from / sector.base) - at - (at ? 1 : 0)) }
      })
      return { sector, y, parts }
    })
    return {
      height: rows.length * step + 2,
      marks: rows.flatMap(({ sector, y, parts }, row) => parts.map((part) => ({ x: part.x, y, w: part.w, h: bar, row, value: part.name, name: `${plural(part.tasks, 'task')} in ${sector.name}` }))),
      draw: () => (
        <>
          {beside && <line x1={left - 1} x2={left - 1} y1={0} y2={rows.length * step} className="stroke-dash-border" />}
          {rows.map(({ sector: { name, base, failed }, y, parts }) => {
            const line = beside ? y + bar / 2 + 4.5 : y - 6
            const end = parts.length ? parts[parts.length - 1].x + parts[parts.length - 1].w : left
            return (
              <g key={name} data-sector={name} data-lost={failed.length} data-base={base}>
                <text x={0} y={line} className="fill-dash-text text-[13px]">{name}</text>
                {parts.map((part) => <Square key={part.id} x={part.x} y={y} w={part.w} h={bar} reason={part.id} />)}
                <text x={beside ? end + 8 : width} y={line} textAnchor={beside ? 'start' : 'end'} className="fill-dash-text-secondary text-[13px]"><tspan className="fill-dash-heading font-semibold">{percent(failed.length, base)}</tspan>  {failed.length} of {base}</text>
              </g>
            )
          })}
        </>
      ),
    }
  }, [errors, sectors])
  const lost = chosen.flatMap(({ failed }) => failed)
  return (
    <ResultCard
      title="In which kinds of work?"
      lead={`Share of the tasks of a sector that ended without an answer in ${chosen.length === 1 ? 'one full run' : `${chosen.length} full runs`}, the largest share on top.`}
      note={`A full run has 25 tasks in a sector, and 20 in Retail.${chosen.length === 1 ? ' With so few, one task more or less moves a bar by 4 or 5 points.' : ' A few tasks that failed in many runs make up much of a bar, as the chart below shows.'}`}
      table={{ head: ['Sector', 'Not finished', 'Out of', 'Share', ...reasonsOf(lost, errors.reasons).map(({ name }) => name)], rows: sectors.map(({ name, base, failed }) => [name, failed.length, base, percent(failed.length, base), ...reasonsOf(lost, errors.reasons).map(({ id }) => failed.filter(({ reason }) => reason === id).length)]) }}
    >
      <label className="mb-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-dash-text-secondary">
        Runs of
        <select value={model} onChange={(event) => { picked = event.target.value; setChoice(picked) }} className="h-9 rounded-md border border-dash-border-active bg-dash-card px-2.5 text-sm text-dash-text">
          <option value="">all models ({runs.length} runs)</option>
          {modelsOf(runs).map((one) => <option key={one.model} value={one.model}>{one.model} ({plural(one.runs, 'run')})</option>)}
        </select>
      </label>
      <Key reasons={reasonsOf(lost, errors.reasons)} />
      <Plot
        layout={layout}
        alt={`Tasks without an answer by sector: ${sectors.map(({ name, failed, base }) => `${name} ${failed.length} of ${base}`).join(', ')}.`}
        keys="Reasons by sector. Left and right go along the bars, up and down from sector to sector."
      />
    </ResultCard>
  )
}
