import { useEffect, useState } from 'react'
import { isNoteSlug, type NoteSlug } from '../data/journalLinks'
import { reloadOnce } from '../lib/reloadOnce'
import type { NotePage } from './article'
import { notePages } from './pages'

/** A note that was open before is there at once, or Back would find a page too short for the place the reader left. */
const opened = new Map<NoteSlug, NotePage>()

/** What the page of one note fetches: null until it is there, 'missing' if it did not come. */
export function useNotePage(slug: string | undefined): NotePage | 'missing' | null {
  const [page, setPage] = useState<NotePage | 'missing' | null>(() => (isNoteSlug(slug) && opened.get(slug)) || null)
  useEffect(() => {
    let wanted = true
    if (isNoteSlug(slug)) notePages[slug]().then((ready) => { opened.set(slug, ready); if (wanted) setPage(ready) }, () => { if (wanted && !reloadOnce()) setPage('missing') })
    return () => { wanted = false }
  }, [slug])
  return page
}
