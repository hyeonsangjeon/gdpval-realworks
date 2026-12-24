import { must } from './sources.mjs'

// The numbers of this note come from another public repository of ours. data/notes/charts/<slug>.yaml holds what was taken
// out of its records, and scripts/note-charts/extracts/<slug>.mjs how. Here they become prices and squares.
const SLUG = 'is-your-own-gpu-cheaper'
const records = async ({ facts, recordsIn }) => { recordsIn('tune-shrink-serve', 'quantization/results/kormedmcqa_midm'); return facts(SLUG) }
const round = (value, digits) => Number((value + 1e-9).toFixed(digits))

/** Dollars for 1,000 questions at so many questions a second, with a GPU that never waits. */
const dollars = (all, perSecond) => (all.price.gpu_hour / 3600 / perSecond) * 1000
const cents = (all, perSecond) => round(100 * dollars(all, perSecond), 1)
const at = (rows, count) => { const row = rows.find((one) => one.at_once === count); must(row, `no run with ${count} at a time`); return row }
/** Questions a second when all of them are handed over at once: the run whose answers were counted. */
const allAtOnce = (all) => all.at_once.questions / all.at_once.original_seconds
const COUNTS = [1, 8, 32, 64]

export const charts = {
  'serving-price-and-answers': async (ask) => {
    const all = await records(ask)
    const { original_not_reused: off, original_reused: on } = all.served
    const ours = [...off, ...on].map((row) => round(dollars(all, row.per_second), 4))
    const best = round(dollars(all, allAtOnce(all)), 4)
    const refused = all.apis.map((api) => api.refused)
    const floor = 1800
    must(all.right.before_the_training > floor && all.apis.every((api) => api.right > floor), 'the axis begins under every dot')
    return {
      numbers: {
        questions: all.at_once.questions, apis: all.apis.length, better: all.apis.filter((api) => api.right > all.right.original).length, ways: ours.length + 1, ours: all.right.original,
        best: Math.max(...all.apis.map((api) => api.right)), refusedLow: Math.min(...refused), refusedHigh: Math.max(...refused), low: round(100 * best, 1), high: round(100 * Math.max(...ours), 1),
        day: all.price.apis_read_on, year: '2026', thousand: 1000, at: 8, more: 32, most: 64, floor, others: ours.length, asked: all.served.questions, before: '2021',
      },
      data: {
        apis: all.apis.map(({ model, dollars: usd, right, only_ours: lost, only_api: won, refused: stopped, cut }) => ({ model, usd, right, lost, won, stopped, cut })),
        ours: { right: all.right.original, usd: [...ours, best] },
        floor,
        untuned: { right: all.right.before_the_training, usd: round(dollars(all, all.at_once.questions / all.right.before_the_training_seconds), 4) },
      },
    }
  },
  'serving-one-cent': async (ask) => {
    const all = await records(ask)
    const { original_not_reused: off, original_reused: on } = all.served
    const forOneCent = (perSecond) => Math.round(0.01 / (dollars(all, perSecond) / 1000))
    const rows = [['one', at(off, 1).per_second], ['reuse', at(on, 1).per_second], ['eight', at(on, 8).per_second], ['batch', allAtOnce(all)]].map(([key, perSecond]) => ({ key, questions: forOneCent(perSecond) }))
    const timings = all.at_once.every_timing_of_the_original_size
    return {
      numbers: {
        cent: 1, few: rows[0].questions, reuse: rows[1].questions, eight: rows[2].questions, many: rows[3].questions, at: 8, all: all.at_once.questions, asked: all.served.questions,
        seconds: ((0.01 / all.price.gpu_hour) * 3600).toFixed(1), hour: all.price.gpu_hour.toFixed(2), timed: timings.length, fast: Math.min(...timings).toFixed(1), slow: Math.max(...timings).toFixed(1), before: '2021', from: '2022', to: '2024',
      },
      data: { rows },
    }
  },
  'serving-same-questions-again': async (ask) => {
    const { first_word: word, served } = await records(ask)
    const [original, compressed] = [word.original, word.compressed].map((values) => values.map((value) => Math.round(value)))
    must(compressed[2] < 1.3 * original[2] && compressed[1] > 2.5 * original[1], 'the two models are alike only where the whole question is stored')
    return {
      numbers: { nothing: compressed[0], shared: compressed[1], all: compressed[2], nothingBig: original[0], sharedBig: original[1], allBig: original[2], times: Math.round(compressed[1] / original[1]), asked: served.questions, wrong: '2026-11-11', right: '2026-11-14' },
      data: { original, compressed },
    }
  },
  'serving-in-time': async (ask) => {
    const all = await records(ask)
    const lines = (rows) => ({ cents: COUNTS.map((count) => cents(all, at(rows, count).per_second)), wait: COUNTS.map((count) => round(at(rows, count).whole_s, 2)), slowest: COUNTS.map((count) => round(at(rows, count).whole_99_s, 2)), inTime: COUNTS.map((count) => at(rows, count).in_time) })
    const [on, off] = [lines(all.served.original_reused), lines(all.served.original_not_reused)]
    must(on.cents.slice(2).every((value) => value > on.cents[1]) && on.inTime[3] === 0, 'past eight at a time it gets no cheaper, and later')
    return {
      numbers: {
        first: 1, whole: 2, at: 8, more: 32, most: 64, asked: all.served.questions, thousand: 1000, hundred: 100, ninetynine: 99, inTimeMore: on.inTime[2],
        one: on.cents[0], cheap: on.cents[1], mid: on.cents[2], dear: on.cents[3],
      },
      data: { asked: all.served.questions, at: COUNTS, on, off },
    }
  },
  'serving-line-at-the-door': async (ask) => {
    const { first_word: word, served } = await records(ask)
    const seconds = (values) => values.map((value) => round(value / 1000, 2))
    const [original, compressed] = [word.slowest_in_100_original_ms, word.slowest_in_100_compressed_ms].map(seconds)
    const [middle, middleSmall] = [word.middle_original_ms, word.middle_compressed_ms].map(seconds)
    const each = [original, compressed].flatMap((values) => values.slice(1).map((value, index) => value / COUNTS[index + 1]))
    must(each.every((value) => value.toFixed(2) === '0.03'), 'every further question makes the wait 0.03 s longer, with both models')
    must(compressed.slice(1).every((value, index) => value <= original[index + 1]) && middleSmall[3] < middle[3], 'the slow copy does not wait longer')
    return {
      numbers: { most: 64, big: original[3].toFixed(1), small: compressed[3].toFixed(1), of: 100, ninetynine: 99, middle: middle[3].toFixed(2), middleSmall: middleSmall[3].toFixed(2), asked: served.questions, day: '2026-11-11' },
      data: { at: COUNTS, original, compressed, middle, middleSmall },
    }
  },
  'serving-only-the-seed': async (ask) => {
    const { recipes } = await records(ask)
    const keys = { seed: 's0', 'four-rounds': 's1', 'options-shuffled': 's2', 'smaller-steps': 's3', 'larger-steps': 's4', 'smaller-exams-more-often': 's5', 'own-explanations': 's8' }
    const rows = recipes.rows.map(({ change, lost, won }) => ({ key: keys[change], lost, won }))
    must(rows.length === 7 && recipes.rows.every(({ lost, won, picked }) => won - lost < recipes.bar.questions && picked[1] - picked[0] < recipes.bar.questions), 'none of them cleared the bar, at its end or at its best moment')
    const changed = rows.slice(1).map(({ lost, won }) => lost + won)
    const [seedPicked, ...picked] = recipes.rows.map((row) => row.picked[1] - row.picked[0])
    must(seedPicked > 0 && Math.min(...picked) < 0 && Math.max(...picked) > 0, 'by the rule some ended lower and some higher')
    return {
      numbers: { questions: recipes.questions, recipes: changed.length, least: Math.min(...changed), most: Math.max(...changed), seedLost: rows[0].lost, seedWon: rows[0].won, seedAll: rows[0].lost + rows[0].won, bar: recipes.bar.questions, points: recipes.bar.points.toFixed(1), seedPicked, pickedLow: -Math.min(...picked), pickedHigh: Math.max(...picked), later: '2022', last: '2024' },
      data: { rows },
    }
  },
  'serving-idle-hours': async (ask) => {
    const all = await records(ask)
    const day = all.price.gpu_hour * 24
    const perSecond = Math.max(...all.served.original_reused.map((row) => row.per_second))
    const most = Math.floor((perSecond * 86400) / 10000) * 10000
    const stops = [1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000, 2000000, most]
    const start = stops.indexOf(100000)
    return {
      numbers: {
        each: Math.round(stops[start] / 86400), apis: all.apis.length, cheaper: all.apis.filter((api) => api.dollars < (day / stops[start]) * 1000).length, day: day.toFixed(2), hour: all.price.gpu_hour.toFixed(2), perSecond: perSecond.toFixed(1),
        asked: all.served.questions, seconds: (all.served.questions / perSecond).toFixed(1), questions: all.at_once.questions, thousand: 1000,
      },
      data: { stops, start, dayUsd: round(day, 2), perSecond: round(perSecond, 3), ours: all.right.original, apis: all.apis.map(({ model, dollars: usd, right }) => ({ model, usd, right, even: Math.round(day / usd) * 1000 })) },
    }
  },
}
