/** Choices made since the page was loaded, for a browser that does not keep them. */
const thisVisit = new Map<string, string>()

/** What was chosen since the page was loaded, or null. */
export const storedThisVisit = (key: string) => thisVisit.get(key) ?? null

/**
 * What this browser kept from an earlier visit, or null. When a reader blocks
 * site data, `localStorage` itself throws. That may cost them the memory of a
 * choice, but never the page.
 */
export function readStored(key: string): string | null {
  let kept: string | null = null
  try {
    kept = window.localStorage.getItem(key)
  } catch {
    // Blocked. What was chosen in this visit still counts.
  }
  return kept ?? thisVisit.get(key) ?? null
}

export function writeStored(key: string, value: string): void {
  thisVisit.set(key, value)
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Blocked or full: the choice lasts until the tab is closed.
  }
}
