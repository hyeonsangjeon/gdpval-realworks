import ResultCard from '../results/ResultCard'
import { Lost } from '../results/ScoreDots'
import { OUR_GRADER } from '../results/readResults'
import { lost, whyNoScore, type Row } from './readGrade'

const [SIZE, STEP, ACROSS] = [11, 14, 10]

/** Every task without a judged score as one square, by reason. */
export default function WhyNoScore({ rows }: { rows: readonly Row[] }) {
  const groups = lost(rows)
  const count = groups.reduce((sum, group) => sum + group.rows.length, 0)
  const zero = groups.reduce((sum, group) => sum + (group.zero ? group.rows.length : 0), 0)
  if (!count) return null
  return (
    <ResultCard
      title="Why do some tasks have no judged score?"
      lead={count === 1 ? 'One square for the one task that the judge gave no score.' : `One square for each of the ${count} tasks that the judge gave no score.`}
      note={`${zero === count ? `${count === 1 ? 'It counts' : 'All of them count'} as 0 in the average.` : zero ? `Empty squares were left out of the average. ${zero === 1 ? 'The crossed one counts' : `The ${zero} crossed ones count`} as 0.` : `${count === 1 ? 'It was' : 'They were'} left out of the average.`}${groups.some(({ why }) => why === whyNoScore('no_deliverable')) ? ' A run can leave no file for many reasons, such as a time limit, a content filter or a broken connection. The rows of this grading do not say which.' : ''}${groups.some(({ why }) => why.startsWith('Our grader')) ? ` ${OUR_GRADER}` : ''}`}
      table={{ head: ['Task', 'Why', 'In the average'], words: [1, 2], rows: groups.flatMap(({ why, zero: counts, rows: some }) => some.map((row) => [`${row.job ?? 'Task'} (${row.id})`, why, counts ? 'counts as 0' : 'left out'])) }}
    >
      <ul className="max-w-[620px] divide-y divide-dash-border-subtle text-sm">
        {groups.map(({ why, zero: counts, rows: some }) => (
          <li key={`${counts} ${why}`} data-why={counts ? 'zero' : 'none'} className="grid grid-cols-[minmax(0,1fr)_minmax(0,140px)_28px] items-center gap-x-4 py-2.5">
            <span className="text-dash-text">{why}{counts && <span className="block text-[13px] text-dash-text-muted">counts as 0</span>}</span>
            <svg aria-hidden="true" width="100%" viewBox={`0 0 ${ACROSS * STEP} ${Math.ceil(some.length / ACROSS) * STEP}`} preserveAspectRatio="xMinYMid meet" style={{ maxWidth: ACROSS * STEP }}>
              {some.map((row, index) => <Lost key={row.id} x={(index % ACROSS) * STEP} y={Math.floor(index / ACROSS) * STEP + 1} size={SIZE} zero={counts} />)}
            </svg>
            {some.length <= 3 && <span className="order-last col-span-full text-[13px] text-dash-text-muted">{some.map((row) => row.job ?? row.id).join(' · ')}</span>}
            <span className="text-right font-semibold tabular-nums text-dash-heading">{some.length}</span>
          </li>
        ))}
      </ul>
    </ResultCard>
  )
}
