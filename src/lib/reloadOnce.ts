/**
 * A deployment removes the files of the one before it. A page that was opened
 * earlier and now asks for one of them, such as the text of a note, is loaded
 * again and gets the new ones. Once in ten minutes: if the file does not come
 * after that either, the fault is another one, and the page says that it could
 * not load. Without a network nothing is loaded again: the browser's own error
 * page would take the place of the one that is open. The scene behind the
 * blocks of the list does not ask for this, because it has a flat twin.
 */
const KEY = 'reloaded-for-a-missing-file'
const PAUSE = 10 * 60 * 1000

/** True if the page is being loaded again. Then there is nothing to say about the file. */
export function reloadOnce(): boolean {
  if (!navigator.onLine) return false
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < PAUSE) return false
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    return false // A browser that keeps nothing would reload for ever.
  }
  window.location.reload()
  return true
}

/** For the pages that are fetched when they are opened. */
export const orReload = <Module>(fetched: Promise<Module>): Promise<Module> => fetched.catch((error) => {
  if (!reloadOnce()) throw error
  return new Promise<never>(() => {}) // Nothing more is said until the page is there again.
})
