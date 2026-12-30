import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import KeepTogether from '../charts/KeepTogether'
import { written } from '../charts/view'
import { tabAddress } from '../PageFrame'
import { Chip } from '../results/ResultCard'
import { inWords, plural } from '../results/readResults'
import { modelsOf } from '../runs/readRuns'
import { useIsMobile } from '../../hooks/useIsMobile'
import { modelColour } from '../../lib/modelColour'
import { answerKeyNote } from '../../lib/scoreBasis.js'
import { LIST, addressOf, arrange, choiceIn, inList, judgesOf, totalsOf, zerosOf, type Choice, type Grading } from './readJudging'
import { LINK, NOTE, alsoWords, daysOf, hiddenWords, markWords, pageOf, reasonWords, zeroWords } from './words'

const FIELD = 'h-10 rounded-md border border-dash-border-active bg-dash-card px-2.5 text-sm text-dash-text'
const COLUMNS = [['Run', ''], ['Judged', 'lg:w-[168px]'], ['Tasks with a score', 'lg:w-[178px]'], ['Average', 'lg:w-[118px]']]

/** Everything that a row says, for the search. */
const textOf = (one: Grading) => [one.model, one.run, one.different, `${daysOf(one)} ${one.date.slice(0, 4)}`, `by ${judgeOf(one)}`, ...(one.marks ?? []).map(markWords), alsoWords(one), one.why ? reasonWords(one) : ''].join(' ')
const judgeOf = ({ judge, model }: Grading) => (judge === model ? `itself (${judge})` : judge)

/** Every grading in one list, the newest first. It cannot be sorted by the average: that would look like a ranking, and most gradings cover different tasks. */
export default function GradingList({ gradings: every, all, debug }: { gradings: readonly Grading[]; all: number; debug: boolean }) {
  const [search, setSearch] = useSearchParams()
  const choice = choiceIn(search)
  const listed = inList(every)
  const gradings = inList(every, debug)
  const shown = arrange(gradings, choice, textOf)
  const open = inList(shown)
  const [full, small, hidden] = [open.filter(({ tasks }) => tasks === all), open.filter(({ tasks }) => tasks !== all), shown.filter(({ why }) => why)]
  const sizes = small.map(({ tasks }) => tasks)
  const [least, most] = [Math.min(...sizes), Math.max(...sizes)]
  // The list stands at the end of the page: a click in it must neither scroll nor fill the way back.
  const set = (change: Partial<Choice>) => setSearch((now) => addressOf(now, { ...choiceIn(now), ...change }), { replace: true, preventScrollReset: true })
  const again = <button type="button" onClick={() => set({ model: '', words: '' })} className={LINK}>Show all gradings</button>
  const many = judgesOf(gradings).judges.length > 1
  const rows = (some: readonly Grading[]) => some.map((one) => <Row key={one.grade} grading={one} many={many} />)
  return (
    <section aria-labelledby={LIST} className="rounded-md border border-dash-border bg-dash-card px-4 pb-4 pt-4 md:px-6 md:pt-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="max-w-[560px]">
          <h2 id={LIST} tabIndex={-1} className="w-fit scroll-mt-20 font-serif text-[21px]/[1.25] font-semibold text-dash-heading">All gradings</h2>
          <p className="mt-1 text-sm text-dash-text-secondary">Each row is one grading. Click its name for the score of every task.</p>
        </div>
        <div role="group" aria-label="Which gradings to show" className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <input type="search" aria-label="Search the gradings" placeholder="Search, such as Copilot" value={choice.words} onChange={(event) => set({ words: event.target.value })} className={`${FIELD} w-full placeholder:text-dash-text-muted sm:w-56`} />
          <select aria-label="Model" value={choice.model} onChange={(event) => set({ model: event.target.value })} className={`${FIELD} w-full min-w-0 sm:w-auto`}>
            <option value="">All models</option>
            {modelsOf(gradings).map((model) => <option key={model} value={model}>{model} ({gradings.filter((one) => one.model === model).length})</option>)}
          </select>
        </div>
      </div>
      <p role="status" className="mt-3 text-sm text-dash-text-secondary">
        {shown.length === gradings.length ? <>{plural(gradings.length, 'grading')}, newest first.</>
          : shown.length ? <>{shown.length} of {plural(gradings.length, 'grading')} shown, newest first. {again}</>
            : <>No grading fits. {again}</>}
      </p>
      {shown.length > 0 && (
        <table role="table" aria-label="All gradings" className="mt-3 block w-full border-collapse text-left text-sm lg:table lg:table-fixed">
          <thead role="rowgroup" className="hidden lg:table-header-group">
            <tr role="row" className="text-[13px] text-dash-text-secondary">
              {COLUMNS.map(([name, width]) => <th key={name} role="columnheader" scope="col" className={`h-9 border-b border-dash-border-active pr-5 font-semibold last:pr-0 ${width}`}>{name}</th>)}
            </tr>
          </thead>
          {full.length > 0 && <Group id="full" name={`Gradings of all ${all} tasks`} count={full.length}>{rows(full)}</Group>}
          {small.length > 0 && <Group id="small" name="Gradings of fewer tasks" count={small.length} more={`${least < most ? `From ${least} to ${plural(most, 'task')} each` : `${plural(most, 'task')}${small.length > 1 ? ' each' : ''}`}. In a small test one task can move the average a long way.`}>{rows(small)}</Group>}
          {hidden.length > 0 && <Group id="hidden" name="Not in the public list" count={hidden.length} more="Each has the reason in its row.">{rows(hidden)}</Group>}
        </table>
      )}
      <Missing listed={listed} hidden={every.filter(({ why }) => why)} debug={debug} />
      <Meanings listed={listed} debug={debug} />
    </section>
  )
}

function Group({ id, name, count, more, children }: { id: string; name: string; count: number; more?: string; children: ReactNode }) {
  return (
    <tbody role="rowgroup" data-group={id} className="block lg:table-row-group">
      <tr role="row" className="block lg:table-row">
        <th role="columnheader" scope="colgroup" colSpan={COLUMNS.length} className="block border-b border-dash-border pb-2 pt-5 text-left font-normal lg:table-cell">
          <span className="font-serif text-[17px] font-semibold text-dash-heading">{name}</span> <span className="ml-1 text-[13px] text-dash-text-muted">{plural(count, 'grading')}</span>
          {more && <span className="mt-0.5 block text-[13px] text-dash-text-secondary">{more}</span>}
        </th>
      </tr>
      {children}
    </tbody>
  )
}

/** `many` says that the list has more than one judge, so that a narrow row has to name its own. */
function Row({ grading, many }: { grading: Grading; many: boolean }) {
  const { grade, run, model, judge, date, tasks, read, zero, average, base, different, also, marks = [], why } = grading
  const colour = modelColour(model)
  const cell = 'hidden lg:table-cell lg:py-3 lg:pr-5 lg:align-top'
  const { zeros } = zerosOf(grading)
  const itself = judge === model
  return (
    <tr role="row" data-grading={grade} className="relative block border-b border-dash-border-subtle py-3 pl-[22px] text-[13px]/[20px] last:border-0 hover:bg-dash-card-hover lg:table-row lg:py-0 lg:text-sm">
      <th role="rowheader" scope="row" className="-ml-[22px] block text-sm font-normal lg:table-cell lg:py-3 lg:pr-6 lg:align-top">
        <span className="flex gap-2.5">
          <span className="pt-1"><Chip colour={colour} /></span>
          <span className="min-w-0">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <Link to={pageOf(grading)} className="group/run after:absolute after:inset-0"><span className="font-semibold text-dash-heading underline decoration-dash-border-active underline-offset-4 group-hover/run:decoration-dash-accent">{model}</span> <span className="ml-1 text-[13px] text-dash-text-muted">{run}</span></Link>
              {date && <span className="text-[13px] text-dash-text-muted lg:hidden">{daysOf(grading)} {date.slice(0, 4)}</span>}
            </span>
            {different && <span className="mt-0.5 block text-pretty text-dash-text-secondary"><KeepTogether>{different}</KeepTogether></span>}
            {marks.map((mark) => <span key={mark[0]} data-note={mark[0]} className="mt-0.5 block text-[13px] text-dash-warn">{markWords(mark)}</span>)}
            {also && <span data-also className="mt-0.5 block text-[13px] text-dash-text-muted"><KeepTogether>{alsoWords(grading)}</KeepTogether></span>}
            {why && <span data-why={why} className="mt-0.5 block text-dash-text-secondary">{reasonWords(grading)}</span>}
          </span>
        </span>
      </th>
      <td role="cell" className={`${cell} text-dash-text`}>{daysOf(grading)} {date.slice(0, 4)}{judge && <span className="block text-[13px] text-dash-text-muted">by {judgeOf(grading)}</span>}</td>
      <td role="cell" className={`${cell} tabular-nums text-dash-text`}>
        <span className="font-semibold text-dash-heading">{read + zero}</span> of {tasks}
        <span aria-hidden="true" data-parts className="mt-1.5 flex h-[6px] w-full overflow-hidden rounded-[2px] bg-dash-border-subtle">
          <span className="block h-full" style={{ width: `${(100 * read) / tasks}%`, backgroundColor: colour }} /><span className="block h-full bg-[var(--chart-error)]" style={{ width: `${(100 * zeros) / tasks}%` }} />
        </span>
        {zeros > 0 && <span className="mt-1 block text-[13px] text-dash-text-muted">{zeroWords(grading)}</span>}
      </td>
      <td role="cell" className="mt-0.5 block tabular-nums text-dash-text lg:mt-0 lg:table-cell lg:py-3 lg:align-top">
        {average === null ? <span className="text-dash-text-muted">No task has a score</span> : (
          <>
            <span className="lg:hidden">Average </span><span className="font-semibold text-dash-heading lg:text-base/[20px]">{average.toFixed(1)}</span>
            <span className="hidden text-[13px] text-dash-text-muted lg:block">over {plural(base, 'task')}</span>
            <span className="lg:hidden"> over {base < tasks ? `${base} of ` : tasks > 1 && 'all '}{plural(tasks, 'task')}{zeros > 0 && `, ${zeroWords(grading, true)}`}{judge && (itself || many) && <>, judged by {itself ? 'itself' : <KeepTogether>{judge}</KeepTogether>}</>}</span>
          </>
        )}
      </td>
    </tr>
  )
}

/** What a reader could look for in the list and not find: tasks without a score, and gradings that are left out. */
function Missing({ listed, hidden, debug }: { listed: readonly Grading[]; hidden: readonly Grading[]; debug: boolean }) {
  const [search] = useSearchParams()
  const { tasks, zero, none, most } = totalsOf(listed)
  const other = new URLSearchParams(search)
  if (debug) other.delete('debug'); else other.set('debug', '1')
  return (
    <div className="mt-4 max-w-[880px] space-y-2 text-sm text-dash-text-secondary">
      <p data-testid="no-score">Of the {written(tasks)} tasks in these {listed.length} gradings, {none || 'none'} {none > 1 || !none ? 'have' : 'has'} no score{zero > 0 && <>, and {zero} {zero === 1 ? 'counts' : 'count'} as 0 although the judge read no answer{most && most.zero < zero && `, ${most.zero} of them in ${most.run}`}</>}. <Link to={tabAddress('results', debug)} className={LINK}>Results</Link> says why for the full runs. The page of a grading names the tasks of the others, and the reason where the record has it.</p>
      <p data-testid="kept-apart">The gradings of the experts&apos; answers and the repeats that the charts above compare are kept apart from this list. <Link to={`/notes/${NOTE}`} className={LINK}>Our note on them</Link> leads to their files.</p>
      {hidden.length > 0 && <p data-testid="not-listed">{debug ? `${plural(hidden.length, 'grading')} ${hidden.length === 1 ? 'is' : 'are'} not in the public list` : `${plural(hidden.length, 'more grading')} ${hidden.length === 1 ? 'is' : 'are'} not in this list`}: <KeepTogether>{hiddenWords(hidden)}</KeepTogether>. <Link to={{ search: other.toString() }} replace preventScrollReset className={LINK}>{debug ? 'Hide them again' : 'Show them too'}</Link></p>}
    </div>
  )
}

/** What the words of the list mean, once, under it. On a phone they are folded. */
function Meanings({ listed, debug }: { listed: readonly Grading[]; debug: boolean }) {
  const folded = useIsMobile()
  const has = (kind: string) => listed.filter(({ marks }) => marks?.some(([one]) => one === kind))
  const [key] = has('key')
  const same = listed.flatMap(({ marks = [] }) => marks.filter((mark) => mark[0] === 'same')).sort((a, b) => b[2] - a[2])[0]
  const link = key && answerKeyNote(key.grade.split('__')[0])?.link
  // The run that would lose the most if its lines without a mark counted as not met.
  const open = has('open').filter(({ unmarkedAsZero }) => unmarkedAsZero !== undefined).sort((a, b) => (b.average as number) - (b.unmarkedAsZero as number) - (a.average as number) + (a.unmarkedAsZero as number))[0]
  const words = (
    <dl className="grid gap-x-8 gap-y-3 text-sm text-dash-text-secondary sm:grid-cols-2 lg:grid-cols-3">
      <Meaning name="Average">The average of the tasks with a score. Most of these gradings cover different tasks, so this list is not a ranking. To set two full runs side by side, open one of them and pick the other under &quot;Compare with&quot;.</Meaning>
      {same && <Meaning name="The same tasks">Where two gradings have the same tasks, compare them task by task and not by their averages. The last chart on <Link to={tabAddress('runs', debug)} className={LINK}>Runs</Link> does this for the {inWords(same[2] + 1).toLowerCase()} runs over the same {inWords(same[1]).toLowerCase()} tasks.</Meaning>}
      {key && <Meaning name="Content of the answer key">The answer key is the checklists and quotes from the expert answers. By our own mistake it lay where some models could read it. These answers hold content of it, and the averages still count them. {link && <a className={LINK} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>}</Meaning>}
      {open && <Meaning name="Lines without a mark">There is no usable mark for these lines of the checklist, so they are left out of the score. Counted as not met, they would take {open.run} from {open.average?.toFixed(1)} to {open.unmarkedAsZero?.toFixed(1)}.</Meaning>}
      {has('origin').length > 0 && <Meaning name="Origin not verified">The run is older than our record of which copy of the model gave each answer. The scores are complete.</Meaning>}
    </dl>
  )
  return folded
    ? <details className="mt-4 border-t border-dash-border pt-3 text-sm"><summary className="w-fit cursor-pointer rounded-sm py-1 text-dash-text-secondary">What the words in this list mean</summary><div className="mt-2">{words}</div></details>
    : <div className="mt-5 border-t border-dash-border pt-4">{words}</div>
}
const Meaning = ({ name, children }: { name: string; children: ReactNode }) => <div><dt className="font-semibold text-dash-heading">{name}</dt><dd className="mt-0.5">{children}</dd></div>
