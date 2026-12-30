import { useState } from 'react'
import { Info } from 'lucide-react'
import { answerKeyNote } from '../lib/scoreBasis.js'

/**
 * The dated note about the answer key, above everything else on the grade page
 * and the experiment page of a run it concerns. It needs only the experiment's
 * id, so it does not wait for another file. At first it says what changes how the
 * score is read. The whole note takes its place with a click. Renders nothing for
 * other runs.
 */
export default function AnswerKeyNote({ experimentId, className = 'mb-3' }: { experimentId?: string | null; className?: string }) {
  const [whole, setWhole] = useState(false)
  const note = answerKeyNote(experimentId)
  if (!note) return null
  return (
    <div
      className={`${className} flex items-start gap-2 bg-dash-warn/10 text-dash-text border border-dash-warn/40 px-3 py-2 rounded-md text-sm leading-relaxed`}
      data-testid="answer-key-note"
    >
      <Info className="h-4 w-4 mt-1 flex-shrink-0 text-dash-warn" />
      <span>
        {whole ? note.text : note.short}{' '}
        <button type="button" aria-expanded={whole} onClick={() => setWhole(!whole)} className="mr-4 underline underline-offset-4">{whole ? 'Read less' : 'Read more'}</button>
        <a href={note.link.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
          {note.link.label}
        </a>
      </span>
    </div>
  )
}

/** Beside a marked answer in a table of tasks: its score is not one to compare. */
export function AnswerKeyMark({ experimentId, taskId }: { experimentId?: string | null; taskId: string }) {
  if (!answerKeyNote(experimentId)?.tasks.includes(taskId.slice(0, 8))) return null
  return (
    <span
      className="ml-1.5 inline-block px-1 rounded font-sans text-xs whitespace-nowrap bg-dash-warn/10 text-dash-warn"
      title="This answer holds content of the answer key. See the note at the top of the page."
      data-testid="answer-key-mark"
    >
      do not compare
    </span>
  )
}
