import { max, sum } from 'd3-array'
import { PHONE, paint, say, type ChartView } from '../view'
import { legendOf } from './looks'
import { Lines, STRONG, TEXT, TICK, px, spread, wrap, type MarkText, type Part, type TextLine } from './parts'

/*
 * Texts as small pages, side by side: one bar for each word, as wide as the
 * word has letters, in reading order and with the paragraphs of the text. So a
 * reader sees how long each text is and where in it something stands. Only the
 * lengths of the words come here, never the words.
 *
 *   textPages({
 *     pages: [{ name: 'Short', note: '108 words', paragraphs: [0, 1, 19] }, { name: 'Long', … }, …],
 *     paragraphs: [{ part: 0, words: [2, 3, 4, …], name: 'Make the actual files' }, …],
 *     parts: [{ role: 'context-strong', name: 'Also in the short text' }, …],
 *     named: [{ spans: [[4, 4]], name: 'Make PDFs with LibreOffice', strong: true }, …], changed: { page: 2, paragraph: 20, name: 'The step we changed' },
 *     mark: { value: '{words} words', name: '{page} · {paragraph}' }, table: { head: […], rows: [[…], …] },
 *   })
 *
 * - `pages[].paragraphs` are places in `paragraphs`, so that a paragraph that
 *   stands in two texts is the same one: with one in hand, the other is framed too.
 * - `named` names pieces of the second page, by the first and the last paragraph
 *   of each span. The name stands beside the last span, in the space the first
 *   page leaves under it, so the first text has to be the short one.
 * - `changed` puts a frame around one paragraph and a key to it in the legend.
 * - Keys: left and right go to the same paragraph of the next page, up and down
 *   through the paragraphs of one page.
 */
export function textPages({ pages, paragraphs, parts, named, changed, mark, table }: {
  pages: readonly { name: string; note: string; paragraphs: readonly number[] }[]
  /** `part` is its place in `parts`, `words` the letters of each word. */
  paragraphs: readonly { part: number; words: readonly number[]; name: string }[]
  parts: readonly Part[]
  named: readonly { spans: readonly (readonly [number, number])[]; name: string; strong?: boolean }[]
  changed?: { page: number; paragraph: number; name: string }
  /** {words} {page} {paragraph} */
  mark: MarkText
  /** The words of each part: its numbers add up to all the words of all pages. */
  table: ChartView['table']
}): ChartView {
  const wordsOf = (page: number) => sum(pages[page].paragraphs, (index) => paragraphs[index].words.length)
  return {
    legend: [...legendOf(parts), ...(changed ? [{ name: changed.name, look: 'outline' as const }] : [])],
    total: sum(pages, (_, page) => wordsOf(page)),
    table,
    layout: (width) => {
      const phone = width < PHONE
      const gap = phone ? 14 : 34
      // The last column keeps clear of the edge, so that a frame around a paragraph is whole.
      const column = (width - gap * (pages.length - 1) - (changed ? 4 : 0)) / pages.length
      const inLine = phone ? 74 : 100
      const letter = column / inLine
      const [pitch, tall, between] = phone ? [4.2, 2.6, 3.2] : [6.4, 4, 4]
      const lefts = pages.map((_, page) => page * (column + gap))
      const notes = pages.map((page) => wrap(page.note, column + (phone ? 6 : 0), TEXT))
      const names = pages.map((page) => wrap(page.name, column + (phone ? 6 : 0), STRONG))
      const nameTall = (max(names, (lines) => lines.length) ?? 1) * 15
      const top = nameTall + (max(notes, (lines) => lines.length) ?? 1) * 15 + 8

      /** Each paragraph set in lines: no word leaves the column, and one that does not fit begins the next line. */
      const set = pages.map((page, p) => {
        let y = top
        return page.paragraphs.map((index) => {
          let [at, line] = [0, 0]
          const from = y
          const words = paragraphs[index].words.map((letters) => {
            if (at > 0 && at + letters > inLine) { at = 0; line += 1 }
            const word = { x: lefts[p] + at * letter, y: y + line * pitch, w: Math.min(letters * letter, column) }
            at += letters + 1
            return word
          })
          const foot = y + line * pitch + tall
          y = foot + (pitch - tall) + between
          return { index, page: p, words, y: from, foot, right: max(words, (word) => word.x + word.w) ?? lefts[p] }
        })
      })
      const foot = max(set.flat(), (paragraph) => paragraph.foot) ?? top

      // The names of the pieces of the second page, in the room under the first one.
      const spine = lefts[1] - (phone ? 4 : 9)
      const edge = spine - (phone ? 4 : 12)
      const own = named.map(({ spans, name, strong }) => {
        const lines = spans.map(([from, to]) => ({ y0: set[1][from].y, y1: set[1][to].foot }))
        const last = lines[lines.length - 1]
        const className = strong ? (phone ? STRONG.replace('12px', '11px') : STRONG) : phone ? TICK : TEXT
        return { spans: lines, ...last, at: (last.y0 + last.y1) / 2, lines: wrap(name, Math.min(edge, column), className, true), className, role: strong ? parts[paragraphs[pages[1].paragraphs[spans[0][0]]].part].role : null }
      })
      const lead = phone ? 13 : 15
      const under = (max(set[0], (paragraph) => paragraph.foot) ?? top) + (phone ? 8 : 12)
      const middles = spread(own.map((one) => ({ at: one.at, size: one.lines.length * lead + (phone ? 5 : 8) })), under, foot + 6)
      const texts: TextLine[] = [
        ...pages.flatMap((_, p) => [
          ...names[p].map((text, line) => ({ x: lefts[p], y: 12 + (nameTall / 15 - names[p].length + line) * 15, text, className: STRONG })),
          ...notes[p].map((text, line) => ({ x: lefts[p], y: nameTall + 12 + line * 15, text, className: TEXT })),
        ]),
        ...own.flatMap((one, index) => one.lines.map((text, line) => ({ x: edge, y: middles[index] + 4 + (line - (one.lines.length - 1) / 2) * lead, text, className: one.className, anchor: 'end' as const }))),
      ]
      const frame = changed && set[changed.page].find((paragraph) => paragraph.index === changed.paragraph)

      return {
        height: Math.ceil(foot + 6),
        marks: set.flatMap((page) => page.map(({ index, page: p, y, foot: end }) => {
          const { name, words } = paragraphs[index]
          const slots = { words: words.length, page: pages[p].name, paragraph: name }
          // A paragraph that stands in two pages is one row, so that the keys lead from one to the other.
          const row = pages[1].paragraphs.includes(index) ? pages[1].paragraphs.indexOf(index) : pages[p].paragraphs.indexOf(index)
          return { x: lefts[p], y: y - 1, w: column, h: end - y + 2, row, same: row, value: say(mark.value, slots), name: say(mark.name, slots) }
        })).sort((a, b) => a.row - b.row || a.x - b.x),
        draw: () => (
          <>
            {set.map((page, p) => (
              <g key={p}>
                {page.map(({ index, words }) => (
                  <path
                    key={index}
                    data-count={words.length}
                    fill={paint(parts[paragraphs[index].part].role)}
                    d={words.map(({ x, y, w }) => `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}v${tall}h${(-w).toFixed(1)}z`).join('')}
                  />
                ))}
              </g>
            ))}
            {/* The side line of each named piece, and a short way from it to its name. */}
            {own.map(({ spans, role }, index) => (
              <path
                key={index}
                fill="none"
                strokeWidth={role ? 2.5 : 1.25}
                {...(role ? { stroke: paint(role) } : { className: 'stroke-dash-text-secondary' })}
                d={spans.map(({ y0, y1 }) => `M${px(spine)} ${px(y0)}V${px(y1)}`).join('')}
              />
            ))}
            {!phone && own.map(({ y0, y1, role }, index) => {
              const at = Math.max(y0 + 1, Math.min(y1 - 1, middles[index]))
              return <path key={index} fill="none" strokeWidth="1" className="stroke-dash-text-secondary" d={`M${px(spine - (role ? 1 : 0))} ${px(at)}L${px(edge + 4)} ${px(middles[index])}`} />
            })}
            {frame && changed && <rect x={px(lefts[changed.page] - 3.5)} y={px(frame.y - between + 1)} width={px(column + 7)} height={px(frame.foot - frame.y + 2 * between - 2)} rx="2" fill="none" strokeWidth="1.25" className="stroke-dash-heading" />}
            <Lines lines={texts} />
          </>
        ),
      }
    },
  }
}
