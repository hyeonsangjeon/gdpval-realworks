import type { ReactNode } from 'react'
import { readPromptArchitecture, type PromptArchitectureReading } from '../dashboard/promptArchitectureReading'
import { useExperimentPrompt, type PromptArchitecture, type PromptSource } from '../../hooks/useExperimentPrompt'
import { howItWorked } from '../../lib/modeWords'

/** What the model was told. The file with the prompts of all runs is asked for only here, once a reader opens this part. `parts` are the runs of an entry that has no settings of its own. */
export default function Prompts({ id, parts }: { id: string; parts: readonly string[] }) {
  const { prompt, loading, error } = useExperimentPrompt(parts[0] ?? id)
  if (!prompt) return <PromptNotice reading={readPromptArchitecture({ hasPrompt: false, loading, error, shortId: parts[0] ?? id })} />
  return (
    <>
      {parts.length > 0 && <p className="mb-4 text-dash-text-secondary">The {parts.length} runs had the same instructions and the same limits for each task. These are the ones of {parts[0]}.</p>}
      <Told prompt={prompt} />
    </>
  )
}

/** Says why there is nothing to show. A blank would read as "this run was told nothing". */
function PromptNotice({ reading }: { reading: PromptArchitectureReading }) {
  return <div role="status"><p className="font-semibold text-dash-heading">{reading.title}</p><p className="mt-1 max-w-[720px] text-dash-text-secondary">{reading.detail}</p></div>
}

function Told({ prompt: { system, user_prompt: user, qa_prompt: check, execution_config: settings } }: { prompt: PromptArchitecture }) {
  const own = (content: string | null): PromptSource | null => (content ? { source: 'its settings file', content } : null)
  const around = [
    { name: 'Before the task', text: own(user.prefix) }, { name: 'Then', text: own(user.body) },
    { name: 'The template around the task', text: user.codegen_core }, { name: 'After the task', text: user.suffix },
  ].filter(({ text }) => text?.content.trim())
  return (
    <div className="space-y-6">
      <Part title="Said once, before everything">{system.content.trim() ? <Text {...system} /> : <p className="text-dash-text-secondary">Nothing.</p>}</Part>
      <Part title="Said with every task">
        {around.length ? (
          <div className="space-y-4">
            {around.map(({ name, text }) => <div key={name}><p className="mb-1 text-dash-text-secondary">{name}:</p><Text {...(text as PromptSource)} /></div>)}
            <p className="max-w-[760px] text-dash-text-secondary">Words in braces, such as {'{occupation}'}, are filled in for each task. The template is shown as it stands today.{user.codegen_core?.source.startsWith('subprocess') && ' Its part about a CONFIDENCE number came in on 3 March 2026, with exp008. The runs up to exp007 did not have it in the template.'}</p>
          </div>
        ) : <p className="max-w-[760px] text-dash-text-secondary">The task itself, word for word, with its files. The tool that the model worked in adds instructions of its own, which are not recorded here.</p>}
      </Part>
      <Part title="A look at its own answer">
        {check.enabled ? (
          <>
            <p className="mb-2 max-w-[760px]">After every task the model scored its own answer from 0 to 10{check.min_score != null && `. An answer needed ${check.min_score} to pass`}{check.max_retries != null && `, and it could try again ${check.max_retries === 1 ? 'once' : `${check.max_retries} times`} if it did not`}.</p>
            {check.content && <Text source="its settings file" content={check.content} />}
          </>
        ) : <p className="text-dash-text-secondary">The model was not asked to score its own answers.</p>}
      </Part>
      <Part title="Limits in its settings file">
        <dl className="max-w-[560px]">
          <Fact name="Way of running" value={<>{howItWorked(settings.mode)} <span className="font-mono text-xs text-dash-text-muted">({settings.mode})</span></>} />
          <Fact name="Longest answer, in tokens" value={settings.tokens?.code_generation?.toLocaleString('en-US')} />
          <Fact name="Time limit, in seconds" value={settings.timeout?.toLocaleString('en-US')} />
          <Fact name="Later rounds for tasks that failed" value={settings.resume_max_rounds} />
          <Fact name="Further tries after a fault of the service" value={settings.max_retries} />
          <Fact name="LibreOffice" value={settings.install_libreoffice ? 'installed' : null} />
          {settings.metrics && <Fact name="Clock for every task" value={settings.metrics.enabled ? 'on' : 'off'} />}
        </dl>
        <p className="mt-2 text-dash-text-secondary">This is what the file asks for, not a record of what the run used. A dash means that the file does not say it.</p>
      </Part>
    </div>
  )
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section><h3 className="mb-1.5 font-semibold text-dash-heading">{title}</h3>{children}</section>
}

/** A text for the model, with the words marked that are filled in for each task. */
function Text({ source, content }: PromptSource) {
  return (
    <figure>
      <pre tabIndex={0} role="region" aria-label={`From ${source}`} className="max-h-[360px] overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-dash-border-subtle bg-dash-page p-3 font-mono text-[13px]/[1.55] text-dash-text">
        {content.trim().split(/(\{[a-z_]+\})/gi).map((piece, index) => (/^\{[a-z_]+\}$/i.test(piece) ? <mark key={index} className="rounded-sm bg-dash-accent/10 font-semibold text-dash-accent">{piece}</mark> : piece))}
      </pre>
      <figcaption className="mt-1 break-words text-[13px] text-dash-text-muted">From {source}</figcaption>
    </figure>
  )
}

function Fact({ name, value }: { name: string; value: ReactNode }) {
  return <div className="flex justify-between gap-4 border-b border-dash-border-subtle py-1.5"><dt className="max-w-[60%] shrink-0 text-dash-text-secondary">{name}</dt><dd className="text-right tabular-nums">{value ?? '–'}</dd></div>
}
