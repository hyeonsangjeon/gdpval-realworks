import { useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/** How far down a reader was, by the key of the place in the history. */
const places = new Map<string, number>()
/** So long a list may take to be drawn. After that the reader stays where they are. */
const PATIENCE = 10_000
/** A page that has not grown for so long is complete. */
const CALM = 400
const TOUCHED = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const

/**
 * A page starts at its top, and the way back leads to where the reader left it.
 * A list is short until its file has come, so on the way back this waits until
 * the page is long enough again, and holds the place while the parts above it
 * still grow, until the reader moves on their own. A step in the history that
 * only opens something on the same page has `stays` in its state.
 */
export function useKeptPlace() {
  const { key, state } = useLocation()
  const moved = useNavigationType()
  const stays = (state as { stays?: boolean } | null)?.stays === true
  useLayoutEffect(() => {
    let to = moved === 'POP' ? places.get(key) ?? null : null
    if (moved === 'PUSH' && !stays) window.scrollTo({ top: 0, behavior: 'instant' })
    const keep = () => { if (to === null) places.set(key, window.scrollY) }
    const stop = () => { to = null }
    let calm = 0
    const back = () => {
      if (to === null || document.documentElement.scrollHeight - window.innerHeight < to) return
      window.scrollTo({ top: to, behavior: 'instant' })
      window.clearTimeout(calm)
      calm = window.setTimeout(stop, CALM)
    }
    const longer = new ResizeObserver(back)
    longer.observe(document.body)
    const timer = window.setTimeout(stop, PATIENCE)
    window.addEventListener('scroll', keep, { passive: true })
    TOUCHED.forEach((name) => window.addEventListener(name, stop, { passive: true }))
    return () => {
      longer.disconnect()
      window.clearTimeout(timer)
      window.clearTimeout(calm)
      window.removeEventListener('scroll', keep)
      TOUCHED.forEach((name) => window.removeEventListener(name, stop))
    }
  }, [key, moved, stays])
}
