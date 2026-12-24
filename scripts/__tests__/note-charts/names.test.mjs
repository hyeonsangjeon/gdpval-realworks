// The other tests of this folder count the numbers. This one holds the names: a chart that calls the passed runs
// "did not pass", or May August, counts the same.
import assert from 'node:assert/strict'
import test from 'node:test'

import { importSource } from '../note-text.mjs'

const { chartSets, draw } = await importSource('scripts/__tests__/fixtures/note-charts-entry.tsx')
const view = (id) => Object.values(chartSets).flat().find((chart) => chart.id === id).view('en')
const rows = (id) => view(id).table.rows.map((row) => row.map(String).join(' | '))
/** What each colour of a drawing is called. */
const keys = (id) => view(id).legend.filter(({ role }) => role).map(({ role, name }) => `${role}: ${name}`)
/** These words stand in the drawing one below the other: a heading, and a row under it. */
const downThe = (id, ...words) => {
  const drawing = draw(view(id).layout(712).draw())
  const heights = words.map((word) => { const at = drawing.indexOf(`>${word}`); assert.ok(at > 0, `${id} does not say "${word}"`); return Number(drawing.slice(drawing.lastIndexOf('<text', at), at).match(/ y="([\d.]+)"/)[1]) })
  assert.ok(heights.every((height, index) => !index || height > heights[index - 1]), `${id}: ${words.join(', ')} stand at ${heights}`)
}

test('a name stands beside its own number', () => {
  assert.deepEqual(rows('seen-pages-of-every-file'), ['PDF | 82 | 526 | 31 | 82 | 23', 'Excel | 55 | 576 | 90 | 55 | 8', 'Word | 33 | 188 | 33 | 33 | 9', 'PowerPoint | 15 | 142 | 19 | 15 | 1'])
  assert.deepEqual(rows('agent-where-to-stop'), ['Passed | 44 | 1 | $1.53', 'Did not pass | 65 | 2 | $6.70', 'Never graded | 8 | 6 | $95.58'])
  assert.equal(rows('agent-same-task-other-runs')[0], 'Break a cipher | $0.22 · $0.28 | $5.57 | $24.59')
  assert.deepEqual(view('judge-page-questions').table.rows.map((row) => `${row[0]}: ${row.at(-1)}`), [
    'Battery proposal, 2–3 pages: 3 pages', 'Mail about a faulty part, up to 1 page: 1 page', 'Applicant form, 1–2 pages: 1 page', 'Sourcing workflow, 2–3 pages: 4 pages', 'Stage plot, landscape: Landscape', 'Negotiation strategy, 2–3 pages: 3 pages',
    'Coding rules, up to 6 pages: 5 pages', 'Scan of research papers, 1 page: 2 pages', 'Rules on absence, up to 1 page: 1 page', 'Budget briefing note, 1 page: 1 page', 'Report on other suppliers, 2–3 pages: 4 pages', 'Suspicious activity report, up to 4 pages: 4 pages',
  ])
})

test('a colour and a heading have the name of what they stand for', () => {
  assert.deepEqual(keys('judge-owner-twenty'), ['none: AI grader, May', 'c: AI grader, August', 'ink: Owner, June'])
  assert.deepEqual(keys('judge-how-large-a-gap'), ['ink: Work done again', 'a: Only graded again'])
  assert.deepEqual(keys('serving-line-at-the-door'), ['a: Original size', 'b: Compressed copy'])
  downThe('seen-how-far-a-mark-could-move', 'With items that earned points unseen', 'Work-time slides', 'With items that got 0 for something not shown', 'Rental damage')
  downThe('judge-word-file-set-aside', '9 gradings that read both files', 'exp003, 85', '5 gradings that read only the PDF', 'exp051, 56')
})

test('nothing in a drawing hides a mark, a word or whose name it is', () => {
  const drawing = (id, width) => draw(view(id).layout(width).draw())
  const place = (markup, word) => Object.fromEntries([...markup.match(new RegExp(`<text([^>]*)>${word}<`))[1].matchAll(/ (x|y|text-anchor)="([^"]*)"/g)].map(([, key, value]) => [key, Number(value) || value]))
  // The owner's score is one of the two others in three rows: there the diamond goes round the dot.
  assert.equal(drawing('judge-owner-twenty', 343).match(/l9\.5 9\.5l-9\.5 9\.5/g)?.length, 3)
  // On paper no pattern runs through the words in the cells.
  assert.doesNotMatch(drawing('judge-page-questions', 712), /<path(?=[^>]*chart-hatch)[^>]* d="M/)
  // On the smallest phone gpt-oss-120b stands right of GPT-5.4-mini, so that name goes above its dot.
  const price = drawing('serving-price-and-answers', 288)
  assert.ok(place(price, 'gpt-oss-120b').y - place(price, 'GPT-5.4-mini').y > 10)
  // The line falls from 542 to 110, and the number stands beside it.
  assert.equal(place(drawing('serving-same-questions-again', 343), '110')['text-anchor'], 'start')
})
