import ResultCard, { Chip } from './ResultCard'
import { OUR_GRADER, inWords, listed, plural, type Reason, type Results } from './readResults'
import { modelColour } from '../../lib/modelColour'

/** A line for each cause that the records name under one reason, for the table of numbers. One cause alone needs no name. */
function details({ name, runs }: { name: string; runs: (Reason | undefined)[] }) {
  const named = [...new Set(runs.flatMap((reason) => reason?.what.map((one) => one.name) ?? []))]
  if (named.length < 2) return [[name, ...runs.map((reason) => reason?.tasks ?? 0)]]
  return named.map((what) => [`${name}: ${what}`, ...runs.map((reason) => reason?.what.find((one) => one.name === what)?.tasks ?? 0)])
}

/** The closer causes of the one reason whose name alone says nothing. For the others they stand in the table. */
const closer = ({ id, runs }: { id: string; runs: (Reason | undefined)[] }) => (id === 'other' ? [...new Set(runs.flatMap((reason) => reason?.what.map(({ name }) => name) ?? []))].join(', ') : '')

/** Why the judge gave no score: a row for each reason, a square for each task, in the colour of the model. */
export default function NoScore({ results: { runs, reasons } }: { results: Results }) {
  const of = (run: Results['runs'][number], id: string) => run.reasons.find((reason) => reason.id === id)
  const rows = reasons.map((reason) => ({ ...reason, runs: runs.map((run) => of(run, reason.id)) })).filter((row) => row.runs.some(Boolean)).sort((a, b) => Number(a.zero) - Number(b.zero))
  const zeros = rows.filter(({ zero }) => zero).length
  const mistake = rows.some(({ id }) => id === 'type')
  return (
    <ResultCard
      title="Why do some tasks have no judged score?"
      lead="One square for each task, sorted by our own rules from the records of the runs."
      note={`${OUR_GRADER}${zeros ? ` The last ${zeros === 1 ? 'reason counts' : `${inWords(zeros).toLowerCase()} reasons count`} as 0 in both averages${mistake ? ', although one of them is a mistake of our own grader: the files fitted the task, and it looked for another type' : ''}.` : ''}`}
      table={{ head: ['Reason', ...runs.map(({ model }) => model)], rows: [...rows.flatMap((row) => details(row)), ['All', ...runs.map((run) => run.zero + run.none)]] }}
    >
      <table className="w-full table-fixed border-collapse text-sm">
        <colgroup><col className="w-[34%]" />{runs.map(({ run }) => <col key={run} />)}</colgroup>
        <thead>
          <tr>
            <td />
            {runs.map((run) => <th key={run.run} scope="col" className="px-1 pb-2 text-left align-bottom text-[13px]/[1.2] font-semibold text-dash-text-secondary"><span className="flex flex-col gap-1"><Chip colour={modelColour(run.model)} />{run.model.replace('gpt-', '')}</span></th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-dash-border-subtle">
              <th scope="row" className="py-2 pr-2 text-left align-top font-normal text-dash-text">{row.name}{closer(row) && <span className="mt-0.5 block text-[13px]/[1.35] text-dash-text-muted">{closer(row)}</span>}</th>
              {row.runs.map((reason, index) => (
                <td key={runs[index].run} className="px-1 py-2 align-top" title={reason && `${plural(reason.tasks, 'task')}: ${listed(reason.what.map(({ name, tasks }) => (reason.what.length > 1 ? `${name} (${tasks})` : name)))}`}>
                  {reason
                    ? <span className="flex flex-col gap-1 sm:flex-row sm:gap-1.5">
                        <span className="min-w-[1.2em] font-semibold tabular-nums text-dash-heading">{reason.tasks}</span>
                        <span aria-hidden="true" className="flex max-w-[61px] flex-wrap content-start gap-[2px] sm:pt-[6px]">{Array.from({ length: reason.tasks }, (_, at) => <span key={at} data-lost className="h-[7px] w-[7px] rounded-[1px]" style={{ backgroundColor: modelColour(runs[index].model) }} />)}</span>
                      </span>
                    : <span className="text-dash-text-muted" aria-label="none">–</span>}
                </td>
              ))}
            </tr>
          ))}
          <tr className="border-t border-dash-border font-semibold text-dash-heading">
            <th scope="row" className="py-2 text-left font-semibold">All</th>
            {runs.map((run) => <td key={run.run} className="px-1 py-2 tabular-nums">{run.zero + run.none}</td>)}
          </tr>
        </tbody>
      </table>
    </ResultCard>
  )
}
