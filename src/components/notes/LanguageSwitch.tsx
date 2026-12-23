import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { NOTE_LANGUAGES, languageNames } from '../../notes/language'
import { useNotes } from '../../notes/NotesProvider'
import { staysHere } from '../../notes/place'

/**
 * 한국어 | English. Two links, because each language of a page has its own
 * address: they can be copied, opened in a new tab and reached with Tab. The
 * one the page is in is marked.
 */
export default function LanguageSwitch({ className = '' }: { className?: string }) {
  const { language, text, thisPageIn, pick } = useNotes()
  return (
    <nav aria-label={text.page.language} className={`flex items-center text-xs whitespace-nowrap ${className}`}>
      {NOTE_LANGUAGES.map((option, index) => (
        <Fragment key={option}>
          {index > 0 && <span aria-hidden="true" className="px-1.5 text-dash-text-faint">|</span>}
          <Link
            to={thisPageIn(option)}
            replace
            lang={option}
            hrefLang={option}
            aria-current={option === language ? 'true' : undefined}
            onClick={(event) => { if (staysHere(event)) pick(option) }}
            className={`inline-flex min-h-6 items-center rounded-sm sm:min-h-9 ${option === language
              ? 'font-semibold text-dash-heading'
              : 'text-dash-text-secondary hover:text-dash-heading hover:underline underline-offset-4'}`}
          >
            {languageNames[option]}
          </Link>
        </Fragment>
      ))}
    </nav>
  )
}
