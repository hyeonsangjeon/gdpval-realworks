// Every chart of the Field Notes, checked without a browser: that its numbers
// are the ones the build makes now, that both languages say the same, and that
// it can be drawn at the width of a phone and of a desktop. A chart is checked
// by being in the set of its note: nobody has to add it here.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

import { CHART_SETS, ROOT, buildCharts } from '../aggregate-note-charts.mjs'
import { printCharts } from '../note-charts/output.mjs'
import { loadSources } from '../note-charts/sources.mjs'
import { NOTE_SLUGS, importSource, loadNotes, numberGaps, readRepoFile } from './note-text.mjs'

const LANGUAGES = ['ko', 'en']
/** The column of an article on the smallest phone, on a common one and on a desktop. */
const WIDTHS = [288, 343, 712]
const page = importSource('scripts/__tests__/fixtures/note-charts-entry.tsx')

/** Every chart that hangs in a note, and the two flat maps of the list page. */
async function everyChart() {
  const { chartSets, everyTask } = await page
  const inNotes = Object.entries(chartSets).flatMap(([slug, charts]) => charts.map((chart) => ({ slug, ...chart, views: (language) => ({ '': chart.view(language) }) })))
  return [...inNotes, { slug: 'list', id: everyTask.id, sources: everyTask.sources, words: everyTask.words, views: (language) => { const { run, task } = everyTask.flat(language); return { run, task } } }]
}

/** The texts of one chart in pairs, with the place each stands in. */
const pairsOf = ({ id, words }) => Object.entries(words.ko).flatMap(([key, korean]) => (typeof korean === 'string'
  ? [{ place: `${id}.${key}`, korean, english: words.en[key] }]
  : Object.entries(korean).map(([name, text]) => ({ place: `${id}.${key}.${name}`, korean: text, english: words.en[key][name] }))))

/** A number above ten in words. The compiler stops digits, and this stops the way round it. */
const SPELLED = /(?:스물|서른|마흔|쉰|예순|일흔|여든|아흔|열(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉)) ?(?:개|번|명|곳|건|줄|칸|쪽|장|분|초|점|포인트)?|\b(?:eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|hundred|thousand)\b/i

const numbersOf = (text) => (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((digits) => digits.replace(/,/g, '')).sort()

test('the charts show what the build makes of the published files now, and make it the same way twice', async () => {
  const [first, second] = [await loadSources(ROOT), await loadSources(ROOT)]
  for (const set of CHART_SETS) {
    const text = await buildCharts(set, first)
    assert.equal(await buildCharts(set, second), text, `${set}: two builds differ`)
    assert.equal(await readRepoFile(`src/generated/note-charts/${set}.json`), text, `${set}: the page was given other numbers. Run node scripts/aggregate-note-charts.mjs`)
  }
})

test('nothing but numbers, codes and dates can leave the build', () => {
  const good = { numbers: { total: 220, day: '2026-05-17', run: 'exp013', model: 'gpt-5.4', rate: '6.0' }, data: { rows: [['0112fc9b', 1.5, null, true]] }, sources: ['report:exp013'] }
  assert.match(printCharts('demo', { 'demo-chart': good }), /^\{\n"demo-chart": \{.*\}\n\}\n$/)
  for (const [name, change] of [
    ['a file name', (chart) => { chart.data.rows[0][0] = 'Q3 payroll.xlsx' }],
    ['an error text', (chart) => { chart.data.rows[0][0] = "KeyError: 'Region'" }],
    ['a path', (chart) => { chart.data.rows[0][0] = '/work/solution.py' }],
    ['an address', (chart) => { chart.data.rows[0][0] = 'https://example.com' }],
    ['Korean', (chart) => { chart.numbers.run = '성공' }],
    ['a price', (chart) => { chart.numbers.cost = '$31.35' }],
    ['NaN', (chart) => { chart.data.rows[0][1] = Number.NaN }],
    ['a number that is not rounded', (chart) => { chart.data.rows[0][1] = 1 / 3 }],
    ['a missing number', (chart) => { chart.numbers.total = undefined }],
    ['no source', (chart) => { chart.sources = [] }],
    ['a key of its own', (chart) => { chart.comment = 'x' }],
  ]) {
    const bad = structuredClone(good)
    change(bad)
    assert.throws(() => printCharts('demo', { 'demo-chart': bad }), undefined, name)
  }
  assert.throws(() => printCharts('demo', { Demo: good }), /no chart id/)
})

test('a chart builder cannot open a file: it asks for a run, and the run is written down as its source', async () => {
  for (const set of CHART_SETS) {
    const source = await readRepoFile(`scripts/note-charts/${set}.mjs`)
    const imported = [...source.matchAll(/^import .* from '([^']+)'/gm)].map(([, from]) => from)
    for (const from of imported) assert.ok(/^(?:\.\/sources\.mjs|d3-\w+)$/.test(from), `${set} imports ${from}`)
    assert.doesNotMatch(source, /Math\.random|Date\.now|new Date|process\.|fetch\(|import\(/, `${set} could give another number tomorrow`)
  }
})

test('every chart is told whole in both languages, with the same numbers', async () => {
  for (const chart of await everyChart()) {
    const { slug, id, words } = chart
    for (const { place, korean, english } of pairsOf(chart)) {
      const at = `${slug}/${place}`
      assert.ok(korean.trim() && english.trim(), `${at} is empty`)
      assert.doesNotMatch(`${korean} ${english}`, /undefined|NaN|\[object|TODO/, at)
      assert.doesNotMatch(english, /[\uAC00-\uD7A3]/, at)
      assert.doesNotMatch(`${korean} | ${english}`, SPELLED, `${at}: a number in words`)
      if (!/\.marks\./.test(place)) {
        assert.doesNotMatch(`${korean} ${english}`, /[{}]/, `${at} still has a slot`)
        assert.deepEqual(numberGaps(korean, english), { onlyKorean: [], onlyEnglish: [] }, at)
      }
    }
    // Short enough to be read before the picture is looked at.
    assert.ok([...words.ko.title].length <= 30 && words.en.title.length <= 72, `${id}: a long title: ${words.ko.title} / ${words.en.title}`)
    assert.doesNotMatch(`${words.ko.title}|${words.en.title}|`, /[.!]\|/, `${id}: a title is no sentence with a full stop`)
    const sentences = (text) => text.match(/[다까요]\.(?=\s|$)/g)?.length ?? 0
    assert.ok(sentences(words.ko.description) >= 1 && sentences(words.ko.description) <= 2, `${id}: the description is one or two sentences`)
    assert.ok(sentences(words.ko.caption) >= 1 && sentences(words.ko.caption) <= 5, `${id}: the caption says what the chart does not`)
    assert.ok(numbersOf(words.ko.alt).length > 0, `${id}: the text for a reader who cannot see the chart has no number`)
    const everything = JSON.stringify(words.ko).replace(/\{\w+\}/g, '')
    for (const jargon of ['태스크', '완료율', '불변식', '표면', '경계', '계약', '병목', '관측', '배분', 'baseline', 'runner', 'relay', 'latency', 'sector', 'qa_failed', '—', '!']) assert.ok(!everything.includes(jargon), `${id} says "${jargon}"`)
  }
})

test('every chart can be drawn on a phone and on a desktop, and its table has the same numbers', async () => {
  const { draw } = await page
  const charts = await everyChart()
  assert.ok(charts.length > 0)
  for (const { slug, id, views } of charts) {
    const shapes = {}
    for (const language of LANGUAGES) for (const [name, view] of Object.entries(views(language))) for (const width of WIDTHS) {
      const at = `${slug}/${id}${name && ` (${name})`} in ${language} at ${width}`
      const { height, marks, draw: drawing } = view.layout(width)
      const markup = draw(drawing())
      assert.ok(Number.isFinite(height) && height > 40 && height < 900, `${at}: ${height} high`)
      assert.doesNotMatch(markup, /NaN|undefined|Infinity|\[object/, at)
      assert.doesNotMatch(markup, /="#[0-9a-f]{3,8}"|rgb\(|hsl\(/i, `${at}: a colour that has no meaning`)
      assert.ok(marks.length > 0, `${at}: nothing to point at`)
      for (const mark of marks) {
        const [right, bottom] = [mark.x + (mark.w ?? 0), mark.y + (mark.h ?? 0)]
        assert.ok(mark.x >= -1 && right <= width + 1 && mark.y >= -1 && bottom <= height + 1, `${at}: a mark leaves the drawing: ${JSON.stringify(mark)}`)
        assert.ok(mark.value.trim() && mark.name.trim() && !/[{}]|undefined|NaN/.test(mark.value + mark.name), `${at}: ${mark.value} / ${mark.name}`)
      }
      // Whatever counts tasks counts the same number of them in the drawing and in the table.
      const drawn = [...markup.matchAll(/data-count="(\d+)"/g)].reduce((sum, [, count]) => sum + Number(count), 0)
      if (view.total !== undefined) {
        assert.equal(drawn, view.total, `${at}: drawn`)
        assert.equal(view.table.rows.flatMap((row) => row.slice(1)).filter((cell) => typeof cell === 'number').reduce((sum, cell) => sum + cell, 0), view.total, `${at}: in the table`)
      }
      assert.ok(view.table.rows.length > 0 && view.table.rows.every((row) => row.length === view.table.head.length), `${at}: a table row that does not fit its head`)
      assert.ok(view.table.head.every((cell) => String(cell).trim()), `${at}: a table column without a name`)
      const shape = JSON.stringify([marks.length, view.table.rows.length, marks.map((mark) => numbersOf(mark.value)), (markup.match(/<(?:rect|path|circle|line)/g) ?? []).length])
      shapes[`${name}${width}`] ??= shape
      assert.equal(shape, shapes[`${name}${width}`], `${at}: not the same picture as in the other language`)
    }
  }
})

test('every chart hangs after a paragraph that is there, and no two in one place', async () => {
  const [{ chartSets }, { wholeNote }] = await Promise.all([page, loadNotes()])
  for (const [note, slug] of Object.entries(NOTE_SLUGS)) {
    const sections = wholeNote(note, 'ko').sections
    const places = chartSets[slug].map(({ id, at }) => {
      if (at === 'top') return at
      const section = sections[at.section - 1]
      assert.ok(section && at.after >= 1 && at.after <= section.paragraphs.length, `${id}: there is no paragraph ${at.after} in section ${at.section} of ${slug}`)
      return `${at.section}.${at.after}`
    })
    assert.equal(new Set(places).size, places.length, `${slug}: two charts in one place, with no text between them: ${places}`)
  }
})

test('the files that build the charts hold no words and no colours of their own', async () => {
  /** What a file of `src/notes/charts` may write in quotes: a code of ours, a sign that is the same in every language, nothing. */
  const isCode = (text) => /^[a-z][\w-]*$/.test(text) || ['', '%', '–', '|'].includes(text)
  const typed = (source) => {
    const file = ts.createSourceFile('set.ts', source, ts.ScriptTarget.ES2020, true, ts.ScriptKind.TS)
    const found = []
    const visit = (node) => {
      if (ts.isImportDeclaration(node) || ts.isTypeNode(node)) return
      const isKey = ts.isPropertyAssignment(node.parent ?? file) && node.parent.name === node
      if (!isKey && (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && !isCode(node.text)) found.push(node.text)
      ts.forEachChild(node, visit)
    }
    visit(file)
    return found
  }
  assert.deepEqual(typed("const a = { role: 'failed', unit: '%', name: 'GPT-5.4', 'honest-grid': `up to ${n}` }"), ['GPT-5.4', 'up to '])
  for (const slug of Object.values(NOTE_SLUGS)) assert.deepEqual(typed(await readRepoFile(`src/notes/charts/${slug}.ts`)), [], slug)
  const parts = (await readdir(new URL('../../src/components/notes/charts/', import.meta.url), { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
  assert.ok(parts.length > 12)
  for (const { name, parentPath } of parts) {
    const source = await readFile(`${parentPath}/${name}`, 'utf8')
    if (name !== 'blockScene.ts') assert.doesNotMatch(source.replace(/<pattern[\s\S]*?<\/pattern>/g, ''), /#[0-9a-f]{6}\b|rgb\(|hsl\(/i, name)
    assert.equal(/from 'three'/.test(source), name === 'blockScene.ts', `${name}: three.js belongs in one file`)
  }
})

/** One mark for each pair of texts, kept in one file for each note, so that two people at two notes never meet in one. */
test('every text of a chart has been read next to its twin since either of them changed', async () => {
  const markOf = ({ korean, english }) => createHash('sha256').update(`${korean}\n${english}`).digest('hex').slice(0, 10)
  const all = await everyChart()
  for (const slug of new Set(all.map((chart) => chart.slug))) {
    const charts = all.filter((chart) => chart.slug === slug)
    const path = `scripts/__tests__/fixtures/note-charts-read/${slug}.json`
    const pairs = charts.flatMap(pairsOf)
    if (process.env.READ_SIDE_BY_SIDE === slug) await writeFile(new URL(`../../${path}`, import.meta.url), `${JSON.stringify(Object.fromEntries(pairs.map((pair) => [pair.place, markOf(pair)])), null, 1)}\n`)
    const marks = JSON.parse(await readRepoFile(path))
    const how = `Read these texts next to each other, correct what differs, then:\nREAD_SIDE_BY_SIDE=${slug} node --test scripts/__tests__/note-charts.test.mjs`
    assert.deepEqual(pairs.filter((pair) => marks[pair.place] !== markOf(pair)), [], how)
    assert.deepEqual(Object.keys(marks).filter((place) => !pairs.some((pair) => pair.place === place)), [], how)
  }
})
