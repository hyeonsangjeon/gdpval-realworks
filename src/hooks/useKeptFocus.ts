import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType, type Location } from 'react-router-dom'
import { nameOf } from './useKeptPlace'

/** The link that led on from a place in the history: its address, and which one it was of the links to that address. */
interface Used { href: string; nth: number }
const usedAt = new Map<string, Used>()
/** So long a page may take to draw its title or its list, and to draw them anew once its numbers have come. */
const PATIENCE = 10_000

/** While the code of a page is on its way, the page before it is still there, but hidden. */
const shown = (node: Element) => node.getClientRects().length > 0
const linksTo = (href: string) => [...document.querySelectorAll<HTMLAnchorElement>('a[href]')].filter((link) => link.getAttribute('href') === href)
/** The title of the page. On a tab the first heading is the name of the site, and the title comes after it. */
const titleOfPage = () => document.querySelector<HTMLElement>('h1:not([data-site])') ?? (document.querySelector('h1[data-site]') && document.querySelector<HTMLElement>('main h2'))
const tabOf = ({ search }: Location) => new URLSearchParams(search).get('tab')

/**
 * Where the keyboard and a screen reader go on after a change of page: at the
 * title of the new page, and on the way back at the link that was used, whose
 * fold is opened again. The screen itself does not move. A change of the search
 * part alone, such as a filter, takes the focus from nothing. Only where the
 * link to another tab is gone with its page, the focus would be nowhere, and
 * goes to the title too.
 */
export function useKeptFocus() {
  const location = useLocation()
  const way = useNavigationType()
  const before = useRef<Location | null>(null)
  const clicked = useRef<Element | null>(null)
  /** What has to get the focus, and to keep it while the page is still being drawn. `from` is the element that may lose it. */
  const wanted = useRef<{ link: Used | null; from: Element | null } | null>(null)
  useLayoutEffect(() => {
    const note = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.('a[href]')
      const href = link?.getAttribute('href')
      if (!link || !href) return
      clicked.current = link
      usedAt.set(nameOf(location), { href, nth: linksTo(href).indexOf(link as HTMLAnchorElement) })
    }
    document.addEventListener('click', note, true)
    const stopNoting = () => document.removeEventListener('click', note, true)

    const last = before.current
    before.current = location
    // An old address that leads on to a new one is one step.
    if (last && last !== location && way !== 'REPLACE') {
      const elsewhere = last.pathname !== location.pathname
      if (elsewhere || tabOf(last) !== tabOf(location)) wanted.current = { link: way === 'POP' ? usedAt.get(nameOf(location)) ?? null : null, from: elsewhere ? clicked.current : null }
    }
    if (!wanted.current) return stopNoting

    const settle = () => {
      if (!wanted.current) return
      const { link: used, from } = wanted.current
      const here = document.activeElement
      if (here && here !== document.body && here !== from && shown(here)) { stop(); return }
      const link = used && linksTo(used.href)[used.nth]
      // A fold is closed again when its page is drawn anew. Without the one around the link the page would also be too short for the place where the reader was.
      for (let fold = link?.closest('details'); fold; fold = fold.parentElement?.closest('details')) fold.open = true
      const goal = link && shown(link) ? link : titleOfPage()
      if (!goal || goal === here) return
      if (goal !== link && !goal.hasAttribute('tabindex')) goal.tabIndex = -1
      wanted.current.from = goal
      goal.focus({ preventScroll: true })
    }
    // The page or the reader has put the focus somewhere, such as into the window of a task.
    const moved = ({ target }: FocusEvent) => { if (target !== wanted.current?.from) stop() }
    const drawn = new MutationObserver(settle)
    const rest = () => {
      drawn.disconnect()
      window.clearTimeout(timer)
      document.removeEventListener('focusin', moved)
      document.removeEventListener('pointerdown', stop)
    }
    function stop() { rest(); wanted.current = null }
    const timer = window.setTimeout(stop, PATIENCE)
    drawn.observe(document.body, { childList: true, subtree: true })
    document.addEventListener('focusin', moved)
    document.addEventListener('pointerdown', stop)
    settle()
    return () => { rest(); stopNoting() }
  }, [location, way])
}
