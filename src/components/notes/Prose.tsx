import { Link } from 'react-router-dom'
import { useNotes } from '../../notes/NotesProvider'
import { proseParts } from '../../notes/proseLinks'
import KeepTogether from './KeepTogether'

/** A text of a note that may hold links to other notes. They stay in the reader's language. */
export default function Prose({ children }: { children: string }) {
  const { linkTo } = useNotes()
  return (
    <>
      {proseParts(children).map(({ words, slug }, index) => (
        slug
          ? <Link key={index} to={linkTo(`/notes/${slug}`)} data-prose-link={slug} className="underline underline-offset-4 decoration-dash-text-muted hover:text-emerald-600 dark:hover:text-emerald-400"><KeepTogether>{words}</KeepTogether></Link>
          : <KeepTogether key={index}>{words}</KeepTogether>
      ))}
    </>
  )
}
