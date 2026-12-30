import { ExternalLink } from 'lucide-react'
import type { MouseEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { tabAddress, useDebug } from '../PageFrame'
import { inWords } from '../results/readResults'
import { onDays } from './readRun'
import { HF_BASE } from '../../hooks/useReports'
import { composedRunLabels, partDatasetLinks, shortPartId } from '../../lib/composedReport'
import { howItWorked } from '../../lib/modeWords'
import type { ReportMeta } from '../../types/report'

const LINK = 'text-dash-accent underline underline-offset-4'

/** The way back. A link of the list of runs hands on the address of the list in its state, as `list`: then the way leads back to that list as the reader left it, with its filter and its place. */
export function Way({ here }: { here?: string }) {
  const debug = useDebug()
  const list = (useLocation().state as { list?: string } | null)?.list
  const navigate = useNavigate()
  const back = (event: MouseEvent) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); navigate(-1) }
  return (
    <nav aria-label="Where you are" className="text-sm text-dash-text-secondary">
      {list ? <Link to={list} onClick={back} data-testid="run-way-back" className={LINK}>Back to the list</Link> : <Link to={tabAddress('runs', debug)} data-testid="run-way-back" className={LINK}>All runs</Link>}
      {here && <><span aria-hidden="true" className="px-2 text-dash-text-muted">/</span>{here}</>}
    </nav>
  )
}

export function Title({ children, id }: { children: string; id: string }) {
  return <h1 className="mt-3 font-serif text-[28px]/[1.15] font-semibold tracking-[-0.3px] text-dash-heading text-balance md:text-[40px]/[1.12]">{children} <span className="ml-1 whitespace-nowrap font-sans text-base font-normal tracking-normal text-dash-text-muted md:ml-2 md:text-lg">{id}</span></h1>
}

/** The model, the tasks, when and with which tool, and where the answers are. */
export default function RunHead({ id, meta, different, tasks, all }: { id: string; meta: ReportMeta; different: string | null; tasks: number; all: boolean }) {
  const composed = composedRunLabels(meta)
  const worked = howItWorked(meta.execution_mode)
  // The line about the run may already begin with the tool that it worked with.
  const told = different?.startsWith(worked.split(':')[0]) ?? false
  const parts = meta.parts ?? []
  const [first, last] = composed ? [...parts.map(({ date }) => date)].sort().filter((_, index, dates) => index === 0 || index === dates.length - 1) : [meta.date]
  // A dry run never reached the hub, so a link to its files would lead nowhere.
  const published = meta.publication_plan !== 'dry_run_no_step7'
  return (
    <header>
      <Way here={id} />
      <Title id={id}>{`${meta.model} on ${all ? 'all ' : ''}${tasks} ${tasks === 1 ? 'task' : 'tasks'}`}</Title>
      {different && <p data-testid="run-different" className="mt-3 max-w-[760px] text-base text-dash-text">{different}</p>}
      <p className="mt-2 max-w-[880px] text-base text-dash-text-secondary">
        <span data-testid="run-dates" title={composed?.title}>
          {composed ? `${inWords(parts.length)} runs read as one, started ${onDays(first, last)}. ` : `Started ${onDays(first)}. `}
        </span>
        {!told && <span title={meta.execution_mode}>{worked}.</span>}
        {!composed && !different && <> The setup on record: {meta.condition_name}.</>}
      </p>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-dash-text-secondary">
        {composed ? (
          <>
            <span>The answers on Hugging Face:</span>
            {partDatasetLinks(HF_BASE, meta).map(({ partId, role, href, title }) => <a key={partId} data-testid="hf-part-link" data-part={partId} href={href} title={title} target="_blank" rel="noopener noreferrer" className={LINK}>{shortPartId(partId)}{role === 'retry' && ', second try'}</a>)}
          </>
        ) : published ? (
          <a href={`${HF_BASE}/${meta.experiment_id}`} target="_blank" rel="noopener noreferrer" className={`${LINK} inline-flex items-center gap-1`}>The answers on Hugging Face <ExternalLink aria-hidden="true" className="h-3 w-3" /></a>
        ) : <span>The files of this run were not published.</span>}
      </p>
    </header>
  )
}
