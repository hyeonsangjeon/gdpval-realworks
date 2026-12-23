/** What a reader can be in the middle of. */
const BLOCKS = 'h1, h2, h3, h4, p, li, dd, blockquote, figure, [data-evidence-id]'

/** Where the page starts below the header that stays on top. */
const topOfPage = () => document.querySelector('header')?.getBoundingClientRect().bottom ?? 0

/** The first block that the header does not hide. At the very top of a page there is no place to keep. */
function blockInView() {
  if (window.scrollY === 0) return undefined
  const top = topOfPage()
  return [...document.querySelectorAll(BLOCKS)].find((element) => {
    const box = element.getBoundingClientRect()
    return box.height > 0 && box.bottom > top
  })
}

/**
 * Remembers what the reader is looking at, before the words around it change
 * and every block above gets taller or shorter. The function it returns puts
 * the same block back in the same spot. Both languages have the same blocks,
 * and the page keeps their elements, so the block can be held on to directly.
 */
export function markPlace(block: Element | undefined = blockInView()): () => void {
  if (!block) return () => {}
  const top = topOfPage()
  const before = block.getBoundingClientRect()
  // Halfway through a long paragraph is halfway through it in the other language too.
  const partRead = Math.max(0, top - before.top) / before.height
  const gap = Math.max(0, before.top - top)

  return () => {
    if (!block.isConnected) return
    const after = block.getBoundingClientRect()
    const target = topOfPage() + gap - partRead * after.height
    window.scrollTo({ top: window.scrollY + after.top - target, behavior: 'instant' })
  }
}

/** A click that opens its link here, and not in another tab or window. */
export const staysHere = (event: Pick<MouseEvent, 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>) => (
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
)
