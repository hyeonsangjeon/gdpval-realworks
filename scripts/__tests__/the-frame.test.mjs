/**
 * What stands around every page of the dashboard: the words of the window "How to
 * read this", and the one look of all fields. How they work is checked in the
 * browser, by the-frame.browser.mjs.
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const require = createRequire(join(ROOT, 'package.json'))

async function load(path) {
  const { outputFiles: [{ text }] } = await require('esbuild').build({ entryPoints: [join(ROOT, path)], bundle: true, format: 'esm', write: false, logLevel: 'silent' })
  return import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`)
}

const { aboutContent } = await load('src/data/tooltipTexts.ts')
const said = aboutContent.sections.flatMap(({ heading, body = '', words = [] }) => [heading, body, ...words.flat()]).join('\n')

test('the window explains the words that the pages use, and none that they do not', () => {
  const words = new Map(aboutContent.sections.flatMap(({ words: some = [] }) => some))
  for (const word of ['Finished', 'Own score (0 to 10)', 'Grader', 'Judge', 'Judged score (0 to 100)', 'Published average', 'Missing scores as 0']) assert.ok(words.get(word), `${word} is not explained`)
  assert.match(aboutContent.sections.find(({ heading }) => heading === 'A run and its number').body, /only a name/)
  assert.doesNotMatch(said, /QA score|\bdenominator|pass rate/i)
  // The two averages are told apart by what they do with a task without a score.
  assert.match(words.get('Published average'), /left out/)
  assert.match(words.get('Missing scores as 0'), /with 0 for every task/)
  // 23 of the 220 tasks of exp003 are zeros that no judge gave, most of them because our grader found no file of the type it looked for.
  assert.match(words.get('Published average'), /some tasks count as 0 although no judge read them/)
  assert.match(words.get('Grader'), /a finished task counts as 0 or has no judged score/)
  // A finished task says nothing about quality, and the Notes mean more by their success rate. The runs since September have no score of their own.
  assert.match(words.get('Finished'), /does not say whether the answer is good.+Notes.+where a model scored its own answer.+at least 5/)
  assert.match(words.get('Grader'), /our program/)
})

test('the window has no emoji, no long dash and no exclamation mark', () => {
  assert.doesNotMatch(said, /\p{Extended_Pictographic}|\p{Emoji_Presentation}|\u2014|!/u)
})

test('a field has 16 pixel text on a phone, so that Safari does not zoom in, and 14 on a wider screen, whatever stands beside its class', async () => {
  const css = await readFile(join(ROOT, 'src', 'index.css'), 'utf8')
  const config = require('tailwindcss/loadConfig')(join(ROOT, 'tailwind.config.js'))
  const { root } = await require('postcss')([require('tailwindcss')({ ...config, content: [{ raw: '<input class="dash-field">', extension: 'html' }] })]).process(css, { from: undefined })
  const sizes = {}
  root.walkRules('.dash-field', (rule) => rule.walkDecls('font-size', ({ value, important }) => { sizes[rule.parent.type === 'atrule' && rule.parent.name === 'media' ? rule.parent.params : 'phone'] = `${value}${important ? ' holds' : ''}` }))
  // A text-sm beside it would win otherwise, because the small classes come later in the file.
  assert.deepEqual(sizes, { phone: '1rem holds', '(min-width: 768px)': '0.875rem holds' })
})
