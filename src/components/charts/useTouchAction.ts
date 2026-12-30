import { useSyncExternalStore } from 'react'

const subscribe = (changed: () => void) => {
  window.visualViewport?.addEventListener('resize', changed)
  return () => window.visualViewport?.removeEventListener('resize', changed)
}
const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01

/**
 * What a finger on a drawing does for the browser: it scrolls up and down, and
 * two of them zoom. Sideways it goes from mark to mark. On a page that is
 * zoomed in it moves the page in every direction, or the rest of the drawing
 * would be out of reach.
 */
export const useTouchAction = () => (useSyncExternalStore(subscribe, zoomed, () => false) ? 'auto' : 'pan-y pinch-zoom')
