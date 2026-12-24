// Counts the numbers of the seven charts again: from the data file, but by another way than the build, and against the totals
// the two repositories publish themselves. Those stand in the file too (`small_published`, `large_published`), and the build does not use them.
// Whether the file says what the records say is checked in note-charts-extracts.test.mjs.
import assert from 'node:assert/strict'
import test from 'node:test'
import YAML from 'yaml'

import { builtCharts, everyChartIsRecounted, shownCharts } from '../note-charts-set.mjs'
import { readRepoFile } from '../note-text.mjs'

const SLUG = 'when-an-ai-never-finishes'
everyChartIsRecounted(SLUG, import.meta.url)

const [facts, charts, shown] = await Promise.all([readRepoFile(`data/notes/charts/${SLUG}.yaml`).then(YAML.parse), builtCharts(SLUG), shownCharts(SLUG)])
const sum = (list, of = (one) => one) => list.reduce((total, one) => total + of(one), 0)
const near = (value, wanted, within, what) => assert.ok(Math.abs(value - wanted) <= within, `${what}: ${value} and not ${wanted}`)
const middle = (values) => { const own = [...values].sort((a, b) => a - b); return own.length % 2 ? own[(own.length - 1) / 2] : (own[own.length / 2 - 1] + own[own.length / 2]) / 2 }
const drawing = (id) => shown.find((chart) => chart.id === id)

// ── The small test ──
const small = facts.short_runs.map(([question, setup, attempt, calls, uses, first, again, later, written, hidden, points]) => {
  const [read, wrote] = facts.prices[setup === 'gpt-4o' ? 'gpt-4o' : 'gpt-5.2']
  // Dollars for 1,000 runs: all it read and all it wrote, whatever it was.
  return { question, setup, attempt, calls, uses, first, again, read: first + again + later, wrote: written + hidden, hidden, points, reading: read / 1000, usd: ((first + again + later) * read + (written + hidden) * wrote) / 1000 }
})
const setups = ['gpt-4o', 'none', 'low', 'medium', 'high', 'xhigh']

test('the file holds the small test as its repository publishes it: tokens, dollars and points of every setup', () => {
  assert.equal(small.length, 360)
  for (const [setup, count, read, written, hidden, usd, points] of facts.small_published) {
    const all = small.filter((run) => run.setup === setup)
    assert.equal(all.length, 60)
    // The repository leaves out one run of "low" that took unusually long: the first attempt at question 18. The note counts it.
    const own = count === 60 ? all : all.filter((run) => !(run.question === 18 && run.attempt === 1))
    assert.equal(own.length, count, setup)
    near(sum(own, (run) => run.read) / count, read, 1e-5, `${setup}, read`)
    near(sum(own, (run) => run.wrote) / count, written, 1e-5, `${setup}, written`)
    near(sum(own, (run) => run.hidden) / count, hidden, 1e-5, `${setup}, hidden`)
    near(sum(own, (run) => run.usd) / count / 1000, usd, 1e-6, `${setup}, dollars`)
    near(sum(own, (run) => run.points) / count, points, 1e-5, `${setup}, points`)
  }
  assert.equal(facts.small_published.length, setups.length)
})

test('agent-one-run-call-by-call: the bars are four recorded runs, and every later call pays most for text sent before', () => {
  const { numbers, data } = charts['agent-one-run-call-by-call']
  assert.deepEqual(data.rows.map((row) => [row.question, row.calls.length]), [[5, 1], [7, 2], [17, 3], [18, 5]])
  const [read, wrote] = facts.prices['gpt-5.2']
  facts.examples.forEach(([question, setup, attempt, calls], index) => {
    const run = small.find((one) => one.question === question && one.setup === setup && one.attempt === attempt)
    assert.deepEqual([calls.length, sum(calls, ([tokens]) => tokens), sum(calls, ([, tokens]) => tokens)], [run.calls, run.read, run.wrote], `question ${question}`)
    assert.equal(sum(data.rows[index].calls, (call) => call.tokens[0]), run.again)
    const usd = sum(calls, ([tokens, written]) => tokens * read + written * wrote) / 1000
    assert.equal(data.rows[index].cost, usd.toFixed(2))
    near(sum(data.rows[index].calls, (call) => call.again + call.first + call.written), usd, 5e-4, `question ${question}, dollars`)
    for (const call of data.rows[index].calls.slice(1)) assert.ok(call.again > call.first && call.again > call.written)
  })
  // The most expensive kind of question here costs more than six times the cheapest, as the text says.
  assert.ok(Number(numbers.costD) / Number(numbers.costA) > 6)
  assert.deepEqual([numbers.costA, numbers.costB, numbers.costC, numbers.costD], ['1.05', '2.49', '4.67', '6.91'])
  const longest = small.find((run) => run.question === 18 && run.setup === 'none' && run.attempt === 3)
  assert.equal(numbers.inFive, Math.round((longest.again * longest.reading / longest.usd) * 100))
  assert.equal(numbers.inAll, Math.round((sum(small, (run) => run.again * run.reading) / sum(small, (run) => run.usd)) * 100))
  const firsts = facts.examples.map(([, , , [[tokens]]]) => tokens)
  assert.deepEqual([numbers.low, numbers.high], [Math.min(...firsts), Math.max(...firsts)])
  assert.equal(numbers.words, Math.max(...facts.questions.filter(([question]) => [5, 7, 17, 18].includes(question)).map(([, , words]) => words)))
})

test('agent-360-runs: the cost goes by the number of calls, hardly by the setting, and only two questions were ever missed', () => {
  const { numbers, data } = charts['agent-360-runs']
  assert.deepEqual(data.setups.map(({ setup, passed }) => [setup, passed]), [['gpt-4o', 54], ['none', 59], ['low', 60], ['medium', 59], ['high', 59], ['xhigh', 60]])
  for (const { setup, runs, average } of data.setups) {
    const own = small.filter((run) => run.setup === setup)
    // A request that was refused left no usage. What it cost is not known, so it is not counted as nothing.
    const priced = own.filter((run) => run.calls)
    assert.deepEqual([average, priced.length], [(sum(priced, (run) => run.usd) / priced.length).toFixed(2), setup === 'high' ? 59 : 60], setup)
    runs.forEach(([step, usd, calls, points], place) => {
      const run = own[place]
      assert.deepEqual([calls, points, step === null], [run.calls, run.points, run.calls === 0], `${setup}, place ${place}`)
      near(usd, run.usd, 6e-5, `${setup}, place ${place}`)
      // One call is the first step and two calls the second, without an exception.
      if (step !== null) assert.deepEqual([step === 0, step === 1, step], [calls === 1, calls === 2, [2, 3.5, 5.5, 8, 11].filter((bound) => run.usd >= bound).length], `${setup}, place ${place}`)
    })
  }
  assert.deepEqual([numbers.once, numbers.twice], [1, 2].map((calls) => small.filter((run) => run.calls === calls).length))
  // No cost lies so near a bound that another rounding would put it into another step.
  for (const run of small.filter((one) => one.calls)) for (const bound of [2, 3.5, 5.5, 8, 11]) assert.ok(Math.abs(run.usd / bound - 1) > 0.002, `${run.usd} is next to ${bound}`)
  // The share between the groups, reckoned from what is left within them.
  const known = small.filter((run) => run.setup !== 'gpt-4o' && run.calls)
  const spread = (own) => { const mean = sum(own, (run) => run.usd) / own.length; return sum(own, (run) => (run.usd - mean) ** 2) }
  const left = (key) => sum([...new Set(known.map((run) => run[key]))], (value) => spread(known.filter((run) => run[key] === value))) / spread(known)
  assert.deepEqual([numbers.counted, numbers.byCalls, numbers.bySetup], [known.length, Math.round((1 - left('calls')) * 100), Math.round((1 - left('setup')) * 100)])
  const several = facts.questions.filter(([, tools]) => tools > 1).map(([question]) => question)
  const total = (setup, wanted) => sum(small.filter((run) => run.setup === setup && several.includes(run.question) === wanted), (run) => run.usd)
  assert.deepEqual([numbers.moreSeveral, numbers.moreOthers], [true, false].map((wanted) => Math.round((total('xhigh', wanted) / total('none', wanted) - 1) * 100)))
  assert.deepEqual([numbers.several, numbers.others, data.blocks], [several.length, 20 - several.length, [6, 8, 6]])
  const missed = small.filter((run) => run.points < 2)
  assert.deepEqual([numbers.missed, [...new Set(missed.map((run) => run.question))], numbers.empty], [missed.length, data.hard, small.filter((run) => !run.calls).length])
  assert.ok(missed.some((run) => !run.calls), 'the run without a usage passed')
})

test('agent-one-question: all began with the same words, and what the tools said made three calls into five', () => {
  const { numbers, data } = charts['agent-one-question']
  const own = small.filter((run) => run.question === 18)
  assert.equal(own.length, 18)
  facts.question_18.forEach(([, setup, attempt, uses, points], place) => {
    const run = own[place]
    assert.deepEqual([setup, attempt, uses.length, points], [run.setup, run.attempt, run.uses, run.points])
    assert.equal(run.calls, uses.length ? uses.length + 1 : 0, 'one call for each tool, and one for the answer')
  })
  // "Right, half credit": the one run between them had the right number. Every pass has it, and no other miss.
  assert.ok(facts.question_18.every(([, , , , points, right]) => right === Number(points > 0)))
  assert.ok(!facts.told.calculator.includes('floor') && facts.told.at_the_end.startsWith('rounded down'))
  const ended = (wanted) => facts.question_18.filter(([, , , uses]) => uses.join() === wanted).length
  assert.deepEqual([numbers.begun, numbers.found, numbers.refused], [18 - ended(''), ended('nothing,found,refused,calculated') + ended('nothing,found,calculated'), ended('nothing,found,refused,calculated')])
  assert.equal(numbers.found + ended('nothing,nothing') + ended('nothing,nothing,calculated') + ended(''), 18)
  assert.deepEqual(data.paths.map(({ through, tasks }) => [through.join(''), tasks.length]), [['0000', 11], ['0001', 1], ['0010', 1], ['0122', 4], ['1232', 1]])
  assert.deepEqual([...data.paths.flatMap((path) => path.tasks)].sort((a, b) => a - b), Array.from({ length: 18 }, (_, run) => run))
  for (const { through, tasks } of data.paths) for (const run of tasks) assert.equal(through[3], 2 - facts.question_18[run][4])
  // The words of the caption: what was searched for, and what it is stored under.
  const { first: [searched, ...others], title: [stored] } = facts.searched
  assert.deepEqual([others, searched, stored], [[], 'number of employees at Helio Robotics', 'employees at Helio Robotics'])
  for (const language of ['ko', 'en']) for (const words of [searched, stored]) assert.ok(drawing('agent-one-question').words[language].caption.includes(`"${words.replace('Helio Robotics', '…')}"`), words)
  // Look it up, work it out, answer. The failed search and the refused formula each added a call.
  assert.deepEqual([numbers.needed, numbers.took], [3, 3 + ['nothing', 'refused'].length])
  assert.ok(own.filter((run) => facts.question_18.some(([, setup, attempt, uses]) => setup === run.setup && attempt === run.attempt && uses.includes('refused'))).every((run) => run.calls === numbers.took))
  const others18 = small.filter((run) => run.setup !== 'gpt-4o' && run.question !== 18)
  assert.deepEqual([numbers.others, others18.every((run) => run.points === 2)], [others18.length, true])
  const dearest = small.reduce((most, run) => (run.usd > most.usd ? run : most))
  assert.deepEqual([dearest.question, dearest.setup, dearest.attempt, dearest.hidden], [18, 'high', 2, numbers.thinking])
})

// ── The computer tasks ──
const [full, discount, wrote] = facts.prices['gpt-5.4']
const usd = (read, cached, written) => (read * full - cached * (full - discount) + written * wrote) / 1e6
const graded = facts.graded.map(([task, way, calls, read, cached, written, passed, , pieces, before, after]) => ({ task: facts.tasks[task], way, calls, read, cached, written, passed, pieces, before, after, usd: usd(read, cached, written) }))
const others = facts.others.map(([task, way, calls, read, cached, written, end]) => ({ task, way, calls, read, cached, written, end, usd: usd(read, cached, written) }))
const cutOff = facts.cut_off.map(([task, way, calls, dollars, why]) => ({ task, way, calls, usd: dollars, why }))
const WAYS = ['none', 'squeez', 'Headroom', 'LLMLingua-2']

test('the file holds the computer tasks as their repository publishes them: every way, and the two totals', () => {
  assert.equal(graded.length, 104)
  for (const [name, passed, calls, read, cached, written, dollars, changed] of facts.large_published.by_way) {
    const own = graded.filter((run) => WAYS[run.way] === name)
    assert.deepEqual([own.length, sum(own, (run) => run.passed), sum(own, (run) => run.calls), sum(own, (run) => run.read), sum(own, (run) => run.cached), sum(own, (run) => run.written), own.filter((run) => run.pieces).length], [26, passed, calls, read, cached, written, changed], name)
    near(sum(own, (run) => run.usd), dollars, 1e-5, name)
  }
  assert.deepEqual([sum(graded, (run) => run.before), sum(graded, (run) => run.after)], facts.large_published.pieces)
  near(sum(graded, (run) => run.usd), facts.large_published.graded_usd, 1e-5, 'the graded runs')
  near(sum(others.filter((run) => run.end === 'no-grade'), (run) => run.usd), facts.large_published.unfinished_usd, 1e-9, 'the runs that never finished')
  assert.ok(cutOff.every((run) => !others.some((other) => other.task === run.task)))
})

test('agent-text-removed: with nothing removed the cost went as far apart as with text removed', () => {
  const { numbers, data } = charts['agent-text-removed']
  const times = graded.filter((run) => run.way).map((run) => ({ ...run, times: run.usd / graded.find((one) => one.task === run.task && !one.way).usd, less: (run.before - run.after) / (run.read + run.before - run.after) }))
  const rows = [times.filter((run) => run.before === run.after), times.filter((run) => run.before > run.after && run.less < 0.01), times.filter((run) => run.less >= 0.01)]
  assert.deepEqual(rows.map((row) => row.length), [55, 18, 5])
  rows.forEach((row, index) => {
    assert.deepEqual(data.rows[index].values.map(([, value]) => value), row.map((run) => Number(run.times.toFixed(3))), `row ${index}`)
    near(data.rows[index].middle, middle(row.map((run) => run.times)), 6e-4, `row ${index}, the middle`)
    assert.deepEqual([numbers[`less${'ABC'[index]}`], numbers[`more${'ABC'[index]}`]], [row.filter((run) => run.times < 1).length, row.filter((run) => run.times > 1).length])
    // "However much text was removed": in every row some cost less and some more.
    assert.ok(numbers[`less${'ABC'[index]}`] > 0 && numbers[`more${'ABC'[index]}`] > 0)
  })
  assert.ok(Math.max(...rows[1].map((run) => run.less)) < 0.01 && Math.min(...rows[2].map((run) => run.less)) > 0.0185)
  assert.deepEqual([numbers.low, numbers.high], [Number((Math.min(...rows[2].map((run) => run.less)) * 100).toFixed(1)), Math.round(Math.max(...rows[2].map((run) => run.less)) * 100)])
  const [before, after] = facts.large_published.pieces
  const read = sum(rows.slice(1).flat(), (run) => run.read)
  assert.deepEqual([numbers.cut, numbers.all, numbers.cents], [Math.round((1 - after / before) * 100), (((before - after) / (read + before - after)) * 100).toFixed(1), Math.round(((before - after) * full) / 1e4)])
  const farthest = times.reduce((most, run) => (run.times > most.times ? run : most))
  assert.deepEqual([farthest.task, farthest.before, Math.round(farthest.times)], ['gcode-to-text', 0, numbers.most])
})

const ended = [
  ...graded.map((run) => ({ ...run, end: run.passed ? 'passed' : 'not-passed' })), ...others, ...cutOff.map((run) => ({ ...run, end: 'no-grade' })),
]

test('agent-same-task-other-runs: in each of the six tasks every run without a grade cost more than every graded one', () => {
  const { numbers, data } = charts['agent-same-task-other-runs']
  const tasks = [...new Set(ended.filter((run) => run.end === 'no-grade').map((run) => run.task))]
  const both = tasks.filter((task) => ended.some((run) => run.task === task && run.end !== 'no-grade'))
  assert.deepEqual([numbers.tasks, numbers.both, numbers.alone], [tasks.length, both.length, tasks.length - both.length])
  for (const task of both) {
    const costs = (open) => ended.filter((run) => run.task === task && (run.end === 'no-grade') === open).map((run) => run.usd)
    assert.ok(Math.min(...costs(true)) > Math.max(...costs(false)), task)
  }
  const drawn = data.rows.flatMap((row) => row.values)
  const wanted = ended.filter((run) => tasks.includes(run.task)).map((run) => [Number(run.usd.toFixed(4)), ['passed', 'not-passed', 'no-grade'].indexOf(run.end)])
  const inOrder = (list) => list.map((one) => one.join()).sort()
  assert.deepEqual(inOrder(drawn.map(([, dollars, state]) => [dollars, state])), inOrder(wanted))
  assert.deepEqual([numbers.runs, numbers.open, numbers.graded], [35, 14, 21])
  // Every task whose runs stand in the last row has one run only, and none was graded.
  assert.deepEqual([data.rows.length, data.rows.at(-1).values.length, data.rows.at(-1).values.every(([, , state]) => state === 2)], [both.length + 1, tasks.length - both.length, true])
  const replaced = cutOff.flatMap((run) => { const again = graded.find((one) => one.task === run.task && WAYS[one.way] === run.way); return again ? [run.usd / again.usd] : [] })
  assert.deepEqual([numbers.again, numbers.low, numbers.high], [replaced.length, Math.round(Math.min(...replaced)), Math.round(Math.max(...replaced))])
  assert.equal(numbers.missing, facts.cut_off_without_cost.first_stop + facts.cut_off_without_cost.second_stop)
  const why = Object.values(data.runs).map((run) => run.why).filter(Boolean)
  assert.deepEqual(['we-stopped-it', 'one-answer', 'stopped-waiting', 'switched-off', 'service-error'].map((one) => why.filter((other) => other === one).length), [4, 1, 5, 3, 1])
})

test('agent-what-the-money-bought: the written part is large in short runs and small in long ones, and the shortening programs were on in both', () => {
  const { numbers, data } = charts['agent-what-the-money-bought']
  const own = [...others].sort((a, b) => a.calls - b.calls)
  assert.deepEqual(data.rows.map((row) => [row.calls, row.cost, row.grade]), own.map((run) => [run.calls, run.usd.toFixed(2), run.end]))
  own.forEach((run, index) => {
    const parts = [(run.read - run.cached) * full, run.cached * discount, run.written * wrote].map((part) => part / 1e6 / run.usd)
    parts.forEach((part, place) => near(data.rows[index].shares[place], part * 100, 0.051, `${run.task}, ${run.calls} calls, part ${place}`))
  })
  const [short, long] = [own.filter((run) => run.calls < 20), own.filter((run) => run.calls > 200)]
  const written = (run) => (run.written * wrote) / 1e6 / run.usd
  assert.ok(Math.min(...short.map(written)) > 0.3 && Math.max(...long.map(written)) < 0.05)
  const open = own.filter((run) => run.end === 'no-grade')
  const dollars = sum(open, (run) => run.usd)
  assert.deepEqual([numbers.open, numbers.usd, numbers.reading], [open.length, dollars.toFixed(2), Math.round((1 - sum(open, (run) => run.written * wrote) / 1e6 / dollars) * 100)])
  // The last call of one run never got an answer, so there is one answer less than calls.
  assert.equal(open.find((run) => run.task === facts.waited.task && run.way === facts.waited.way).calls, facts.waited.call)
  const answers = sum(open, (run) => run.calls) - 1
  assert.deepEqual([numbers.tokens, numbers.written], [Math.round(sum(open, (run) => run.read) / answers), Math.round(sum(open, (run) => run.written) / answers)])
  // Text at the full price is most of the money, and most of it cannot be new: nothing is taken out of the history, so all that is new in a run fits into its last call.
  assert.equal(numbers.restCost, Math.round((sum(open, (run) => (run.read - run.cached) * full) / 1e6 / dollars) * 100))
  for (const run of open) assert.ok(run.read - run.cached > 30 * (run.read / run.calls), `${run.task}, ${run.way}`)
  assert.deepEqual([numbers.old, numbers.oldCost, numbers.tenth], [Math.round((sum(open, (run) => run.cached) / sum(open, (run) => run.read)) * 100), Math.round((sum(open, (run) => run.cached * discount) / 1e6 / dollars) * 100), (discount / full) * 100])
  assert.ok(own.filter((run) => run.end === 'passed').every((run) => run.way !== 'none') && own.at(-1).way !== 'none')
  assert.equal(numbers.passed, own.filter((run) => run.end === 'passed').length)
  // Both had them, so the programs are not said to be the reason.
  for (const [language, words] of [['ko', '그 덕분에 통과했다고 할 수는 없습니다'], ['en', 'we cannot say that the programs made the difference']]) assert.ok(drawing('agent-what-the-money-bought').words[language].caption.includes(words))
})

test('agent-where-to-stop: each place of the line cuts off what the records say, and 64 is the lowest that loses no pass', () => {
  const { numbers, data } = charts['agent-where-to-stop']
  const known = ended.filter((run) => run.calls)
  assert.deepEqual([numbers.runs, data.points.length, numbers.unknown], [known.length, known.length, ended.length - known.length])
  assert.equal(numbers.all, sum(known, (run) => run.usd).toFixed(2))
  for (const { limit, cut, by, usd: paid } of data.stops) {
    const over = known.filter((run) => run.calls > limit)
    assert.deepEqual([cut, by, paid], [over.length, ['passed', 'not-passed', 'no-grade'].map((end) => over.filter((run) => run.end === end).length), sum(over, (run) => run.usd).toFixed(2)], `a limit of ${limit}`)
  }
  const passes = known.filter((run) => run.end === 'passed').map((run) => run.calls).sort((a, b) => a - b)
  assert.deepEqual([passes.at(-1), numbers.last, numbers.passes, numbers.quick], [64, 64, passes.length, passes.filter((calls) => calls <= numbers.early).length])
  const { limit, cut, by } = data.stops[data.start]
  assert.deepEqual([limit, numbers.limit, cut, by[0]], [facts.rule.calls, facts.rule.calls, numbers.cut, 1])
  assert.equal(numbers.money, Math.round((sum(known.filter((run) => run.calls > limit), (run) => run.usd) / sum(known, (run) => run.usd)) * 100))
  assert.ok(others.filter((run) => run.end === 'no-grade').every((run) => run.calls > limit), 'the limit would have missed a run that never finished')
  // The sentence under the scale follows it, in both languages.
  const { control, view } = drawing('agent-where-to-stop')
  data.stops.forEach((stop, at) => { for (const language of ['ko', 'en']) { const said = control(language).says(at); assert.ok(said.includes(String(stop.limit)) && said.includes(stop.usd), said); assert.ok(view(language, at).alt.includes(stop.usd)) } })
})

// The tests above count. These hold the names that stand beside the numbers: a chart that calls the passed runs "did not pass" counts the same.
test('a name stands beside its own number', () => {
  const rows = (id) => drawing(id).view('en').table.rows.map((row) => row.map(String).join(' | '))
  assert.deepEqual(rows('agent-where-to-stop'), ['Passed | 44 | 1 | $1.53', 'Did not pass | 65 | 2 | $6.70', 'Never graded | 8 | 6 | $95.58'])
  assert.deepEqual(rows('agent-same-task-other-runs').slice(0, 3), ['Break a cipher | $0.22 · $0.28 | $5.57 | $24.59', 'Simulation | $0.25 · $1.53 | null | $6.89 · $21.91', 'Chess move | null | $0.11 · $0.12 · $0.15 · $0.23 | $7.81'])
  assert.deepEqual(rows('agent-text-removed'), ['Nothing was removed | 27 | 28 | 1.01 times', 'Less than 1% was removed | 12 | 6 | 0.74 times', '1.9 to 37% was removed | 2 | 3 | 1.27 times'])
  assert.deepEqual([rows('agent-360-runs')[0], rows('agent-360-runs')[4]], ['GPT-4o | 18 | 24 | 16 | 2 | 0 | 0 | 0 | $3.29 | 54 of 60', 'high | 18 | 24 | 12 | 2 | 2 | 1 | 1 | $3.23 | 59 of 60'])
  const [first, , , , , , , , , last] = drawing('agent-what-the-money-bought').view('en').table.rows
  assert.deepEqual([[first[0], first[1], first[4]], [last[0], last[1], last[4]]], [['Cipher, 9 calls', 'Passed', '44.8%'], ['Simulation, 865 calls', 'Never graded', '3.4%']])
})

test('the chart above the text is the one with the runs that were never graded', () => {
  assert.deepEqual(shown.filter((chart) => chart.at === 'top').map((chart) => chart.id), ['agent-same-task-other-runs'])
  // It stands before the text has told of the programs that shorten, so no word of it names one.
  for (const language of ['ko', 'en']) assert.doesNotMatch(JSON.stringify([drawing('agent-same-task-other-runs').words[language], drawing('agent-same-task-other-runs').view(language)]), /squeez|Headroom|LLMLingua|줄이지 않음|nothing shortened/)
})
