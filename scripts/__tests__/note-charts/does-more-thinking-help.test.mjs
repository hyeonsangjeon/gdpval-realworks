// The numbers in the charts of the note on thinking, counted again on another
// road than the build took, and every claim of their texts that is not a
// number. What helps with that is in ../note-charts-set.mjs.
//
// Five charts are made from the note's data file, which stands for the records
// of two other repositories. Here its rows are added up and held against what
// those repositories publish themselves: the tables of their own analyses,
// typed off below. (That the file says what the single records say is checked
// by note-charts-extracts.test.mjs, where those repositories can be read.) The
// other one, effort-never-arrived, counts experiments of this site from the
// report index, and this file from the task tables of the reports as they were
// at the commit the note links to.
import assert from 'node:assert/strict'
import test from 'node:test'
import YAML from 'yaml'

import { builtCharts, everyChartIsRecounted, gitShow, shownCharts } from '../note-charts-set.mjs'
import { readRepoFile } from '../note-text.mjs'

const SLUG = 'does-more-thinking-help'
everyChartIsRecounted(SLUG, import.meta.url)

const [built, shown, { steps, short, takes, exam }] = await Promise.all([builtCharts(SLUG), shownCharts(SLUG), readRepoFile(`data/notes/charts/${SLUG}.yaml`).then(YAML.parse)])
const chartOf = (id) => shown.find((chart) => chart.id === id)
const add = (own, of) => own.reduce((sum, one) => sum + of(one), 0)
const near = (value, wanted, by, at) => assert.ok(Math.abs(value - wanted) <= by, `${at}: ${value} and not ${wanted}`)
/** Everything the marks of a drawing say, one line each. */
const said = (id, language = 'en', choice) => chartOf(id).view(language, choice).layout(712).marks.map((mark) => `${mark.value} | ${mark.name}`)

// ── What when-reasoning-pays-off publishes at 3bca30b ──

/** benchmarks/02-multi-step-reasoning/analysis.md, sections 4, 5 and 7: tokens read, written and hidden, and dollars, on average for one request; how many of 60 were right. */
const STEPS = {
  'gpt-4o': [308.2, 2.8, 0, 0.000798, 45], none: [307.2, 5.8, 0, 0.000618, 60], low: [301.7, 23.6, 17.4, 0.000859, 58],
  medium: [307.2, 38.9, 32, 0.001083, 60], high: [307.2, 50.9, 43.5, 0.00125, 60], xhigh: [307.2, 117.3, 109.5, 0.002179, 60],
}
/** reruns/01-short-factual-2026-11/README.md, the table of results: hidden tokens on average, requests with any, the most in one, average points of the grader. */
const NOVEMBER = {
  'gpt-5.6-sol': { none: [0, 0, 0, 1.933], low: [0, 0, 0, 1.933], medium: [0, 0, 0, 1.9], high: [0, 0, 0, 1.917], xhigh: [0.47, 1, 28, 1.917], max: [2.43, 3, 64, 1.917] },
  'gpt-6.2-astra': { low: [0, 0, 0, 1.95], medium: [0, 0, 0, 1.917], high: [2.65, 3, 65, 1.967], xhigh: [8.47, 18, 66, 1.917], max: [73.02, 60, 271, 1.933] },
  'gpt-6.2-sol': { low: [0, 0, 0, 1.95], medium: [0, 0, 0, 1.967], high: [0, 0, 0, 1.95], xhigh: [3.95, 6, 67, 1.95], max: [66.48, 60, 317, 1.95] },
  'gpt-4o': { 'gpt-4o': [0, 0, 0, 1.9] },
}
/** n_correct in the files of tune-shrink-serve at afe44ec, quantization/results/kormedmcqa_midm/managed/eval_managed_<model>.json: right answers of 3,009, where a refused question counts as wrong. */
const RIGHT_OF_ALL = { 'gpt-5.6-sol': 2933, 'gpt-6.1-sol': 2958, 'gpt-6-astra': 2960, 'gpt-6-luna': 2887 }

const SETTINGS = Object.keys(STEPS)
const at = (setting) => steps.requests.filter((one) => one[1] === setting)
const PRICE = { 'gpt-4o': [2.5, 10], other: [1.75, 14] }
/** Millionths of a dollar for one request. */
const price = ([, setting, , read, written]) => { const [input, output] = PRICE[setting] ?? PRICE.other; return read * input + written * output }

test('effort-every-request: the squares add up to what the repository publishes for each setting', () => {
  const { numbers, data } = built['effort-every-request']
  for (const [place, setting] of SETTINGS.entries()) {
    const [read, written, hidden, , right] = STEPS[setting]
    const own = at(setting)
    assert.equal(own.length, 60, setting)
    near(add(own, (one) => one[3]) / 60, read, 0.051, setting)
    near(add(own, (one) => one[4]) / 60, written, 0.051, setting)
    // The same tokens again, from the squares of the chart.
    near(add(data.rows, (row) => add(row.hidden.slice(place * 3, place * 3 + 3), Number)) / 60, hidden, 0.051, setting)
    const states = data.rows.flatMap((row) => row.cells.slice(place * 3, place * 3 + 3))
    assert.equal(states.filter((state) => state < 5).length, right, setting)
  }
  assert.deepEqual([numbers.questions, numbers.requests, numbers.wrong, numbers.missed, numbers.olderWrong], [20, 360, 2, 5, 15])
  // "At none all right and without a hidden token", "both at low, without a hidden token", "the same five questions all three times".
  const [older, none, low] = [0, 1, 2].map((place) => data.rows.map((row) => row.cells.slice(place * 3, place * 3 + 3)))
  assert.ok(none.flat().every((state) => state === 0))
  assert.deepEqual(low.flat().filter((state) => state > 4).sort(), [5, 6])
  assert.deepEqual(older.filter((cells) => cells.some((state) => state === 5)).map(String), Array(5).fill('5,5,5'))
  assert.equal(data.rows.flatMap((row) => row.cells.slice(9)).filter((state) => state > 4).length, 0)
  // The top row is the question with the wrong weekday, and it took the most hidden tokens at xhigh. The rows go down from there.
  assert.equal(data.rows[0].question, 'weekday')
  const atXhigh = data.rows.map((row) => add(row.hidden.slice(-3), Number))
  assert.deepEqual(atXhigh, [...atXhigh].sort((a, b) => b - a))
  assert.equal(new Date('2026-03-15T00:00:00Z').getUTCDay(), 0, 'March 15, 2026 was a Sunday')
  // Five steps: a square is as strong as its hidden tokens.
  for (const row of data.rows) for (const [place, state] of row.cells.entries()) if (state < 5) assert.equal(state, [1, 50, 100, 200].filter((from) => row.hidden[place] >= from).length)
  assert.ok(said('effort-every-request').includes('530 hidden tokens, 10.3 s | Weekday · xhigh, try 2 · 200 or more'))
})

test('effort-price-of-a-request: the averages are the published ones, and a few requests pull them up', () => {
  const { numbers, data } = built['effort-price-of-a-request']
  assert.deepEqual(data.settings, SETTINGS.slice(1))
  for (const { setting, values, lane, average, middle } of data.rows) {
    const own = at(setting).map(price).sort((a, b) => a - b)
    near(average, STEPS[setting][3] * 1000, 0.005, setting)
    near(add(own, Number) / 60 / 1000, average, 0.005, setting)
    near((own[29] + own[30]) / 2000, middle, 0.005, setting)
    assert.equal(values.length + lane.length, 60, setting)
    assert.equal(lane.length, setting === 'low' ? 1 : 0)
  }
  // "Up to 13 times": against the same question at none, where the three tries cost the same.
  const none = new Map(at('none').map((one) => [one[0], price(one)]))
  assert.ok(at('none').every((one) => price(one) === none.get(one[0])))
  const times = at('xhigh').map((one) => [price(one) / none.get(one[0]), one[0], one[5]]).sort((a, b) => b[0] - a[0])
  assert.equal(Math.floor(times[0][0]), numbers.most)
  assert.deepEqual(times[0].slice(1), ['mr_08', 530])
  // "Without it about 9 times": the next question on the list, and it was at xhigh too.
  const next = times.find(([, question]) => question !== 'mr_08')
  assert.deepEqual([Math.round(next[0]), next[1], numbers.questions], [numbers.without, 'mr_09', 20])
  assert.equal(numbers.without, 9)
  // The named dots: the question with the wrong weekday, at xhigh, and the answer was the one of none.
  const named = data.longest.map((index) => data.requests[index])
  assert.deepEqual(named.map(([question, setting, , hidden]) => [data.questions[question], data.settings[setting], hidden]), [['weekday', 'xhigh', 446], ['weekday', 'xhigh', 530], ['weekday', 'xhigh', 224]])
  assert.equal(numbers.named, 3)
  // "Two of them are the most expensive of all", and the third is not the next one.
  const dearest = steps.requests.filter((one) => one[1] !== 'gpt-4o').map((one) => [price(one), one[0], one[1]]).sort((a, b) => b[0] - a[0])
  assert.deepEqual(dearest.slice(0, 3).map(([, question, setting]) => `${question} ${setting}`), ['mr_08 xhigh', 'mr_08 xhigh', 'mr_09 xhigh'])
  // On top of the note, before any section has said which questions these are.
  const { at: place, words } = chartOf('effort-price-of-a-request')
  assert.equal(place, 'top')
  assert.match(words.ko.description, /여러 단계로 푸는 질문 20개/)
  assert.match(words.en.description, /20 questions that take several steps/)
  assert.ok(steps.requests.filter((one) => one[0] === 'mr_08' && one[1] !== 'gpt-4o').every((one) => one[7] === 'right'))
})

test('effort-same-setting: the points are the published counts, and the circles the settings each model takes', () => {
  const { numbers, data } = built['effort-same-setting']
  const [several, , ...newer] = data.lines
  for (const { model, points } of newer) assert.deepEqual(points.map(([place, thought]) => [data.places[place], thought]), Object.entries(NOVEMBER[model]).map(([setting, [, thought]]) => [setting, thought]), model)
  for (const [, model, setting, asked, thought, hidden, most, , , points] of short.settings.filter((row) => row[0] === 'november')) {
    const published = NOVEMBER[model][setting]
    assert.deepEqual([asked, thought, most], [60, published[1], published[2]], `${model} ${setting}`)
    near(hidden / 60, published[0], 0.0051, `${model} ${setting}`)
    near(points / 60, published[3], 0.0006, `${model} ${setting}`)
  }
  assert.deepEqual(several.points.map(([, thought]) => thought), [0, 18, 35, 47, 59])
  assert.deepEqual(several.points.map(([place]) => at(data.places[place]).filter((one) => one[5]).length), [0, 18, 35, 47, 59])
  assert.deepEqual([numbers.short, numbers.several, numbers.all], [1, 59, 60])
  assert.deepEqual(Object.fromEntries(data.takes.map(({ model, yes }) => [model, data.places.filter((_, place) => yes[place])])), takes)
  // "Refuses": only the GPT-6.2 models have a hollow circle at none, and only GPT-5.2 one at max.
  assert.deepEqual(['none', 'max'].map((setting) => data.takes.filter(({ yes }) => !yes[data.places.indexOf(setting)]).map(({ model }) => model)), [['gpt-6.2-sol', 'gpt-6.2-astra'], ['gpt-5.2']])
})

test('effort-lost-points: every answer that lost a point is there once, sorted by whether it met the rule', () => {
  const { numbers, data } = built['effort-lost-points']
  const all = [...data.met, ...data.missed].flatMap((row) => row.items)
  assert.deepEqual(all.map((item) => item.index).sort((a, b) => a - b), short.lost.map((_, index) => index))
  // The points taken off, once from the list and once from the averages of the 23 settings.
  assert.equal(add(all, (item) => 2 - item.points), add(short.settings, (row) => 120 - row[9]))
  assert.deepEqual([numbers.answers, numbers.lost, numbers.met, numbers.missed], [1380, 87, 81, 6])
  assert.deepEqual(data.met.map(({ question, items }) => [question, items.length]), [['weather', 52], ['sum', 26], ['login', 1], ['meeting', 1], ['minutes', 1]])
  assert.deepEqual([numbers.weather, numbers.weatherLost, numbers.sentence, 60 * 23 / 20], [69, 52, 50, 69])
  // "Whatever the setting": the answers that fell short are all of the one model that has none.
  assert.deepEqual([...new Set(short.lost.filter((row) => !row[7]).map((row) => row[2]))], ['gpt-4o'])
  assert.ok(short.settings.filter((row) => row[1] !== 'gpt-4o').every((row) => row[10] === 60))
  // What the six left out: they say who had the problem, and not that those accounts were made in the last hour.
  assert.deepEqual(short.login, [numbers.missed, 6, 0])
  assert.match(chartOf('effort-lost-points').words.en.labels.missedLogin, /last hour/)
  assert.ok(said('effort-lost-points').includes('0 points | GPT-5.2 high, try 3 · reason: does not name a and b'))
})

test('effort-never-arrived: the counts of the report tables, without one task, and two runs of one experiment nine apart', () => {
  const { numbers, data } = built['effort-never-arrived']
  /** Tasks with an own score of 5 or more. The one task this note does not use is dropped before anything is counted. */
  const passed = (report) => {
    const rows = report.split('\n').map((line) => line.split('|').map((cell) => cell.trim())).filter((cells) => /^\d+$/.test(cells[1]) && /^`[0-9a-f]{8}…`$/.test(cells[2]) && !cells[2].includes('0818571f'))
    assert.equal(rows.length, numbers.tasks)
    return rows.filter((cells) => /^(?:[5-9]|10)\/10$/.test(cells[8])).length
  }
  const AT = '9eeee47483a48dc054187f43ba8837211ca06793'
  const folders = gitShow(AT, 'batch-runner/results/').split('\n')
  const folderOf = (id) => folders.find((name) => name.startsWith(`${id}_`))?.replace(/\/$/, '')
  const reportOf = (id) => gitShow(AT, `batch-runner/results/${folderOf(id)}/report/report.md`)
  const wanted = { exp017: 165, exp018: 166, exp019: 161, exp020: 155, exp021: 163, exp022: 164, exp023: 158, exp024: 162, exp013: 164, exp014: 162 }
  for (const [id, count] of Object.entries(wanted)) {
    assert.equal(passed(reportOf(id)), count, id)
    assert.equal(data.rows.flatMap((row) => row.runs).find((run) => run.id === id && run.label !== 'earlier').passed, count, id)
  }
  const first = gitShow('cbb9fd3d8d9e877eafb961da7b6a7c8f1c112be2', 'batch-runner/results/exp020_GPT52_reasoning_null/report/report.md')
  assert.deepEqual([passed(first), numbers.first, first.match(/\*\*Date\*\* \| (\S+)/)[1]], [164, 164, '2026-03-31'])
  assert.deepEqual([numbers.most, numbers.runs, numbers.tasks], [166 - 155, 11, 219])
  // The label is what the settings file says, and the program of those days did not hand it on.
  const labels = { high: '"high"', medium: '"medium"', low: '"low"' }
  for (const { runs, model } of data.rows) for (const { id, label } of runs) {
    const settings = gitShow(AT, `batch-runner/experiments/${reportOf(id).match(/\*\*Experiment ID\*\* \| `([^`]+)`/)[1]}.yaml`)
    assert.equal(settings.match(/^ +reasoning_effort: (\S+)/m)?.[1], labels[label], id)
    assert.match(settings, new RegExp(`deployment: "${model.replace('.', '\\.')}"`), id)
  }
  // GPT-5.4 has two dots: the other two of its four settings left no results.
  assert.deepEqual([numbers.fewer, data.rows.find((row) => row.model === numbers.fewer).runs.length, folderOf('exp015'), folderOf('exp016')], ['gpt-5.4', 2, undefined, undefined])
  assert.ok(gitShow(AT, 'batch-runner/experiments/').split('\n').filter((name) => /^exp01[56]_GPT54_reasoning_/.test(name)).length === 2)
  const handedOn = gitShow('d0bab81e2ae08907bd7b6760572d9402264e57e0', 'batch-runner/step1_prepare_tasks.py').match(/"model": \{([\s\S]*?)\},/)[1]
  assert.deepEqual([...handedOn.matchAll(/"(\w+)":/g)].map(([, name]) => name), ['provider', 'deployment', 'temperature', 'seed'])
  // Every dot carries its label, and the scale says where it starts.
  const { marks } = chartOf('effort-never-arrived').view('ko').layout(712)
  assert.equal(marks.length, 11)
  assert.match(chartOf('effort-never-arrived').words.ko.labels.axis, /150부터/)
})

test('effort-long-thinking: at every stop the answers to read and the wrong ones among them', async () => {
  const { numbers, data } = built['effort-long-thinking']
  assert.deepEqual(data.stops, [10, 20, 50, 100, 200, 300, 500, 1000])
  for (const { model, answered, wrong, from, found, bands } of data.rows) {
    // Right answers as published: a question the filter refused is wrong there and left out here.
    assert.equal(answered - wrong.length, RIGHT_OF_ALL[model], model)
    assert.equal(answered + exam[model].refused, numbers.questions, model)
    assert.deepEqual(found, data.stops.map((stop) => wrong.reduce((sum, hidden) => sum + Number(hidden >= stop), 0)), model)
    assert.ok(from.every((count, index) => count >= found[index]), model)
    // "Among those the models thought longest about": from the line on stand less than a quarter of the answers, and more than half of the wrong ones.
    assert.ok(found[data.start] / wrong.length > 0.5 && from[data.start] / answered < 0.25, model)
    // From band to band a larger share is wrong. GPT-6 Luna answered only 3 questions at once.
    const shares = bands.map(([answers, own]) => own / answers)
    assert.deepEqual(shares, [...shares].sort((a, b) => a - b), model)
    const below = (bands[0][1] + bands[1][1]) / (bands[0][0] + bands[1][0])
    assert.ok(below < 0.01 && shares[4] >= 0.24 && shares[4] < 0.355, `${model}: ${below}, ${shares[4]}`)
  }
  const [sol] = data.rows
  assert.deepEqual([numbers.look, numbers.found, numbers.solWrong, numbers.answered, numbers.wrong, numbers.least, numbers.highest], [269, 43, 68, 3001, 266, 24, 35])
  assert.deepEqual([sol.from[data.start], sol.found[data.start]], [269, 43])
  // The dots at the end of a line are the answers that ran into the limit, and all of those are wrong.
  for (const { model, wrong } of data.rows) assert.equal(wrong.filter((hidden) => hidden === numbers.limit).length, exam[model]['cut-off'], model)
  assert.equal(exam['gpt-6-luna']['cut-off'], 13)
  // "Each mark is four times the one before", and in the chart of the prices each step doubles.
  const drawing = await readRepoFile(`src/notes/charts/${SLUG}.ts`)
  const marksOf = [...drawing.matchAll(/doubling: true, ticks: \[([\d., ]+)\]/g)].map(([, ticks]) => ticks.split(',').map(Number))
  assert.deepEqual(marksOf.map((ticks) => [...new Set(ticks.slice(1).map((tick, index) => tick / ticks[index]))]), [[2], [4]])
  for (const [id, korean, english] of [['effort-price-of-a-request', /눈금 한 칸마다 두 배/, /each step of the scale doubles/], ['effort-long-thinking', /눈금 한 칸마다 네 배/, /four times the one before/]]) {
    const { words } = chartOf(id)
    assert.match(words.ko.description, korean)
    assert.match(words.en.description, english)
  }
  // The control: what the reader is told, and how many dots change side with it.
  const chart = chartOf('effort-long-thinking')
  const control = chart.control('en')
  assert.equal(control.says(control.start), 'You look again at every answer with 100 or more hidden tokens.')
  assert.deepEqual(chart.view('en', 7).table.rows[0], ['GPT-5.6 Sol', 12, 3001, 7, 68])
})
