import { useState } from 'react'
import { plural } from '../results/readResults'
import { Chip } from '../results/ResultCard'
import { modelColour } from '../../lib/modelColour'
import { shadeMissing, shadeOwn, type Run, type Shown } from './readRuns'

const CHOICES: { id: Shown; name: string }[] = [
  { id: 'finished', name: 'Tasks finished' },
  { id: 'own', name: 'The score the model gave itself' },
]
/** What did not finish stands out, the more the larger the part. */
const STRENGTH = [0, 0.09, 0.18, 0.28, 0.4, 0.55]
const lookOf = (shown: Shown, step: number) => (shown === 'own' ? { backgroundColor: `var(--score-${step})`, color: `var(--on-score-${step})` } : { backgroundColor: `hsl(var(--dash-warn) / ${STRENGTH[step]})` })
const KEYS: Record<Shown, string[]> = {
  finished: ['all finished', 'up to 5% missing', 'to 12%', 'to 20%', 'to 40%', 'more'],
  own: ['below 5', '5 to 5.4', '5.5 to 5.9', '6 to 6.4', '6.5 to 6.9', '7 or more'],
}
const ROW = 'grid grid-cols-9 gap-[2px] lg:grid-cols-[minmax(0,240px)_repeat(9,minmax(0,1fr))]'

/** The runs of the list down, the nine sectors across. */
export default function SectorsByRun({ runs, sectors, all }: { runs: readonly Run[]; sectors: readonly string[]; all: number }) {
  const [shown, setShown] = useState<Shown>('finished')
  const with_ = shown === 'own' ? runs.filter(({ own }) => own !== null) : runs
  const groups = [with_.filter(({ tasks }) => tasks === all), with_.filter(({ tasks }) => tasks !== all)]
  const whole = groups[0][0]
  return (
    <details className="group rounded-md border border-dash-border bg-dash-card px-4 py-3 md:px-6">
      <summary className="cursor-pointer rounded-sm text-sm text-dash-text"><span className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading">By kind of work</span><span className="mt-1 block text-dash-text-secondary sm:ml-3 sm:mt-0 sm:inline">The same runs in each of the nine kinds. <span className="text-dash-accent underline underline-offset-4 group-open:hidden">Open the table</span></span></summary>
      <div className="mt-4">
        <fieldset className="flex flex-wrap gap-2 text-sm">
          <legend className="sr-only">What each field shows</legend>
          {CHOICES.map(({ id, name }) => (
            <label key={id} className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-3 ${shown === id ? 'border-dash-accent font-semibold text-dash-heading' : 'border-dash-border-active text-dash-text'}`}>
              <input type="radio" name="by-kind" checked={shown === id} onChange={() => setShown(id)} className="h-4 w-4 accent-[hsl(var(--dash-accent))]" />{name}
            </label>
          ))}
        </fieldset>
        <p className="mt-3 text-sm text-dash-text-secondary">
          {shown === 'finished'
            ? 'How many tasks of each kind ended with an answer. That says nothing about how good it was. The more a field stands out, the more of its tasks are missing.'
            : 'The average score from 0 to 10 that the model gave its own answers to the tasks of each kind. It is no judged score.'}
          {shown === 'own' && with_.length < runs.length && ` ${plural(runs.length - with_.length, 'run')} without such a score ${runs.length - with_.length === 1 ? 'is' : 'are'} left out.`}
        </p>
        {with_.length === 0 ? <p className="py-6 text-center text-sm text-dash-text-secondary">None of the runs shown gave itself a score.</p> : (
          <>
            <ul aria-label="The shades" className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-dash-text-muted">
              {KEYS[shown].map((name, step) => <li key={name} className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-3 w-3 shrink-0 rounded-[2px] border border-dash-border" style={{ backgroundColor: lookOf(shown, step).backgroundColor }} />{name}</li>)}
            </ul>
            <div role="table" aria-label={`By kind of work: ${CHOICES.find(({ id }) => id === shown)?.name}`} className="mt-4 text-sm">
              <div role="rowgroup">
                <div role="row" className={`${ROW} items-end pb-1.5`}>
                  <span role="columnheader" className="absolute text-[13px] font-semibold text-dash-text-secondary lg:static"><span className="sr-only lg:not-sr-only">Run</span></span>
                  {sectors.map((name) => <span key={name} role="columnheader" className="flex items-center justify-center text-[13px]/[1.2] font-semibold text-dash-text-secondary [writing-mode:vertical-rl] rotate-180 xl:rotate-0 xl:text-center xl:[writing-mode:horizontal-tb]">{name}</span>)}
                </div>
              </div>
              {groups.map((some, group) => some.length > 0 && (
                <div key={group} role="rowgroup">
                  <div role="row" className={`${ROW} items-baseline border-t border-dash-border pb-1 pt-2 text-[13px] text-dash-text-muted`}>
                    <span role="rowheader" className="col-span-9 font-semibold text-dash-heading lg:col-span-1">{group === 0 ? `Runs over all ${all} tasks` : 'Runs over fewer tasks'}</span>
                    {group === 0 && shown === 'finished' && whole.sectors.map(([tasks], index) => <span key={sectors[index]} role="cell" className="text-center tabular-nums">of {tasks}</span>)}
                  </div>
                  {some.map((run) => (
                    <div key={run.run} role="row" data-sectors={run.run} className={`${ROW} items-stretch pb-2 lg:pb-[2px]`}>
                      <span role="rowheader" className="col-span-9 flex items-center gap-2 py-0.5 lg:col-span-1"><Chip colour={modelColour(run.model)} /><span className="text-dash-text">{run.model}</span><span className="text-[13px] text-dash-text-muted">{run.run}</span></span>
                      {run.sectors.map((row, index) => <Field key={sectors[index]} row={row} shown={shown} part={group === 1} />)}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </details>
  )
}

/** One field. `part` is for a run over fewer tasks, where every field needs its own "of how many". */
function Field({ row: [tasks, finished, own], shown, part }: { row: Run['sectors'][number]; shown: Shown; part: boolean }) {
  const empty = (words: string) => <span role="cell" className="flex min-h-8 items-center justify-center text-dash-text-muted"><span aria-hidden="true">–</span><span className="sr-only">{words}</span></span>
  if (tasks === 0) return empty('no task')
  if (shown === 'own' && own === null) return empty('no score')
  const step = shown === 'own' ? shadeOwn(Number((own as number).toFixed(1))) : shadeMissing(1 - finished / tasks)
  return (
    <span role="cell" data-shade={step} className="flex min-h-8 flex-col items-center justify-center rounded-[2px] tabular-nums text-dash-heading md:flex-row md:gap-1" style={lookOf(shown, step)}>
      {shown === 'own' ? (own as number).toFixed(1) : <>{finished}{part && <span className="text-[12px]/[1.1]">of {tasks}</span>}</>}
    </span>
  )
}

