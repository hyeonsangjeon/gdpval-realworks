/**
 * The charts of the note on thinking: is it worth paying an AI to think longer?
 * All but one are made from data/notes/charts/does-more-thinking-help.yaml, the
 * numbers taken out of the records of two other repositories. That one,
 * effort-never-arrived, counts ten experiments of this site, and the replaced
 * run of exp020 from that file.
 */
import { mean, median, sum } from 'd3-array'
import { PASS_MARK, must } from './sources.mjs'

const NOTE = 'does-more-thinking-help'
const WHEN = 'when-reasoning-pays-off'
/** From GPT-4o, which has no such setting, to the highest one of GPT-5.2. */
const STEP_SETTINGS = ['gpt-4o', 'none', 'low', 'medium', 'high', 'xhigh']
/** All settings one of the four models takes, from no thinking to the most. A seventh, minimal, is refused by every one of them. */
const PLACES = ['none', 'low', 'medium', 'high', 'xhigh', 'max']
/** Steps of "how much" for hidden tokens: from 1, 50, 100 and 200. */
const BANDS = [1, 50, 100, 200]
const EXAM_MODELS = ['gpt-5.6-sol', 'gpt-6.1-sol', 'gpt-6-astra', 'gpt-6-luna']
/** One of the 220 tasks is set aside before anything is counted. */
const NOT_USED = '0818571f'

const cents = (value) => Number(value.toFixed(2))
/** Dollars for a thousand requests like this one. */
const perThousand = ([read, written], [input, output]) => (read * input + written * output) / 1000

/** The requests with the questions that take several steps, by name. */
async function stepRequests(facts) {
  const { steps: { names, requests }, prices: { may } } = await facts(NOTE)
  must(requests.length === 360 && new Set(requests.map((one) => one.slice(0, 3).join())).size === 360, 'there are not three tries of twenty questions at six settings')
  return requests.map(([question, setting, attempt, read, written, hidden, tenths, end]) => ({ question: names[question], setting, attempt, hidden, tenths, end, dollars: perThousand([read, written], setting === 'gpt-4o' ? may['gpt-4o'] : may['gpt-5.2']) }))
}

export const charts = {
  'effort-every-request': async ({ facts, recordsIn }) => {
    const requests = await stepRequests(facts)
    recordsIn(WHEN, 'benchmarks/02-multi-step-reasoning')
    const at = (question, setting) => requests.filter((one) => one.question === question && one.setting === setting)
    const most = (question) => sum(at(question, 'xhigh'), (one) => one.hidden)
    const questions = [...new Set(requests.map((one) => one.question))].sort((a, b) => most(b) - most(a) || a.localeCompare(b, 'en'))
    // 0 to 4: right, with that much thinking. 5: wrong. 6: turned away.
    const stateOf = ({ hidden, end }) => (end === 'refused' ? 6 : end === 'wrong' ? 5 : BANDS.filter((from) => hidden >= from).length)
    must(requests.every((one) => one.end === 'right' || one.hidden === 0), 'a wrong answer had hidden tokens, and its square would not show them')
    const rightAt = (setting) => requests.filter((one) => one.setting === setting && one.end === 'right').length
    must(rightAt('none') === 60, 'GPT-5.2 missed a question at none')
    const missed = questions.filter((question) => at(question, 'gpt-4o').some((one) => one.end === 'wrong'))
    must(missed.every((question) => at(question, 'gpt-4o').every((one) => one.end === 'wrong')), 'GPT-4o got a question right in one try and wrong in another')
    return {
      numbers: { one: 1, thirty: 30, questions: questions.length, requests: requests.length, tries: 3, each: 60, model: 'gpt-5.2', older: 'gpt-4o', wrong: requests.filter((one) => one.setting === 'low' && one.end !== 'right').length, missed: missed.length, olderWrong: 60 - rightAt('gpt-4o'), from: BANDS[1], middle: BANDS[2], high: BANDS[3], upTo: BANDS[1] - 1, below: BANDS[2] - 1, under: BANDS[3] - 1 },
      data: { settings: STEP_SETTINGS, rows: questions.map((question) => ({ question, cells: STEP_SETTINGS.flatMap((setting) => at(question, setting).map(stateOf)), hidden: STEP_SETTINGS.flatMap((setting) => at(question, setting).map((one) => one.hidden)), tenths: STEP_SETTINGS.flatMap((setting) => at(question, setting).map((one) => one.tenths)) })) },
    }
  },

  'effort-price-of-a-request': async ({ facts, recordsIn }) => {
    const requests = (await stepRequests(facts)).filter((one) => one.setting !== 'gpt-4o')
    recordsIn(WHEN, 'benchmarks/02-multi-step-reasoning')
    const settings = STEP_SETTINGS.slice(1)
    const rows = settings.map((setting) => {
      const own = requests.flatMap((one, index) => (one.setting === setting ? [{ ...one, index }] : []))
      const asked = own.filter((one) => one.end !== 'refused')
      // The request that was turned away cost nothing. It counts in the average, as it would in a bill.
      return { setting, values: asked.map((one) => [one.index, Number(one.dollars.toFixed(3))]), lane: own.filter((one) => one.end === 'refused').map((one) => one.index), average: cents(mean(own, (one) => one.dollars)), middle: cents(median(own, (one) => one.dollars)) }
    })
    const questions = [...new Set(requests.map((one) => one.question))]
    const [none, xhigh] = ['none', 'xhigh'].map((setting) => rows.find((row) => row.setting === setting))
    const plain = new Map(requests.filter((one) => one.setting === 'none' && one.attempt === 1).map((one) => [one.question, one.dollars]))
    const times = (own) => Math.max(...own.filter((one) => one.setting === 'xhigh').map((one) => one.dollars / plain.get(one.question)))
    const longest = requests.flatMap((one, index) => (one.question === 'weekday' && one.setting === 'xhigh' ? [index] : []))
    return {
      numbers: { thirty: 30, model: 'gpt-5.2', requests: requests.length, thousand: 1000, averageNone: none.average, averageXhigh: xhigh.average, most: Math.floor(times(requests)), without: Math.round(times(requests.filter((one) => one.question !== 'weekday'))), questions: questions.length, named: longest.length },
      data: { settings, questions, rows, longest, requests: requests.map((one) => [questions.indexOf(one.question), settings.indexOf(one.setting), one.attempt, one.hidden]) },
    }
  },

  'effort-same-setting': async ({ facts, recordsIn }) => {
    const { steps, short, takes, days } = await facts(NOTE)
    recordsIn(WHEN, 'reruns/01-short-factual-2026-11')
    recordsIn(WHEN, 'benchmarks/01-short-factual')
    recordsIn(WHEN, 'benchmarks/02-multi-step-reasoning')
    /** [place of the setting, requests of 60 with any hidden token] */
    const several = { model: 'gpt-5.2', points: takes['gpt-5.2'].map((setting) => [PLACES.indexOf(setting), steps.requests.filter((one) => one[1] === setting && one[5] > 0).length]) }
    const brief = ['gpt-5.2', 'gpt-5.6-sol', 'gpt-6.2-sol', 'gpt-6.2-astra'].map((model) => ({ model, points: short.settings.filter((row) => row[1] === model).map(([, , setting, asked, thought]) => { must(asked === 60, `${model} was not asked 60 times at ${setting}`); return [PLACES.indexOf(setting), thought] }) }))
    const lines = [several, ...brief]
    must(lines.every(({ model, points }) => points.map(([place]) => PLACES[place]).join() === takes[model].join()), 'a model was not asked at every setting it takes')
    const thoughtAt = (line, setting) => line.points.find(([place]) => place === PLACES.indexOf(setting))[1]
    const newest = brief.slice(2)
    must(newest.every((line) => thoughtAt(line, 'max') === 60 && thoughtAt(line, 'low') === 0), 'the GPT-6.2 models do not go from no request to all of them')
    return {
      numbers: { each: 60, model: 'gpt-5.2', short: thoughtAt(brief[0], 'xhigh'), several: thoughtAt(several, 'xhigh'), all: thoughtAt(newest[0], 'max'), middle: 'gpt-5.6-sol', sol: 'gpt-6.2-sol', astra: 'gpt-6.2-astra', newer: brief.length - 1, spring: `--${days.short.may[0].slice(5, 7)}`, autumn: `--${days.short.november[0].slice(5, 7)}` },
      data: { places: PLACES, lines, takes: brief.map(({ model }) => ({ model, yes: PLACES.map((place) => takes[model].includes(place)) })) },
    }
  },

  'effort-lost-points': async ({ facts, recordsIn }) => {
    const { short: { names, settings, lost, 'same-words': same } } = await facts(NOTE)
    recordsIn(WHEN, 'reruns/01-short-factual-2026-11')
    recordsIn(WHEN, 'benchmarks/01-short-factual')
    const answers = sum(settings, (row) => row[3])
    must(sum(settings, (row) => row[3] * 2 - row[9]) === sum(lost, (row) => 2 - row[5]), 'the points taken off are not those of the answers in the list')
    const items = (question, met) => lost.flatMap(([id, , model, setting, attempt, points, reason, own], index) => (names[id] === question && own === met ? [{ index, model, setting, attempt, points, reason }] : []))
    const met = ['weather', 'sum', 'login', 'meeting', 'minutes'].map((question) => ({ question, items: items(question, true) }))
    const missed = [{ question: 'login', items: items('login', false) }]
    must([...met, ...missed].flatMap((row) => row.items).length === lost.length && missed[0].items.every((item) => item.model === 'gpt-4o'), 'an answer has no place, or another model than GPT-4o left something out')
    const thinkers = settings.filter((row) => row[1] !== 'gpt-4o')
    must(thinkers.every((row) => row[10] === row[3]), 'an answer of a model with the setting did not meet the rule')
    return {
      numbers: { answers, lost: lost.length, met: sum(met, (row) => row.items.length), missed: missed[0].items.length, full: 2, grader: 'gpt-4o', degrees: 22, weather: sum(same.weather), weatherLost: met[0].items.length, sentence: met[0].items.filter((item) => item.reason === 'one-sentence').length },
      data: { met, missed },
    }
  },

  'effort-never-arrived': async ({ run, tasks, facts }) => {
    const { 'first-exp020': first } = await facts(NOTE)
    const used = tasks().filter((task) => task.id !== NOT_USED)
    const passed = (id) => { const one = run(id); return used.filter((task) => one.score(task.id) >= PASS_MARK).length }
    must(first.tasks === used.length, 'the replaced run was counted over other tasks')
    const row = (model, ids) => ({ model, runs: ids.map(([id, label]) => { must(run(id).model === model, `${id} was not run with ${model}`); return { id, label, day: run(id).date, passed: passed(id) } }) })
    const rows = [
      row('gpt-5.2-chat', [['exp017', 'high'], ['exp018', 'medium'], ['exp019', 'low'], ['exp020', 'left-out']]),
      row('gpt-5.4-mini', [['exp021', 'high'], ['exp022', 'medium'], ['exp023', 'low'], ['exp024', 'left-out']]),
      row('gpt-5.4', [['exp013', 'high'], ['exp014', 'medium']]),
    ]
    rows[0].runs.push({ id: 'exp020', label: 'earlier', day: first.day, passed: first.passed })
    const [high, medium, low, leftOut] = rows[0].runs.map((one) => one.passed)
    const spread = rows.map(({ runs }) => Math.max(...runs.map((one) => one.passed)) - Math.min(...runs.map((one) => one.passed)))
    must(Math.max(...spread) === spread[0], 'another model has the runs that lie furthest apart')
    return {
      numbers: { tasks: used.length, pass: PASS_MARK, best: 10, most: spread[0], high, medium, low, leftOut, first: first.passed, runs: rows.flatMap((one) => one.runs).length, model: 'gpt-5.2-chat', from: 150, about: 10, fewer: rows[2].model },
      data: { rows, from: 150, to: 170 },
    }
  },

  'effort-long-thinking': async ({ facts, recordsIn }) => {
    const { exam } = await facts(NOTE)
    recordsIn('tune-shrink-serve', 'quantization/results/kormedmcqa_midm/managed')
    const { stops } = exam
    const rows = EXAM_MODELS.map((model) => {
      const { answered, wrong, from, 'at-once': atOnce } = exam[model]
      must(wrong.length === answered - atOnce[1] - exam[model].thought[1], `${model}: wrong answers are missing`)
      // Answers and wrong answers with 0, 1 to 49, 50 to 99, 100 to 199 and 200 hidden tokens or more.
      const upwards = [answered, answered - atOnce[0], ...[50, 100, 200].map((stop) => from[stops.indexOf(stop)])]
      const wrongFrom = [0, 1, 50, 100, 200].map((stop) => wrong.filter((hidden) => hidden >= stop).length)
      const bands = upwards.map((count, index) => [count - (upwards[index + 1] ?? 0), wrongFrom[index] - (wrongFrom[index + 1] ?? 0)])
      return { model, answered, wrong, from, found: stops.map((stop) => wrong.filter((hidden) => hidden >= stop).length), bands }
    })
    const share = ([answers, wrong]) => (100 * wrong) / answers
    const below = rows.map(({ bands }) => share([bands[0][0] + bands[1][0], bands[0][1] + bands[1][1]]))
    const above = rows.map(({ bands }) => share(bands[4]))
    must(below.every((one) => one < 1), 'below 50 hidden tokens more than 1 answer in 100 was wrong')
    const start = stops.indexOf(100)
    const sol = rows[0]
    return {
      numbers: { questions: 3009, answered: sol.answered, wrong: sum(rows, (row) => row.wrong.length), models: rows.length, stop: stops[start], sol: sol.model, look: sol.from[start], found: sol.found[start], solWrong: sol.wrong.length, few: 50, many: 200, hundred: 100, least: Math.round(Math.min(...above)), highest: Math.round(Math.max(...above)), one: 1, limit: 2048, luna: 'gpt-6-luna' },
      data: { stops, start, rows },
    }
  },
}
