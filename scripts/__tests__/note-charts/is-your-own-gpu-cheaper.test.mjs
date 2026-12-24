// The numbers in the charts of the note about a small model on a rented GPU, counted again on another road than the
// build, and every claim of their texts that is not a number. What helps with that is in ../note-charts-set.mjs.
//
// The build turns a speed into a price. Here it goes the other way round, from the seconds a cent buys, and two values
// of the data file that were counted apart from each other have to agree. With clones of the other repositories
// (NOTE_CLONES=<folder>) the values are also held against the tables that repository publishes itself, which the
// recipe of the data file does not read.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import test from 'node:test'
import YAML from 'yaml'

import { builtCharts, everyChartIsRecounted, shownCharts } from '../note-charts-set.mjs'
import { importSource, readRepoFile } from '../note-text.mjs'

const SLUG = 'is-your-own-gpu-cheaper'
everyChartIsRecounted(SLUG, import.meta.url)

const facts = YAML.parse(await readRepoFile(`data/notes/charts/${SLUG}.yaml`))
const built = await builtCharts(SLUG)
const shown = new Map((await shownCharts(SLUG)).map((chart) => [chart.id, chart]))
const { draw } = await importSource('scripts/__tests__/fixtures/note-charts-entry.tsx')
const near = (value, wanted, by, message) => assert.ok(Math.abs(value - wanted) <= by, `${message ?? ''} ${value} and ${wanted}`)
const sum = (values) => values.reduce((total, value) => total + value, 0)
const { served, at_once: atOnce, apis, right } = facts

/** An hour is 698 cents, so this many seconds of the GPU cost one cent. */
const SECONDS_FOR_A_CENT = 3600 / 698
/** Cents for 1,000 questions: how long they take, in cents. */
const centsFor = (perSecond) => 1000 / perSecond / SECONDS_FOR_A_CENT

const [repository, commit] = facts.from[0].split('@')
/** A file of the other repository, or null without a clone. */
const elsewhere = (path) => process.env.NOTE_CLONES ? execFileSync('git', ['-C', join(process.env.NOTE_CLONES, repository), 'show', `${commit}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 28 }) : null
const R = 'quantization/results/kormedmcqa_midm'
/** The cells of the table rows of a document, without its marks for bold. */
const rowsOf = (text) => text.split('\n').filter((line) => line.startsWith('| ')).map((line) => line.replaceAll('**', '').split('|').slice(1, -1).map((cell) => cell.trim()))

test('serving-one-cent: what fits into the seconds one cent buys', () => {
  const { numbers, data } = built['serving-one-cent']
  assert.equal(facts.price.gpu_hour * 100, 698)
  assert.equal(numbers.seconds, SECONDS_FOR_A_CENT.toFixed(1))
  const speeds = [served.original_not_reused[0].per_second, served.original_reused[0].per_second, served.original_reused[1].per_second, atOnce.questions / atOnce.original_seconds]
  assert.deepEqual(data.rows.map((row) => row.questions), speeds.map((speed) => Math.round(speed * SECONDS_FOR_A_CENT)))
  assert.deepEqual([numbers.few, numbers.reuse, numbers.eight, numbers.many], [73, 110, 202, 899])
  assert.deepEqual([served.original_not_reused[0].at_once, served.original_reused[0].at_once, served.original_reused[1].at_once], [1, 1, 8])
  // The first three rows are one run of 256 questions each. The last was timed ten times, always 17.3 to 18.0 seconds.
  const timings = atOnce.every_timing_of_the_original_size
  assert.equal(timings[0], atOnce.original_seconds)
  assert.deepEqual([numbers.timed, numbers.fast, numbers.slow, numbers.asked, numbers.all], [10, '17.3', '18.0', 256, 3009])
  assert.ok(timings.length === 10 && timings.every((seconds) => seconds >= 17.25 && seconds < 18.05))
  // A square for each of them, and the table says the same.
  assert.equal(shown.get('serving-one-cent').view('ko').total, 73 + 110 + 202 + 899)
})

test('serving-same-questions-again: the two models look alike only where the whole question is stored', () => {
  const { numbers, data } = built['serving-same-questions-again']
  // The first two places stand a second time in the record of the server, in seconds.
  for (const [name, model] of [['original', data.original], ['compressed', data.compressed]]) {
    near(model[0], served[`${name}_not_reused`][0].first_word_s * 1000, 0.5, name)
    near(model[1], served[`${name}_reused`][0].first_word_s * 1000, 0.51, name)
    near(model[2], facts.first_word[`middle_${name}_ms`][0], 0.5, name)
  }
  assert.deepEqual([data.compressed, data.original], [[542, 110, 43], [62, 37, 37]])
  const times = data.compressed.map((value, place) => value / data.original[place])
  assert.ok(times[0] > times[1] && times[1] > times[2] && times[2] < 1.2, `${times}`)
  assert.equal(numbers.times, 3)
  near(times[1], 3, 0.05)
  // The more is stored, the shorter the wait, for the slow copy most of all.
  assert.ok(data.compressed[0] - data.compressed[2] > 10 * (data.original[0] - data.original[2]))
})

test('serving-in-time: past 8 at a time no cheaper, and at 64 every answer late', () => {
  const { numbers, data } = built['serving-in-time']
  for (const [name, own] of [['original_reused', data.on], ['original_not_reused', data.off]]) {
    const rows = served[name]
    assert.deepEqual(rows.map((row) => row.at_once), data.at)
    rows.forEach((row, place) => {
      near(own.cents[place], centsFor(row.per_second), 0.0501, `${name} ${row.at_once}`)
      assert.equal(own.inTime[place], row.in_time)
      // The count and the waits were taken down apart from each other: if even the slow end kept both marks, nearly all are in time, and if the middle one broke one, at most half are.
      if (row.first_word_99_s <= 1 && row.whole_99_s <= 2) assert.ok(row.in_time >= 253, `${name} ${row.at_once}`)
      if (row.first_word_s > 1 || row.whole_s > 2) assert.ok(row.in_time <= 128, `${name} ${row.at_once}`)
      // As many are under way as were sent at a time, so the wait and the speed fit together.
      assert.ok(row.per_second * row.whole_s < row.at_once * 1.12 && row.per_second * row.whole_s > row.at_once * 0.8, `${name} ${row.at_once}: ${row.per_second * row.whole_s}`)
    })
  }
  assert.deepEqual([numbers.one, numbers.cheap, numbers.mid, numbers.dear], [9.1, 4.9, 5.8, 5.9])
  assert.deepEqual(data.on.inTime, [256, 256, 172, 0])
  assert.equal(Math.min(...data.on.cents), data.on.cents[1])
  // Every square is there, those in time first: four rows of 256.
  const { marks } = shown.get('serving-in-time').view('en').layout(712)
  assert.equal(marks.length, 1024)
  assert.equal(marks.filter((mark) => mark.value === 'Late answer').length, 256 - 172 + 256)
  const table = elsewhere('docs/talk/03_vllm_serving_en.md')
  if (table) {
    // The first table of the server is that of the original size: '39.3 / 198 ms · 298 ms', beginning stored, then not.
    const lines = rowsOf(table).filter((cells) => /^(?:1|8|32|64)$/.test(cells[0]) && / ms/.test(cells[1])).slice(0, 4)
    assert.equal(lines.length, 4)
    lines.forEach((cells, place) => [served.original_reused, served.original_not_reused].forEach((rows, column) => near(Number(cells[column + 1].split(' / ')[0]), rows[place].per_second, 0.0501, cells.join(' | '))))
  }
})

test('serving-line-at-the-door: near the end of the queue the slow copy does not wait longer than the fast one', () => {
  const { numbers, data } = built['serving-line-at-the-door']
  const { slowest_in_100_original_ms: original, slowest_in_100_compressed_ms: compressed, middle_original_ms: middle, middle_compressed_ms: small } = facts.first_word
  for (const [drawn, values] of [[data.original, original], [data.compressed, compressed], [data.middle, middle], [data.middleSmall, small]]) values.forEach((value, place) => near(drawn[place] * 1000, value, 5.01))
  // About 0.03 seconds longer for each further question: from one place to the next, for both.
  for (const values of [original, compressed]) {
    const steps = values.slice(1).map((value, place) => (value - values[place]) / (data.at[place + 1] - data.at[place]))
    assert.ok(steps.every((step) => step > 25 && step < 31), `${steps}`)
  }
  for (const place of [1, 2, 3]) assert.ok(compressed[place] <= original[place] && compressed[place] > 0.9 * original[place], `place ${place}`)
  // They do differ a lot in speed: the copy took fifteen times as long for all questions at once, and wrote long answers at less than a third of the speed at 64 at a time.
  assert.ok(atOnce.compressed_seconds / atOnce.original_seconds > 15)
  assert.ok(facts.long_answers.original_per_second[3] > 3 * facts.long_answers.compressed_per_second[3])
  assert.deepEqual([numbers.big, numbers.small, numbers.middle, numbers.middleSmall], ['1.9', '1.8', '0.56', '0.34'])
  assert.ok(middle.every((value, place) => value <= original[place]) && small.every((value, place) => value <= compressed[place]))
})

test('serving-price-and-answers: 10 of 11 above our model, and nine prices at one height', () => {
  const { numbers, data } = built['serving-price-and-answers']
  assert.equal(data.apis.length, 11)
  for (const api of apis) {
    // Counted apart: the right answers of each, and the questions only one of the two got right.
    assert.equal(api.right - right.original, api.only_api - api.only_ours, api.model)
    assert.ok(api.low < api.right && api.right < api.high && api.right + api.refused + api.cut <= atOnce.questions, api.model)
  }
  assert.equal(data.apis.filter((api) => api.won > api.lost).length, numbers.better)
  assert.deepEqual([numbers.better, numbers.apis, numbers.ours, numbers.best, numbers.refusedLow, numbers.refusedHigh], [10, 11, 2176, 2960, 7, 10])
  assert.equal(data.apis.find((api) => api.right < right.original).model, 'gpt-5.4-nano')
  // Our nine: eight runs on the server and the one with everything at once.
  const prices = [...served.original_not_reused, ...served.original_reused].map((row) => centsFor(row.per_second)).concat((1000 * atOnce.original_seconds) / atOnce.questions / SECONDS_FOR_A_CENT)
  assert.equal(data.ours.usd.length, numbers.ways)
  data.ours.usd.forEach((usd, way) => near(usd * 100, prices[way], 0.0051, `way ${way}`))
  assert.deepEqual([numbers.low, numbers.high], [1.1, 13.7])
  // Eight of the nine were timed with other questions, and nothing in this place has told that yet.
  assert.deepEqual([numbers.others, numbers.asked, numbers.before], [8, 256, '2021'])
  for (const [language, words] of [['ko', '나머지 8개는 2021년 문항 256개씩으로 시간만 쟀지만'], ['en', 'the other 8 were only timed, each with 256 questions from 2021']]) assert.ok(shown.get('serving-price-and-answers').words[language].caption.includes(words), language)
  assert.deepEqual([Math.min(...prices), Math.max(...prices)], [prices[8], prices[0]])
  assert.deepEqual([data.untuned.right, data.untuned.usd], [1904, 0.0112])
  // Above the text, where nothing has told yet what a content filter is.
  assert.equal(shown.get('serving-price-and-answers').at, 'top')
  assert.match(shown.get('serving-price-and-answers').words.ko.caption, /해로운 내용을 걸러 내는 장치/)
  assert.match(shown.get('serving-price-and-answers').words.en.caption, /content filter, which is meant to stop harmful material/)
  // "Even where our model is the cheapest": at its lowest price none of the APIs costs less.
  assert.ok(apis.every((api) => api.dollars * 100 > numbers.low))
  // Every step of the scale is there, on a phone too, or the price would not double from one to the next.
  for (const language of ['ko', 'en']) for (const width of [288, 343, 712, 940]) assert.deepEqual([...draw(shown.get('serving-price-and-answers').view(language).layout(width).draw()).matchAll(/>(1|2|4|8|16|32|64|128|256)</g)].map(([, step]) => Number(step)), [1, 2, 4, 8, 16, 32, 64, 128, 256], `${language} at ${width}`)
  // The axis does not begin at nothing, and says so.
  for (const language of ['ko', 'en']) assert.match(shown.get('serving-price-and-answers').words[language].labels.y, /1,800/)
  assert.ok([right.original, right.before_the_training, ...apis.map((api) => api.right)].every((value) => value > numbers.floor))
  const summary = elsewhere(`${R}/managed/compare_final_managed.json`)
  if (summary) {
    const { rows, pairs } = JSON.parse(summary)
    for (const api of apis) {
      const row = rows.find((one) => one.name === api.model)
      const pair = pairs.find((one) => one.a === 'midm_bf16_lora' && one.b === api.model)
      near((row.accuracy / 100) * 3009, api.right, 0.02, api.model)
      assert.deepEqual([row.usd_per_1k_questions, row.n_errors, pair.only_a_correct, pair.only_b_correct], [api.dollars, api.refused, api.only_ours, api.only_api], api.model)
    }
  }
})

/** How often chance alone splits so many changes at least as unevenly, by adding up logarithms. */
function byChance(lost, won) {
  const all = lost + won
  let ways = 0
  let total = 0
  for (let index = 0; index <= Math.min(lost, won); index += 1) {
    total += Math.exp(ways - all * Math.LN2)
    ways += Math.log(all - index) - Math.log(index + 1)
  }
  return Math.min(1, 2 * total)
}

test('serving-only-the-seed: none of the six gained 22 questions, or more than another seed did', () => {
  const { numbers, data } = built['serving-only-the-seed']
  const { rows, bar, questions, present_right: present } = facts.recipes
  assert.deepEqual(data.rows.map(({ lost, won }) => [lost, won]), rows.map(({ lost, won }) => [lost, won]))
  assert.equal(rows[0].change, 'seed')
  assert.deepEqual([numbers.seedLost, numbers.seedWon, numbers.seedAll, numbers.questions, numbers.recipes], [47, 61, 108, 1059, 6])
  assert.ok(bar.questions >= (questions * bar.points) / 100 && bar.questions - 1 < (questions * bar.points) / 100, 'the bar in whole questions')
  const net = rows.map(({ lost, won }) => won - lost)
  assert.deepEqual(net, [14, 2, 10, 14, -11, -7, 12])
  assert.ok(net.slice(1).every((value) => value < bar.questions && value <= net[0]))
  // By the rule, which picks a moment of each training, nobody reached the bar either, and the caption gives the range.
  const picked = rows.map(({ picked: [lost, won] }) => won - lost)
  assert.deepEqual(picked, [16, 2, 12, 14, -16, -4, 12])
  assert.ok(picked.every((value) => value < bar.questions))
  assert.deepEqual([numbers.seedPicked, numbers.pickedLow, numbers.pickedHigh], [16, 16, 14])
  for (const { change, lost, won, p } of rows) {
    near(byChance(lost, won), p, 0.0051, change)
    assert.ok(p > bar.p && lost <= present && won <= questions - present, change)
  }
  const changed = rows.slice(1).map(({ lost, won }) => lost + won).sort((a, b) => a - b)
  assert.deepEqual([numbers.least, numbers.most], [changed[0], changed[5]])
  assert.deepEqual([numbers.least, numbers.most], [108, 155])
  assert.equal(shown.get('serving-only-the-seed').view('en').total, sum(rows.map(({ lost, won }) => lost + won)))
  const summary = elsewhere(`${R}/sweep/summary_dev.json`)
  if (summary) {
    const arms = Object.values(JSON.parse(summary).arms)
    const both = (one) => [one.vs_reference_lora_path.only_a_correct, one.vs_reference_lora_path.only_b_correct]
    assert.deepEqual(arms.map((arm) => [both(arm.final_step), both(arm.picked)]), rows.map(({ lost, won, picked }) => [[lost, won], picked]))
    assert.ok(arms.every((arm) => !arm.final_step.vs_reference_lora_path.passes_gate && !arm.picked.vs_reference_lora_path.passes_gate))
  }
})

test('serving-idle-hours: at each stop, which APIs cost less than the day of the GPU', () => {
  const { numbers, data } = built['serving-idle-hours']
  const day = 24 * 6.98
  assert.deepEqual([numbers.day, data.dayUsd], ['167.52', Number(day.toFixed(2))])
  // The other way round: what the questions of a day would cost with the API, against the one price of the day.
  const cheaper = data.stops.map((stop) => apis.filter((api) => (api.dollars / 1000) * stop < day).length)
  assert.deepEqual(cheaper, [11, 11, 11, 11, 11, 11, 10, 9, 7, 4, 4, 1])
  assert.deepEqual([data.stops[data.start], cheaper[data.start], numbers.cheaper], [100_000, 10, 10])
  // The title says it by the second: a little more than one.
  assert.deepEqual([numbers.each, Math.floor(data.stops[data.start] / 86400)], [1, 1])
  // The drawing says the same at every stop of the scale.
  const chart = shown.get('serving-idle-hours')
  data.stops.forEach((stop, place) => {
    const price = day / stop >= 0.000995 ? `$${(1000 * day / stop).toFixed(2).replace(/\B(?=(?:\d{3})+\.)/g, ',')}` : `${(100_000 * day / stop).toFixed(1)}¢`
    // The price is that of 1,000 questions, not of the day, and the sentence says so: it is all a reader hears who cannot see the drawing.
    assert.equal(chart.view('en', place).alt, `At ${stop.toLocaleString('en-US')} questions a day, 1,000 questions cost ${price} on a GPU that stays on all day, and ${cheaper[place]} ${cheaper[place] === 1 ? 'API is' : 'APIs are'} cheaper.`)
    // Korean counts from ten thousand on in ten-thousands.
    const many = stop < 10_000 ? `${stop.toLocaleString('en-US')}문항` : `${stop / 10_000}만 문항`
    for (const text of [chart.view('ko', place).alt, chart.control('ko').says(place)]) assert.ok(text.startsWith(`하루 ${many}이면`), text)
  })
  for (const api of data.apis) near((apis.find((one) => one.model === api.model).dollars / 1000) * api.even, day, day * 0.01, api.model)
  // The scale ends where one GPU ends: the fastest run on the server, all day long.
  const fastest = Math.max(...served.original_reused.map((row) => row.per_second))
  assert.ok(data.stops.at(-1) <= fastest * 86400 && data.stops.at(-1) > fastest * 86400 - 10_000)
  assert.equal(data.stops.at(-1), 3_390_000)
  // The price of the day is that of the GPU alone.
  for (const [language, words] of [['ko', '저장 공간과 관리하는 사람의 품은 빼고'], ['en', 'without storage or the people who run it']]) assert.ok(chart.words[language].caption.includes(words), language)
  // That speed was measured for a few seconds only, and the caption says for how many.
  assert.deepEqual([numbers.asked, numbers.seconds], [256, (256 / fastest).toFixed(1)])
  assert.equal(numbers.seconds, '6.5')
  // Where the prices would meet beyond the end of the scale, one GPU could not take the questions: only with the cheapest API.
  for (const [language, beyond] of [['ko', '3,650,000 (한 장으로는 못 받음)'], ['en', '3,650,000 (too many for one GPU)']]) assert.deepEqual(chart.view(language, 0).table.rows.filter((row) => /\(/.test(row.at(-1) ?? '')).map((row) => [row[0], row.at(-1)]), [['GPT-5.4-nano', beyond]])
  const says = data.stops.map((_, place) => chart.control('en').says(place))
  assert.match(says[0], /less than 1 minute a day.*\$167\.52/)
  assert.match(says[data.start], /42 minutes a day.*\$1\.68/)
  assert.match(says.at(-1), /all day.*4\.9¢/)
  const table = elsewhere('docs/talk/04_cost_en.md')
  if (table) {
    const even = new Map(rowsOf(table).filter((cells) => cells.length === 5 && /^\$/.test(cells[2])).map((cells) => [cells[0], cells[3]]))
    for (const api of data.apis) {
      const [, digits, unit] = even.get(api.model).match(/^([\d.]+)(M|k)/)
      near(api.even / (unit === 'M' ? 1e6 : 1e3), Number(digits), unit === 'M' ? 0.0051 : 0.51, api.model)
    }
  }
})

test('a name stands beside its own number, and a colour has the name of what it stands for', () => {
  const view = (id) => shown.get(id).view('en')
  const rows = (id) => view(id).table.rows.map((row) => row.join(' | '))
  const keys = (id) => view(id).legend.filter(({ role }) => role).map(({ role, look, name }) => `${role}${look === 'outline' ? ', hollow' : ''}: ${name}`)
  assert.deepEqual(rows('serving-price-and-answers').filter((row) => /Luna|at once|one at a time|before/.test(row)), [
    'GPT-6 Luna | 2,887 | 8.4¢ | 50 | 761 | 8 | 13', 'Our model, one at a time, everything read every time | 2,176 | 13.7¢ |  |  |  | ', 'Our model, one at a time, beginning read once | 2,176 | 9.1¢ |  |  |  | ',
    'Our model, all at once, no server | 2,176 | 1.1¢ |  |  |  | ', 'Our model before the extra training | 1,904 | 1.1¢ |  |  |  | ',
  ])
  assert.deepEqual(keys('serving-price-and-answers'), ['c: API models', 'a: Our model on a rented GPU', 'a, hollow: Our model before the extra training'])
  assert.deepEqual(rows('serving-one-cent'), ['One at a time | 73', '+ shared beginning read once | 110', '+ 8 at a time | 202', 'All 3,009 at once, no server | 899'])
  assert.deepEqual(view('serving-same-questions-again').table.head, ['What was stored', 'Compressed copy', 'Original size'])
  assert.deepEqual(rows('serving-same-questions-again'), ['Nothing | 542 | 62', 'Shared beginning | 110 | 37', 'Whole question (sent before) | 43 | 37'])
  assert.deepEqual(rows('serving-in-time').slice(2, 4), ['8 at a time | once | 256 | 4.9 | 0.21 | 0.32', '8 at a time | every time | 256 | 7.4 | 0.29 | 0.49'])
  assert.deepEqual(keys('serving-in-time'), ['a: Answer in time', 'a, hollow: Late answer'])
  assert.deepEqual(keys('serving-line-at-the-door'), ['a: Original size', 'b: Compressed copy'])
  assert.equal(rows('serving-line-at-the-door').at(-1), '64 at a time | 1.89 | 1.76 | 0.56 | 0.34')
  assert.deepEqual(rows('serving-only-the-seed'), ['Only the seed | 47 | 61 | +14', 'Four rounds instead of two | 59 | 61 | +2', 'Four rounds, options shuffled | 64 | 74 | +10', 'Shuffled, smaller steps | 47 | 61 | +14', 'Shuffled, larger steps | 83 | 72 | −11', 'Shuffled, more of the smaller exams | 74 | 67 | −7', 'Also trained on its own explanations | 50 | 62 | +12'])
  assert.deepEqual(view('serving-only-the-seed').table.head.slice(1), ['Newly wrong', 'Newly right', 'Net change'])
  assert.deepEqual(keys('serving-idle-hours'), ['a: Our model, GPU on all day', 'c: APIs cheaper than the GPU', 'none: APIs that cost more'])
  // At the start one API costs more than the GPU, and its dot is the only one of that colour.
  assert.deepEqual(rows('serving-idle-hours').filter((row) => /Astra|Our model/.test(row)), ['GPT-6 Astra | 2,960 | $3.09 | 54,000', 'Our model, GPU on all day | 2,176 | $1.68 | '])
})
