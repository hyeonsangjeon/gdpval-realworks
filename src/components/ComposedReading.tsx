import { readingNotes } from '../lib/composedReport'
import type { ComposedMetaLike } from '../lib/composedReport'

/**
 * The notes a composed entry's reader needs before its figures: which runs and
 * when, who judged, what was judged by ear, what was not checked. Shown on the
 * experiment page and on the grade page, from the same payload. Renders nothing
 * for an entry whose payload carries none of it (exp042).
 */
export default function ComposedReading({
  meta,
  className = '',
  linkClassName = 'underline',
}: {
  meta: ComposedMetaLike | null | undefined
  className?: string
  linkClassName?: string
}) {
  const notes = readingNotes(meta)
  if (notes.length === 0) return null
  return (
    <ul className={`list-disc pl-4 space-y-1 leading-relaxed ${className}`} data-testid="composed-reading">
      {notes.map((note) => (
        <li key={note.id} data-reading-note={note.id}>
          {note.text}
          {note.tasks && (
            <>
              {' '}
              {note.tasks.map((task, i) => (
                <span key={task.id}>
                  {i > 0 && ', '}
                  <span className="font-mono" title={task.title} data-heard-task={task.id}>{task.id}</span>
                </span>
              ))}
              .
            </>
          )}
          {note.link && (
            <>
              {' '}
              <a href={note.link.href} target="_blank" rel="noopener noreferrer" className={linkClassName}>
                {note.link.label}
              </a>
            </>
          )}
        </li>
      ))}
    </ul>
  )
}
