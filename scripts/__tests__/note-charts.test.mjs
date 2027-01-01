// Every chart of the Field Notes, checked without a browser: that its numbers
// are the ones the build makes now, that both languages say the same, and that
// it can be drawn at the width of a phone and of a desktop. A chart is checked
// by being in the set of its note: nobody has to add it here. Two demo charts
// from fixtures/note-charts-demo.ts go the same way, so that what no note uses
// today is tried as well.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

import { CHART_SETS, ROOT, buildCharts } from '../aggregate-note-charts.mjs'
import { CAUSES } from '../note-charts/causes.mjs'
import { printCharts } from '../note-charts/output.mjs'
import { HEADLINE_GRADES, INDUSTRIES, PASS_MARK, SECOND_GRADES, loadSources } from '../note-charts/sources.mjs'
import { NOTE_SLUGS, importSource, loadNotes, numberGaps, readRepoFile } from './note-text.mjs'

const LANGUAGES = ['ko', 'en']
/** The column of an article on the smallest phone, on a common one and on a desktop, and the room of a chart above the text. */
const WIDTHS = [288, 343, 712, 940]
const page = importSource('scripts/__tests__/fixtures/note-charts-entry.tsx')
const sources = await loadSources(ROOT)

/** Where a control can stand: every option of a few, or the ends, the start and one place between of a scale. */
const choicesOf = (control) => (!control ? [undefined]
  : control.kind === 'pick' ? control.options.map((_, index) => index)
    : [...new Set([control.from, control.start, Math.round((control.from + control.to) / 2), control.to])])

/** Every chart that hangs in a note, on the list page or in the fixture, and the two flat maps of the blocks. `drawings` has one entry for each choice of its control. */
async function everyChart() {
  const { chartSets, listCharts, sameBlocks, demoCharts } = await page
  const sets = { ...chartSets, list: listCharts, demo: demoCharts }
  const files = Object.fromEntries(await Promise.all(CHART_SETS.map(async (set) => [set, JSON.parse(await buildCharts(set, sources))])))
  const inSets = Object.entries(sets).flatMap(([slug, charts]) => charts.map((chart) => ({
    slug, ...chart, below: files[slug]?.[chart.id].below,
    drawings: (language) => choicesOf(chart.control?.(language)).map((choice) => ({ name: choice === undefined ? '' : ` with choice ${choice}`, view: chart.view(language, choice) })),
  })))
  const { id, sources: used, words, flat } = sameBlocks
  return [...inSets, { slug: 'blocks', id, sources: used, words, below: files.blocks[id].below, drawings: (language) => { const { run, task } = flat(language); return [{ name: ' by run', view: run }, { name: ' by task', view: task }] } }]
}

/** The texts of one chart in pairs, with the place each stands in. */
const pairsOf = ({ id, words }) => Object.entries(words.ko).flatMap(([key, korean]) => (typeof korean === 'string'
  ? [{ place: `${id}.${key}`, korean, english: words.en[key] }]
  : Object.entries(korean).map(([name, text]) => ({ place: `${id}.${key}.${name}`, korean: text, english: words.en[key][name] }))))

/** A number above ten in words. The compiler stops digits, and this stops the way round it. */
const SPELLED = /(?:스물|서른|마흔|쉰|예순|일흔|여든|아흔|열(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉)) ?(?:개|번|명|곳|건|줄|칸|쪽|장|분|초|점|포인트)?|\b(?:eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|hundred|thousand)\b/i
/** A text may say "the colored squares" but never which colour: a role has another shade in the dark theme, and may get another one. */
const COLOURS = /(?<![가-힣])(?:빨강|빨간|붉은|파랑|파란|푸른|노랑|노란|검은|검정|까만|흰|하얀|주황|분홍|연두)|초록색|초록빛|녹색|갈색|회색|보라색|보랏빛|남색 |하늘색|자주색|\b(?:red|blue|green|yellow|orange|amber|brown|gr[ae]y|black|white|violet|purple|pink|teal|aqua|navy)\b/i
/** Words the notes do not use: jargon, and second names for what already has one. */
const UNWANTED = {
  ko: ['태스크', '완료율', '불변식', '표면', '경계', '계약', '병목', '관측', '배분', 'baseline', 'runner', 'relay', 'latency', 'sector', 'qa_failed', '—', '!', '중앙값', '가운데값', '한가운데 값', '실수', '문제가 생긴', '문제가 생겼'],
  en: ['median', 'latency', 'baseline', 'qa_failed', 'sector', '—', '!'],
}

const numbersOf = (text) => (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((digits) => digits.replace(/,/g, '')).sort()

test('the charts show what the build makes of the published files now, and make it the same way twice', async () => {
  const again = await loadSources(ROOT)
  for (const set of CHART_SETS) {
    const text = await buildCharts(set, sources)
    assert.equal(await buildCharts(set, again), text, `${set}: two builds differ`)
    assert.equal(await readRepoFile(`src/generated/note-charts/${set}.json`), text, `${set}: the page was given other numbers. Run node scripts/aggregate-note-charts.mjs`)
  }
})

test('nothing but numbers, codes and dates can leave the build', () => {
  const good = { numbers: { total: 220, day: '2026-05-17', month: '--05', year: '2026', run: 'exp013', model: 'gpt-5.4', rate: '6.0' }, data: { rows: [['0112fc9b', 1.5, null, true]] }, sources: ['report:exp013'] }
  assert.match(printCharts('demo', { 'demo-chart': good }), /^\{\n"demo-chart": \{.*\}\n\}\n$/)
  assert.match(printCharts('demo', { 'demo-chart': { ...good, below: 'own-score' } }), /"below":"own-score"/)
  // The states of 220 tasks in 23 runs go out as small numbers.
  assert.ok(printCharts('demo', { 'demo-chart': { ...good, data: { cells: Array.from({ length: 23 }, () => Array(220).fill(1)) } } }).length < 12_000)
  for (const [name, change] of [
    ['a file name', (chart) => { chart.data.rows[0][0] = 'Q3 payroll.xlsx' }],
    ['an error text', (chart) => { chart.data.rows[0][0] = "KeyError: 'Region'" }],
    ['a path', (chart) => { chart.data.rows[0][0] = '/work/solution.py' }],
    ['an address', (chart) => { chart.data.rows[0][0] = 'https://example.com' }],
    ['a mail address', (chart) => { chart.data.rows[0][0] = 'someone@example.com' }],
    ['Korean', (chart) => { chart.numbers.run = '성공' }],
    ['a price', (chart) => { chart.numbers.cost = '$1.00' }],
    ['a month that is none', (chart) => { chart.numbers.month = '--13' }],
    ['one letter for each task', (chart) => { chart.data.cells = 'o'.repeat(220) }],
    ['NaN', (chart) => { chart.data.rows[0][1] = Number.NaN }],
    ['a number that is not rounded', (chart) => { chart.data.rows[0][1] = 1 / 3 }],
    ['a missing number', (chart) => { chart.numbers.total = undefined }],
    ['no source', (chart) => { chart.sources = [] }],
    ['a source of no known kind', (chart) => { chart.sources = ['ledger:exp013'] }],
    ['a key of its own', (chart) => { chart.comment = 'x' }],
    ['another word for the low scores', (chart) => { chart.below = 'failed' }],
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
      assert.doesNotMatch(`${korean} | ${english}`, COLOURS, `${at}: the name of a colour`)
      if (!/\.marks\./.test(place)) {
        assert.doesNotMatch(`${korean} ${english}`, /[{}]/, `${at} still has a slot`)
        assert.deepEqual(numberGaps(korean, english), { onlyKorean: [], onlyEnglish: [] }, at)
      }
    }
    // Short enough to be read before the picture is looked at: two lines on a phone.
    assert.ok([...words.ko.title].length <= 36, `${id}: ${[...words.ko.title].length} letters are a long title: ${words.ko.title}`)
    assert.ok(words.en.title.length <= 72, `${id}: ${words.en.title.length} letters are a long title: ${words.en.title}`)
    assert.doesNotMatch(`${words.ko.title}|${words.en.title}|`, /[.!]\|/, `${id}: a title is no sentence with a full stop`)
    const sentences = (text) => text.match(/[다까요]\.(?=\s|$)/g)?.length ?? 0
    assert.ok(sentences(words.ko.description) >= 1 && sentences(words.ko.description) <= 2, `${id}: the description is one or two sentences`)
    assert.ok(sentences(words.ko.caption) >= 1 && sentences(words.ko.caption) <= 5, `${id}: the caption says what the chart does not, in five sentences at most`)
    assert.ok(numbersOf(words.ko.alt).length > 0, `${id}: the text for a reader who cannot see the chart has no number`)
    for (const language of LANGUAGES) {
      const everything = JSON.stringify(words[language]).replace(/\{\w+\}/g, '')
      for (const word of UNWANTED[language]) assert.ok(!everything.includes(word), `${id} says "${word}"`)
    }
  }
})

test('the words the texts may not use are seen, and those that only look like them are not', () => {
  for (const text of ['노란 부분은', '회색 선은 더 빨리 끝난 과제입니다', '초록색 점', 'the gray lines', 'Blue bars', 'an orange frame']) assert.match(text, COLOURS, text)
  for (const text of ['자체 점검은 소리를 듣지 못하니', '이미지를 보라는 단계', '색을 넣은 줄', '논문 초록', 'the colored rows', 'LibreOffice was not on the server', 'referred to']) assert.doesNotMatch(text, COLOURS, text)
})

/** Everything a reader is shown of one drawing: its legend, its table and what its marks say. */
const shownBy = (view) => {
  const { marks } = view.layout(343)
  return { names: [...(view.legend ?? []).map((item) => item.name), ...view.table.head], lines: [...view.table.rows.map((row) => row.join(' ')), ...marks.map((mark) => `${mark.value} ${mark.name}`)] }
}

test('a run from before May 17 never "failed the self-check": it recorded a success', async () => {
  const { chartText } = await page
  const isEarly = (id) => sources.forChart().run(id).early
  /** What is wrong with a chart: null, or a sentence. */
  const problem = ({ id, sources: used, below, words, drawings }, language) => {
    const failed = chartText[language].states.failed.toLowerCase()
    const says = (text) => text.toLowerCase().includes(failed)
    const runs = used.filter((source) => source.startsWith('report:')).map((source) => source.slice(7))
    const allEarly = runs.length > 0 && runs.every(isEarly)
    for (const { view } of drawings(language)) {
      const { names, lines } = shownBy(view)
      // The build saw a low score of an early run called 'failed', or there is no later run at all: then the name is wrong wherever it stands.
      if ((below || allEarly) && [...names, ...lines, ...Object.values(words[language].labels ?? {}), ...Object.values(words[language].marks ?? {})].some(says)) return `${id} calls a low score from before May 17 "${failed}"`
      const line = lines.find((text) => says(text) && (text.match(/exp\d{3}/g) ?? []).some(isEarly))
      if (line) return `${id}: ${line}`
    }
    if (allEarly && says(JSON.stringify(words[language]))) return `${id} is about early runs only and says "${failed}"`
    return null
  }
  const charts = await everyChart()
  for (const chart of charts) for (const language of LANGUAGES) assert.equal(problem(chart, language), null)

  // It does see the wrong name, in every place it can stand.
  const demo = charts.find((chart) => chart.id === 'demo-pick')
  assert.equal(demo.below, undefined, 'the fixture has no file of its own')
  const { states } = chartText.ko
  const said = JSON.stringify(shownBy(demo.drawings('ko')[0].view))
  assert.ok(said.includes(states.low) && !said.includes(states.failed), 'the shared states do not follow the build')
  const wrong = (change) => problem({ ...demo, ...change }, 'ko')
  assert.match(wrong({ words: { ...demo.words, ko: { ...demo.words.ko, caption: `5점 미만은 ${states.failed}입니다.` } } }), /early runs only/)
  const named = (row) => () => [{ view: { legend: [], table: { head: ['실험', '결과'], rows: [row] }, layout: () => ({ marks: [] }) } }]
  const both = { sources: ['report:exp013', 'report:exp025'], below: undefined }
  assert.match(wrong({ ...both, drawings: named(['exp013', states.failed]) }), /exp013/)
  assert.equal(wrong({ ...both, drawings: named(['exp025', states.failed]) }), null)
  assert.match(wrong({ ...both, below: 'own-score', drawings: named(['exp025', states.failed]) }), /before May 17/)
})

/** Thousands of marks say one of a few things, so each pair of texts is compared once. */
const gaps = new Map()
const gapsOf = (korean, english) => { const pair = `${korean}\n${english}`; if (!gaps.has(pair)) gaps.set(pair, numberGaps(korean, english)); return gaps.get(pair) }

test('every chart can be drawn on a phone and on a desktop, and its table has the same numbers', async () => {
  const { draw } = await page
  const charts = await everyChart()
  assert.ok(charts.length > 0)
  for (const { slug, id, drawings } of charts) {
    const shapes = {}
    for (const language of LANGUAGES) for (const { name, view } of drawings(language)) for (const width of WIDTHS) {
      const at = `${slug}/${id}${name} in ${language} at ${width}`
      const { height, marks, draw: drawing } = view.layout(width)
      const markup = draw(drawing())
      assert.ok(Number.isFinite(height) && height > 40 && height < 1000, `${at}: ${height} high`)
      assert.doesNotMatch(markup, /NaN|undefined|Infinity|\[object/, at)
      assert.doesNotMatch(markup, /="#[0-9a-f]{3,8}"|rgb\(|hsl\(/i, `${at}: a colour that has no meaning`)
      assert.ok(marks.length > 0, `${at}: nothing to point at`)
      for (const mark of marks) {
        const [right, bottom] = [mark.x + (mark.w ?? 0), mark.y + (mark.h ?? 0)]
        assert.ok(mark.x >= -1 && right <= width + 1 && mark.y >= -1 && bottom <= height + 1, `${at}: a mark leaves the drawing: ${JSON.stringify(mark)}`)
        assert.ok(mark.value.trim() && mark.name.trim() && !/[{}]|undefined|NaN/.test(mark.value + mark.name), `${at}: ${mark.value} / ${mark.name}`)
        assert.doesNotMatch(mark.trace ?? '', /NaN|undefined/, at)
      }
      // Whatever counts tasks counts the same number of them in the drawing and in the table.
      const drawn = [...markup.matchAll(/data-count="(\d+)"/g)].reduce((sum, [, count]) => sum + Number(count), 0)
      if (view.total !== undefined) {
        assert.equal(drawn, view.total, `${at}: drawn`)
        assert.equal(view.table.rows.flatMap((row) => row.slice(1)).filter((cell) => typeof cell === 'number').reduce((sum, cell) => sum + cell, 0), view.total, `${at}: in the table`)
      }
      assert.ok(view.table.rows.length > 0 && view.table.rows.every((row) => row.length === view.table.head.length), `${at}: a table row that does not fit its head`)
      assert.ok(view.table.head.every((cell) => String(cell).trim()), `${at}: a table column without a name`)
      const shape = JSON.stringify([marks.length, view.table.rows.length, (markup.match(/<(?:rect|path|circle|line)/g) ?? []).length])
      const first = shapes[`${name}${width}`] ??= { shape, marks }
      assert.equal(shape, first.shape, `${at}: not the same picture as in the other language`)
      // Mark by mark the same numbers. '5월' and 'May' are one number, as in every text.
      marks.forEach((mark, index) => { const korean = first.marks[index].value; if (mark.value !== korean) assert.deepEqual(gapsOf(korean, mark.value), { onlyKorean: [], onlyEnglish: [] }, `${at}: "${korean}" and "${mark.value}"`) })
    }
  }
})

test('words that are wide keep off the edge and off each other, in a drawing of any note', async () => {
  const [{ draw }, { scatter, stateMap }] = [await page, await importSource('src/components/notes/charts/forms/index.ts')]
  const names = ['none', 'low', 'medium', 'high', 'xhigh']
  const map = stateMap({
    states: [{ role: 'success', name: 'Right' }], columns: names, blocks: names.map((name) => ({ name, columns: 1 })), rows: [{ name: 'A long question', cells: names.map(() => 0) }],
    mark: { value: '{state}', name: '{column}' }, tableHead: ['Question', 'Right'],
  })
  const last = (width) => draw(map.layout(width).draw()).match(/text-anchor="(\w+)"[^>]*><tspan x="([\d.]+)"[^>]*>xhigh</).slice(1)
  assert.deepEqual(last(288), ['end', '288'], 'the last name is wider than its block, and runs over the edge')
  assert.equal(last(712)[0], 'start')

  // Where two axes meet: the lowest name of the one and the first of the other.
  const apart = (first) => {
    const markup = draw(scatter({
      points: [[0, 1, 1]], x: { domain: [0, 2], name: 'Price', ticks: [{ at: 0, name: first }] }, y: { domain: [0, 2], name: 'Right answers', ticks: [{ at: 0, name: '1,800' }] },
      taskName: () => 'A model', mark: { value: '{y}', name: '{task}' }, each: { head: ['Model', 'Price', 'Right'], cells: () => [] },
    }).layout(343).draw())
    const [low, under] = ['1,800', first].map((name) => Number(markup.match(new RegExp(`<text[^>]* y="([\\d.]+)"[^>]*>${name}<`))[1]))
    return under - low
  }
  assert.equal(apart('1'), 12)
  assert.equal(apart('1 cent'), 16)
})

test('what a reader picks changes the drawing and the table together, and nothing on the page moves', async () => {
  const { draw } = await page
  const charts = (await everyChart()).filter((chart) => chart.drawings('ko').length > 1)
  assert.ok(charts.length >= 3)
  for (const { slug, id, control, drawings } of charts) for (const language of LANGUAGES) {
    const at = `${slug}/${id} in ${language}`
    const all = drawings(language)
    for (const width of WIDTHS) assert.equal(new Set(all.map(({ view }) => view.layout(width).height)).size, 1, `${at} at ${width}: a choice changes the height`)
    const picture = ({ view }) => draw(view.layout(343).draw())
    const table = ({ view }) => JSON.stringify(view.table)
    assert.ok(new Set(all.map(picture)).size > 1, `${at}: the choice changes nothing`)
    for (const one of all) for (const other of all) if (picture(one) !== picture(other)) assert.notEqual(table(one), table(other), `${at}: another drawing${one.name}, the same table`)
    if (!control) continue
    const words = control(language)
    const said = words.kind === 'pick' ? [words.name, ...words.options] : [words.name, words.back, words.says(words.from), words.says(words.start), words.says(words.to)]
    for (const text of said) assert.ok(text?.trim() && !/[{}]|undefined|NaN/.test(text), `${at}: ${text}`)
    assert.doesNotMatch(said.join(' '), language === 'en' ? /[\uAC00-\uD7A3]/ : /undefined/, at)
    if (words.kind === 'slide') assert.ok(words.from < words.start && words.start < words.to && words.says(words.from) !== words.says(words.to), `${at}: the scale does not hold its start`)
    else assert.ok(words.options.length > 1 && new Set(words.options).size === words.options.length && (words.start ?? 0) < words.options.length, `${at}: ${words.options}`)
  }
})

test('every chart hangs in a place that is there, and no two in one place', async () => {
  const [{ chartSets, listCharts, LIST_PLACES }, { wholeNote }] = await Promise.all([page, loadNotes()])
  for (const [note, slug] of Object.entries(NOTE_SLUGS)) {
    const sections = wholeNote(note, 'ko').sections
    const places = chartSets[slug].map(({ id, at }) => {
      if (at === 'top') return at
      const section = sections[at.section - 1]
      assert.ok(section && at.after >= 1 && at.after <= section.paragraphs.length, `${id}: there is no paragraph ${at.after} in section ${at.section} of ${slug}`)
      return `${at.section}.${at.after}`
    })
    assert.equal(new Set(places).size, places.length, `${slug}: two charts in one place, with no text between them: ${places}`)
    assert.ok(!(places.includes('top') && wholeNote(note, 'ko').hero), `${slug}: a drawn picture and a chart, both above the text`)
  }
  const places = listCharts.flatMap(({ at }) => at)
  assert.ok(places.every((place) => LIST_PLACES.includes(place)))
  assert.equal(new Set(places).size, places.length, `two charts in one place of the list page: ${places}`)
  const source = await readRepoFile('src/pages/Journal.tsx')
  for (const place of LIST_PLACES) assert.match(source, new RegExp(`<ChartsIn place="${place}" />`))
})

test('the name of a chart starts with the short name of its note', async () => {
  const start = { ...Object.fromEntries(Object.entries(NOTE_SLUGS).map(([note, slug]) => [slug, note])), list: 'list', blocks: 'list', demo: 'demo' }
  for (const { slug, id } of await everyChart()) assert.ok(id.startsWith(`${start[slug]}-`), `${id} in ${slug}: ${start[slug]}-…`)
})

test('the reading time of a note goes by its length, with the texts of its charts', async () => {
  const [{ chartSets }, { wholeNote }, { plainWords }] = await Promise.all([page, loadNotes(), importSource('src/notes/proseLinks.ts')])
  for (const [note, slug] of Object.entries(NOTE_SLUGS)) {
    const { title, dek, thesis, background, sections, readingMinutes } = wholeNote(note, 'ko')
    const texts = [
      title, dek, thesis, background.paragraphs, sections.map(({ heading, paragraphs, points = [], callout = '' }) => [heading, paragraphs, points, callout]),
      chartSets[slug].map(({ words }) => [words.ko.title, words.ko.description, words.ko.caption ?? '']),
    ].flat(Infinity)
    // About 600 Korean characters a minute. A few changed words need no new number, a new chart or a new section does.
    const minutes = plainWords(texts.join(' ')).length / 600
    assert.ok(Math.abs(minutes - readingMinutes) < 0.75, `${slug}: ${minutes.toFixed(1)} minutes to read, and the page says ${readingMinutes}`)
  }
})

test('the pictures above the text have the colours of the charts', async () => {
  const picture = await readRepoFile('src/components/notes/NoteHeroVisual.tsx')
  assert.doesNotMatch(picture, /#[0-9a-f]{3,8}\b|rgb\(|\b(?:rose|emerald|amber|blue|red|green)-\d/i, 'a colour that has no meaning')
  for (const role of ['success', 'failed', 'error', 'a']) assert.ok(picture.includes(`paint('${role}')`), role)
  // What a picture and the charts below it both show has one role: sound and video, and the three places.
  assert.match(picture, /const stageRoles: readonly Role\[\] = \['ink', 'a', 'b'\]/)
  assert.match(picture, /const runPlaceRoles: readonly Role\[\] = \['a', 'b', 'c'\]/)
})

test('industries, jobs, states and causes have one name each, in one order', async () => {
  const { chartText, commonOf } = await page
  const jobs = Object.values(INDUSTRIES).flat()
  const codes = { sectors: Object.keys(INDUSTRIES), jobs, jobsShort: jobs, causes: [...CAUSES].sort() }
  for (const language of LANGUAGES) {
    const text = chartText[language]
    for (const [kind, wanted] of Object.entries(codes)) {
      const own = Object.keys(text[kind])
      assert.deepEqual(kind === 'causes' ? own.sort() : own, wanted, `${language}: ${kind} in another order than in the build`)
      assert.equal(new Set(Object.values(text[kind])).size, own.length, `${language}: two ${kind} have the same name`)
    }
    // What has to fit beside five cells on a desktop.
    for (const name of Object.values(text.jobsShort)) assert.ok([...name].length <= (language === 'ko' ? 9 : 20), `${name} is too long for a short name`)
    for (const early of [true, false]) {
      const { industries, states } = commonOf(language, early)
      assert.deepEqual(industries.map((industry) => industry.tasks.length), [25, 25, 25, 25, 25, 20, 25, 25, 25])
      assert.ok(industries.every((industry) => industry.jobs.every((job) => job.tasks.length === 5 && job.tasks.every((task) => industry.tasks.includes(task)))))
      assert.equal(states('failed')[0].name, early ? text.states.low : text.states.failed)
    }
    assert.ok(text.states.low.includes(String(PASS_MARK)), 'the shared name gives another pass mark')
    assert.notEqual(text.states.low, text.states.failed)
  }
})

test('dates, months and models are written the way each language writes them', async () => {
  const { show, HEADLINE_GRADES: first, SECOND_GRADES: linked } = await page
  for (const [value, korean, english] of [
    ['2026-05-17', '5월 17일', 'May 17'], ['2026-05', '2026년 5월', 'May 2026'], ['--05', '5월', 'May'], ['2026', '2026', '2026'], [1118, '1,118', '1,118'], [12.4, '12.4', '12.4'], ['1.0', '1.0', '1.0'],
    ['gpt-5.2-chat', 'GPT-5.2-chat', 'GPT-5.2-chat'], ['gpt-5.6-sol', 'GPT-5.6 Sol', 'GPT-5.6 Sol'], ['gpt-6.2-astra', 'GPT-6.2 Astra', 'GPT-6.2 Astra'], ['gpt-4o', 'GPT-4o', 'GPT-4o'], ['gpt-audio-1.5', 'gpt-audio-1.5', 'gpt-audio-1.5'], ['exp013', 'exp013', 'exp013'],
  ]) assert.deepEqual([show(value, 'ko'), show(value, 'en')], [korean, english], String(value))
  assert.deepEqual([first, linked], [HEADLINE_GRADES, SECOND_GRADES], 'the source line links to another grade than the build read')
})

test('numbers, changes and bands are written one way in every drawing and table', async () => {
  const { bandNames, change, written } = await page
  assert.deepEqual([1118, 7.5, -4, 0.1 + 0.2, -0, 12345.678].map((value) => written(value)), ['1,118', '7.5', '−4', '0.3', '0', '12,345.678'])
  assert.deepEqual([7, -0.04, -0.06].map((value) => written(value, 1)), ['7.0', '0.0', '−0.1'])
  assert.deepEqual([4, -4, 0].map((by) => change(by)), ['+4', '−4', '0'])
  assert.deepEqual([0.04, 0.05, -30].map((by) => change(by, 1)), ['0.0', '+0.1', '−30.0'])
  // Whole numbers get bands that do not touch, or a reader could look for a 60 in two of them.
  assert.deepEqual(bandNames([50, 60, 70, 100], [60, 99]), ['50–59', '60–69', '70–100'])
  assert.deepEqual(bandNames([3, 4, 5], [4]), ['3', '4–5'])
  assert.deepEqual(bandNames([0, 60, 120], [60, 61.5], ' s'), ['0–60 s', '60–120 s'])
  // Beside a minus sign a dash cannot be read.
  assert.deepEqual(bandNames([-20, -10, 0], [-0.5], ' s', ' to '), ['−20 to −10 s', '−10 to 0 s'])
})

test('a text has its numbers in it, and the word that goes with each of them', async () => {
  const { fill, say } = await page
  assert.equal(say('{count} {count:task|tasks}, {share}', { count: 1, share: '4%' }), '1 task, 4%')
  assert.equal(say('{count} {count:task|tasks}', { count: 1118 }), '1,118 tasks')
  assert.equal(fill('{count} {count:task|tasks} in {month}', { count: 0, month: '--05' }, 'en'), '0 tasks in May')
  assert.throws(() => say('{counts}', { count: 1 }), /knows no \{counts\}/)
  assert.throws(() => fill('{count:task|tasks}', { counts: 1 }, 'en'), /no number for \{count\}/)
})

test('the files that build the charts hold no words and no colours of their own', async () => {
  /** What a file of `src/notes/charts` may write in quotes: a code of ours, a sign that is the same in every language, nothing. */
  const isCode = (text) => /^[a-z][\w-]*$/.test(text) || ['', '%', '–', '|', '×', '·', ' ', '--'].includes(text) || /^\{\w+\}$/.test(text)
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
  for (const set of CHART_SETS) assert.deepEqual(typed(await readRepoFile(`src/notes/charts/${set}.ts`)), [], set)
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
  const pathOf = (set) => `scripts/__tests__/fixtures/note-charts-read/${set}.json`
  const pairsIn = (set) => all.filter((chart) => chart.slug === set).flatMap(pairsOf)
  // Written before anything is looked at, so that another note whose texts are still open does not stop this one.
  const read = process.env.READ_SIDE_BY_SIDE
  if (read) {
    assert.ok(CHART_SETS.includes(read), `no such note: ${read}`)
    await writeFile(new URL(`../../${pathOf(read)}`, import.meta.url), `${JSON.stringify(Object.fromEntries(pairsIn(read).map((pair) => [pair.place, markOf(pair)])), null, 1)}\n`)
  }
  for (const set of CHART_SETS) {
    const [pairs, marks] = [pairsIn(set), JSON.parse(await readRepoFile(pathOf(set)))]
    const how = `Read these texts next to each other, correct what differs, then:\nREAD_SIDE_BY_SIDE=${set} node --test scripts/__tests__/note-charts.test.mjs`
    assert.deepEqual(pairs.filter((pair) => marks[pair.place] !== markOf(pair)), [], how)
    assert.deepEqual(Object.keys(marks).filter((place) => !pairs.some((pair) => pair.place === place)), [], how)
  }
})

test('the charts are built before every page, their sources start a deployment, and both halves of their test run in CI', async () => {
  const { scripts, dependencies, devDependencies } = JSON.parse(await readRepoFile('package.json'))
  for (const name of ['aggregate', 'predev', 'prebuild']) assert.match(scripts[name], / && node scripts\/aggregate-note-charts\.mjs$/, `${name}: the charts read what the other scripts write, so they come last`)
  assert.equal(scripts.predev, scripts.aggregate)
  assert.equal(scripts.prebuild, scripts.aggregate)
  for (const name of ['chart-colours.test.mjs', 'note-charts.test.mjs', 'note-charts-sources.test.mjs', 'note-charts/*.test.mjs']) assert.ok(scripts['test:aggregate:prepared'].includes(` scripts/__tests__/${name}`), name)
  assert.equal(scripts['test:note-charts-browser:dist'], 'node scripts/__tests__/note-charts.browser.mjs')
  const deploy = await readRepoFile('.github/workflows/deploy.yml')
  for (const path of ['data/notes/charts/**', 'batch-runner/docs/run_records/audio_listening_test_20261222/**', 'batch-runner/docs/run_records/exp035_run34685779030_partial/**', 'batch-runner/docs/run_records/sol220_readout_20261128/**', 'batch-runner/docs/run_records/astra220_readout_20261224/**']) assert.equal(deploy.split(`- '${path}'`).length, 3, `${path} starts no check or no deployment`)
  assert.match(deploy, /name: Build[\s\S]*name: Verify Field Notes in browser[\s\S]*name: Verify note charts in browser\n +timeout-minutes: 12\n +run: npm run test:note-charts-browser:dist[\s\S]*name: Upload Pages artifact/)
  // What the page draws with is a dependency of its own, not something that comes along with the chart library.
  for (const name of ['d3-array', 'd3-scale', 'd3-shape', 'three']) assert.ok(dependencies[name], name)
  for (const name of ['@types/d3-array', '@types/d3-scale', '@types/d3-shape']) assert.ok(devDependencies[name], name)
  assert.equal(devDependencies['@types/three'], undefined, 'src/types/three.d.ts has the few types that are used')
})
