import ResultCard from '../results/ResultCard'
import { lowest, whole, type Row } from './readGrade'

/** The tasks with the lowest scores, by the name of the job, with a line where the other run stands. */
export default function Weakest({ rows, colour, beside }: { rows: readonly Row[]; colour: string; beside: { model: string; colour: string } | null }) {
  const judged = rows.filter(({ state }) => state === 'judged').length
  const all = judged <= 12
  const some = lowest(rows, all ? judged : 10)
  return (
    <ResultCard
      title={all ? 'How did each task go?' : 'Which tasks went badly?'}
      lead={all ? 'Every task that the judge read, the lowest score first.' : 'The ten lowest scores of the judge.'}
      note={beside && `The upright line and the last number: ${beside.model} on the same task.${some.some(({ other }) => other === null) ? ` A dash: the judge did not read that answer${some.some(({ marked }) => marked) ? ', or one of the two holds content of the answer key' : ''}.` : ''}`}
    >
      <ol className="space-y-[7px] text-[13px]">
        {some.map((row) => (
          <li key={row.id} data-weak={row.id} className={`grid items-center gap-x-3 ${beside ? 'grid-cols-[minmax(0,1.15fr)_minmax(70px,1fr)_34px_34px]' : 'grid-cols-[minmax(0,1.15fr)_minmax(70px,1fr)_34px]'}`}>
            <span className="truncate text-dash-text" title={`${row.job ?? 'Task'}, ${row.sector ?? ''} (${row.id})`}>{row.job ?? row.id}</span>
            <span aria-hidden="true" className="relative h-[10px] rounded-[2px] bg-dash-border-subtle">
              <span className="absolute inset-y-0 left-0 rounded-[2px]" style={{ width: `${row.score}%`, backgroundColor: colour }} />
              {beside && row.other !== null && <span className="absolute -inset-y-[4px] w-[3px] -translate-x-1/2 rounded-[1px]" style={{ left: `${row.other}%`, backgroundColor: beside.colour }} />}
            </span>
            <span className="text-right font-semibold tabular-nums text-dash-heading">{whole(row.score as number)}</span>
            {beside && <span className="text-right tabular-nums text-dash-text-muted">{row.other === null ? '–' : whole(row.other)}</span>}
          </li>
        ))}
      </ol>
    </ResultCard>
  )
}
