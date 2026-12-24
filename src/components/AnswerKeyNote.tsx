import { Info } from 'lucide-react'
import { answerKeyNote } from '../lib/scoreBasis.js'

/**
 * The dated note about the answer key, above everything else on the grade page
 * and the experiment page of a run it concerns. It needs only the experiment's
 * id, so it does not wait for another file. Renders nothing for other runs.
 */
export default function AnswerKeyNote({ experimentId, className = 'mb-3' }: { experimentId?: string | null; className?: string }) {
  const note = answerKeyNote(experimentId)
  if (!note) return null
  return (
    <div
      className={`${className} flex items-start gap-2 bg-amber-500/10 text-amber-700 dark:text-amber-200 border border-amber-500/30 px-3 py-1.5 rounded-md text-sm font-medium`}
      data-testid="answer-key-note"
    >
      <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
      <span>
        {note.text}{' '}
        <a href={note.link.href} target="_blank" rel="noopener noreferrer" className="underline">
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
      className="ml-1.5 inline-block px-1 rounded font-sans text-[10px] whitespace-nowrap bg-amber-500/10 text-amber-700 dark:text-amber-200"
      title="This answer holds content of the answer key. See the note at the top of the page."
      data-testid="answer-key-mark"
    >
      do not compare
    </span>
  )
}
