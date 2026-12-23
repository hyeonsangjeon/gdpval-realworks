import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useNavigationType, type To } from 'react-router-dom'
import {
  LANGUAGE_PARAM,
  browserLanguage,
  chooseLanguage,
  parseLanguage,
  pickedThisVisit,
  rememberLanguage,
  rememberedLanguage,
  type NoteLanguage,
} from './language'
import { markPlace, staysHere } from './place'
import { noteText, type NoteText } from './text'

export const NOTES_NAME = 'RealWorks Field Notes'

interface Notes {
  language: NoteLanguage
  text: NoteText
  /** A link to another page of the notes. It carries the language on when the address names one. */
  linkTo: (pathname: string, params?: Record<string, string>) => To
  /** This page, at this place and in this view, in `language`. */
  thisPageIn: (language: NoteLanguage) => To
  /** The reader picked `language` with the switch: keep the choice, and keep their place. */
  pick: (language: NoteLanguage) => void
}

const NotesContext = createContext<Notes | null>(null)

export function useNotes(): Notes {
  const notes = useContext(NotesContext)
  if (!notes) throw new Error('useNotes is only for pages inside NotesProvider')
  return notes
}

export function NotesProvider({ children }: { children: ReactNode }) {
  const { pathname, search, hash, key } = useLocation()
  const navigate = useNavigate()
  // 'POP' is Back, Forward, a jump inside the page and the first load, and on the first load nothing is picked yet.
  const pickedSince = useNavigationType() === 'POP' ? pickedThisVisit() : null
  const [remembered, setRemembered] = useState(rememberedLanguage)
  const params = new URLSearchParams(search)
  const address = params.get(LANGUAGE_PARAM)
  const language = chooseLanguage({ pickedSince, address, remembered, browser: browserLanguage() })

  const backToPlace = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    backToPlace.current?.()
    backToPlace.current = null
  }, [language])

  useReturnToPlace(key, language)

  const notes: Notes = {
    language,
    text: noteText[language],
    linkTo: (to, view = {}) => {
      const next = new URLSearchParams(view)
      if (parseLanguage(address)) next.set(LANGUAGE_PARAM, language)
      return { pathname: to, search: next.toString() }
    },
    thisPageIn: (next) => {
      const nextParams = new URLSearchParams(params)
      nextParams.set(LANGUAGE_PARAM, next)
      return { pathname, search: nextParams.toString(), hash }
    },
    pick: (next) => {
      rememberLanguage(next)
      setRemembered(next)
      if (next !== language) backToPlace.current = markPlace()
    },
  }

  // Back to an address from before the last pick: it now says the language the page is in.
  const named = parseLanguage(address)
  useEffect(() => {
    if (named && named !== language) navigate(notes.thisPageIn(language), { replace: true })
  })

  return <NotesContext.Provider value={notes}>{children}</NotesContext.Provider>
}

/**
 * From a paragraph to its source, a switch there, and Back. The browser goes
 * back to where the paragraph was in pixels, and in the other language that is
 * somewhere else. So a link inside the page is remembered with the entry of the
 * history it was followed from, and is put back where the reader left it.
 */
function useReturnToPlace(entry: string, language: NoteLanguage) {
  const followed = useRef(new Map<string, { language: NoteLanguage; backToLink: () => void }>())

  useEffect(() => {
    const follow = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null
      if (link && staysHere(event)) followed.current.set(entry, { language, backToLink: markPlace(link) })
    }
    document.addEventListener('click', follow, true)
    return () => document.removeEventListener('click', follow, true)
  }, [entry, language])

  useEffect(() => {
    const left = followed.current.get(entry)
    if (!left || left.language === language) return
    followed.current.delete(entry)
    requestAnimationFrame(left.backToLink) // After the browser's own scrolling.
  }, [entry, language])
}

/** Names the browser tab and the language of the page while a note is open. The dashboard's own come back after it. */
export function useNoteTitle(title: string) {
  const { language } = useNotes()

  useEffect(() => {
    const page = document.documentElement
    const dashboard = { title: document.title, lang: page.lang }
    return () => {
      document.title = dashboard.title
      page.lang = dashboard.lang
    }
  }, [])

  useEffect(() => {
    document.title = `${title} | ${NOTES_NAME}`
    document.documentElement.lang = language
  }, [language, title])
}
