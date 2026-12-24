/**
 * In the paragraphs, points and boxes of a note "[[what-the-checker-saw|what
 * the grader was shown]]" is a link to that note, on the words after the bar.
 * It stands in no other text: not in a title, a summary, a source or a chart.
 */
const LINK = /\[\[([a-z0-9-]+)\|([^[\]|]+)\]\]/

export interface ProsePart {
  readonly words: string
  /** The note these words lead to. */
  readonly slug?: string
}

export function proseParts(text: string): ProsePart[] {
  const pieces = text.split(LINK) // text, slug, words, text, slug, words, … text
  return pieces.flatMap((piece, index) => {
    if (index % 3 === 1) return [{ slug: piece, words: pieces[index + 1] }]
    return index % 3 === 0 && piece ? [{ words: piece }] : []
  })
}

/** A text as it is read. */
export const plainWords = (text: string) => proseParts(text).map((part) => part.words).join('')
