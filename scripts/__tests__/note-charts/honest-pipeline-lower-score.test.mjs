// The numbers in the charts of the note about March and May, counted again from another record
// than the one the chart was made from, and every claim of their texts that is
// not a number. What helps with that is in ../note-charts-set.mjs.
//
// The scores of the charts come from the report index, so here they are read
// from the task tables of the report.md files. Which tasks were run again stands
// only in those tables, so there the two roads differ: the chart asks each row,
// and this file takes the whole numbers of the index and of the runtime note.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import YAML from 'yaml'

import { builtCharts, everyChartIsRecounted, reportEntry, reportText, shownCharts } from '../note-charts-set.mjs'
import { importSource, readRepoFile } from '../note-text.mjs'

const SLUG = 'honest-pipeline-lower-score'
everyChartIsRecounted(SLUG, import.meta.url)

/** Every task of a report in the order of its table. `score` is null for an error, and `again` is the mark of the table. */
const tableOf = async (id) => {
  const rows = (await reportText(id)).split('\n').map((line) => line.split('|').map((cell) => cell.trim())).filter((cells) => /^\d+$/.test(cells[1]) && /^`[0-9a-f]{8}…`$/.test(cells[2]))
    .map((cells) => ({ task: cells[2].slice(1, 9), status: cells[5].split(' ').at(-1), again: cells[6] === 'Yes', score: /^\d+\/10$/.test(cells[8]) ? Number.parseInt(cells[8], 10) : null }))
  assert.equal(rows.length, 220, id)
  for (const row of rows) assert.equal(row.status === 'error', row.score === null, `${id} ${row.task}`)
  return rows
}
const [march, again, may] = await Promise.all(['exp013', 'exp014', 'exp025'].map(tableOf))
const count = (rows, holds) => rows.filter(holds).length
const low = (score) => score !== null && score < 5
const passed = (score) => score !== null && score >= 5
const scoresOf = (rows) => new Map(rows.map((row) => [row.task, row.score]))
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const chartOf = async (id) => (await shownCharts(SLUG)).find((chart) => chart.id === id)
/** The place of a task in the list of all tasks, which is how a chart names it. */
const placeOf = await readRepoFile('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json').then((text) => new Map(JSON.parse(text).tasks.map((task, index) => [task.task_id.slice(0, 8), index])))

/** Every row of exp025 from the place on where its table starts again from the front: the tasks one session left to the next. */
const order = new Map(march.map((row, place) => [row.task, place]))
const steppedBack = may.findIndex((row, index) => index > 0 && order.get(row.task) < order.get(may[index - 1].task))
const takenOver = new Set(may.slice(steppedBack).map((row) => row.task))
const firstTry = (rows, left = new Set()) => new Map(rows.map((row) => [row.task, passed(row.score) && !row.again && !left.has(row.task)]))
const first = [firstTry(march), firstTry(again), firstTry(may, takenOver)]

test('integrity-score-dots: every score of both months, and most low ones in March were a 4', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['integrity-score-dots']
  for (const [rows, bins] of [[march, data.march], [may, data.may]]) {
    const wanted = [...data.bins, null].map((score) => rows.filter((row) => row.score === score).map((row) => placeOf.get(row.task)).sort((a, b) => a - b))
    assert.deepEqual(bins, wanted)
  }
  assert.deepEqual(data.march.map((own) => own.length), [1, 9, 8, 29, 16, 75, 30, 5, 38, 0, 9])
  assert.deepEqual(data.may.map((own) => own.length), [0, 2, 4, 16, 17, 80, 42, 4, 38, 0, 17])
  assert.deepEqual([numbers.low, numbers.near, numbers.lowMay, numbers.errors, numbers.errorsMay], [count(march, (row) => low(row.score)), count(march, (row) => row.score === 4), count(may, (row) => low(row.score)), count(march, (row) => row.status === 'error'), count(may, (row) => row.status === 'error')])
  assert.deepEqual([numbers.low, numbers.near, numbers.lowMay], [47, 29, 22])
  // "Just 1 point": the pass mark both settings files give is 5, and a 4 is one below it.
  for (const id of ['exp013', 'exp025']) {
    const settings = await readRepoFile(`batch-runner/experiments/${(await reportEntry(id)).meta.experiment_id}.yaml`)
    assert.equal(settings.match(/min_score: (\d+)/)[1], String(numbers.pass), id)
  }
  assert.equal(numbers.pass - numbers.nearScore, numbers.by)
  // A mark says the same task's score in the other month.
  const text = JSON.stringify((await chartOf('integrity-score-dots')).view('ko').layout(343).marks.map((mark) => `${mark.value} ${mark.name}`))
  assert.ok(text.includes('3월 4점 5월 6점 · ') && text.includes('5월 오류 3월 '), 'a dot does not say what its task scored in the other month')
})

test('integrity-low-scores-march-to-may: the 51 tasks that scored low in either month', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['integrity-low-scores-march-to-may']
  const later = scoresOf(may)
  const own = march.filter((row) => low(row.score) || low(later.get(row.task)))
  assert.equal(digest(own.map((row) => [row.task, row.score, later.get(row.task)])), 'deda8aebbd1adb262faad2e020ca07f65cd1d3ebb4c9ae6b02f05bad537f83d6')
  assert.deepEqual([numbers.tasks, numbers.others], [own.length, 220 - own.length])
  assert.deepEqual(data.lines, own.map((row) => [placeOf.get(row.task), row.score ?? 0, later.get(row.task) ?? 0]).sort((a, b) => a[0] - b[0]))
  const fours = own.filter((row) => row.score === 4)
  const lower = own.filter((row) => row.score !== null && row.score <= 3)
  assert.deepEqual([numbers.near, numbers.nearPassed, numbers.lower, numbers.lowerPassed], [fours.length, count(fours, (row) => passed(later.get(row.task))), lower.length, count(lower, (row) => passed(later.get(row.task)))])
  assert.deepEqual([numbers.near, numbers.nearPassed, numbers.lower, numbers.lowerPassed], [29, 21, 18, 2])
  // "In exp014, run once more in March with nothing fixed, 12 of the same 29 also got 5 or more."
  const second = scoresOf(again)
  assert.deepEqual([numbers.again, numbers.againPassed, count(fours, (row) => passed(second.get(row.task)))], ['exp014', 12, 12])
  const dates = await Promise.all(['exp013', 'exp014', 'exp025'].map(async (id) => (await reportEntry(id)).meta.date))
  assert.ok(dates[1].startsWith('2026-03') && dates[1] < '2026-05-17' && dates[1] > dates[0] && dates[2] > '2026-05-17')
  // "Most tasks that scored 4 got over the pass mark."
  assert.ok(numbers.nearPassed > numbers.near / 2)
  // "Tasks that are not shown scored 5 or more or ended in an error, in March and in May alike."
  for (const row of march) if (!own.includes(row)) assert.ok(!low(row.score) && !low(later.get(row.task)), row.task)
  // Its scale has a step for every score that occurs.
  const scores = new Set(own.flatMap((row) => [row.score, later.get(row.task)]))
  assert.ok(!scores.has(10) && !own.some((row) => row.score === null), 'the drawing has no step for a 10 and none for an error in March')
})

test('integrity-four-ways-to-count: four totals for each month, and the drawing and the table follow the choice', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['integrity-four-ways-to-count']
  assert.deepEqual([[numbers.marchRecorded, numbers.mayRecorded], [numbers.marchNoError, numbers.mayNoError], [numbers.marchPassMark, numbers.mayPassMark], [numbers.marchFirstTry, numbers.mayFirstTry]], data.totals)
  const all = (rows, holds) => count(rows, (row) => holds(row.score))
  const isDone = (score) => score !== null
  const firsts = (which) => [...first[which].values()].filter(Boolean).length
  assert.deepEqual(data.totals, [
    [count(march, (row) => row.status === 'success'), count(may, (row) => row.status === 'success')], [all(march, isDone), all(may, isDone)], [all(march, passed), all(may, passed)], [firsts(0), firsts(2)],
  ])
  assert.deepEqual(data.totals, [[211, 181], [211, 203], [164, 181], [130, 134]])
  assert.deepEqual([numbers.fewer, numbers.more], [211 - 181, 181 - 164])

  // The first tries by another road. In May everything that did not pass at first was run again, so the first tries that passed are all but
  // those: the 70 the runtime note counted when one session stopped, and the marks before them. In March only errors were run again.
  const [{ HANDOVER_COUNTS }, marchEntry, mayEntry] = await Promise.all([importSource('src/lib/runtimeNoteBenchmark.ts'), reportEntry('exp013'), reportEntry('exp025')])
  assert.equal(takenOver.size, HANDOVER_COUNTS.exp025LeftForSecondRun)
  assert.equal(count(may, (row) => row.again), mayEntry.summary.retried_count)
  const mayAgain = takenOver.size + count(may, (row) => row.again && !takenOver.has(row.task))
  assert.deepEqual([mayAgain, 220 - mayAgain], [86, numbers.mayFirstTry])
  assert.equal(count(march, (row) => row.again), marchEntry.summary.retried_count)
  assert.equal(220 - marchEntry.summary.retried_count - count(march, (row) => low(row.score) && !row.again), numbers.marchFirstTry)
  // What was still failing in May was run again, every one of it.
  assert.ok(may.every((row) => passed(row.score) || row.again || takenOver.has(row.task)))

  // "Only the last way gives both months the same rule and the same number of chances", "almost the same".
  assert.ok(Math.abs(numbers.marchFirstTry - numbers.mayFirstTry) < Math.min(...data.totals.slice(0, 3).map(([before, after]) => Math.abs(before - after))))
  const chart = await chartOf('integrity-four-ways-to-count')
  data.totals.forEach(([before, after], way) => {
    for (const language of ['ko', 'en']) {
      const { table } = chart.view(language, way)
      assert.deepEqual(table.rows.slice(0, 4).map((row) => row.slice(1, 3)), data.totals.map((pair) => pair.map(String)))
      assert.deepEqual(table.rows.map((row, index) => (/\)$/.test(row[0]) ? index : null)).filter((index) => index !== null), [way], 'the table marks another way than the one picked')
      // The groups that count add up to what is written over the bracket.
      const groups = table.rows.slice(4).map((row) => row.slice(1, 3))
      ;[before, after].forEach((total, month) => assert.equal(groups.slice(0, data.ways[way][month] + 1).reduce((sum, row) => sum + row[month], 0), total))
    }
  })
  assert.deepEqual(chart.view('en', 0).table.rows.slice(4).map((row) => row.slice(1, 3)), [[130, 134], [34, 47], [47, 22], [9, 17]])
})

test('integrity-same-run-again: 60 tasks changed sides from each experiment to the next', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['integrity-same-run-again']
  const patterns = march.map(({ task }) => first.map((one) => Number(one.get(task))).join(''))
  assert.equal(digest(patterns), '20a60df764e40ace08c82bf73e6289562c3386a6da26356829e712c783a42310')
  const counted = Object.fromEntries(data.paths.map(({ through, count: tasks }) => [through.map((node) => 1 - node).join(''), tasks]))
  assert.deepEqual(counted, Object.fromEntries([...new Set(patterns)].map((pattern) => [pattern, count(patterns, (one) => one === pattern)])))
  assert.deepEqual([numbers.firstPassed, numbers.againPassed, numbers.laterPassed], [0, 1, 2].map((run) => count(patterns, (pattern) => pattern[run] === '1')))
  assert.deepEqual([numbers.firstPassed, numbers.againPassed, numbers.laterPassed], [130, 136, 134])
  for (const [a, b] of [[0, 1], [1, 2]]) assert.equal(count(patterns, (pattern) => pattern[a] !== pattern[b]), numbers.switched)
  assert.deepEqual([numbers.switched, numbers.always, numbers.never], [60, 87, 43])
  assert.equal(count(again, (row) => row.again), (await reportEntry('exp014')).summary.retried_count)
  // The two March tables keep one order, so in neither of them did a session hand reruns to the next without a mark.
  assert.deepEqual(again.map((row) => row.task), march.map((row) => row.task))

  // "Four days apart", and the days over the columns.
  const days = await Promise.all(['exp013', 'exp014', 'exp025'].map(async (id) => (await reportText(id)).match(/\| \*\*Date\*\* \| ([\d-]+) \|/)[1]))
  assert.deepEqual([numbers.firstDay, numbers.againDay, numbers.laterDay], days)
  assert.equal((Date.parse(days[1]) - Date.parse(days[0])) / 86_400_000, 4)
  // "Under the same conditions as exp013": the settings differ in the names, in a reasoning effort that never reached the model, and in how many sessions may follow.
  const [one, other] = await Promise.all(['exp013_GPT54_reasoning_high', 'exp014_GPT54_reasoning_medium'].map(async (id) => YAML.parse(await readRepoFile(`batch-runner/experiments/${id}.yaml`))))
  const differences = (a, b, path = '') => (a && b && typeof a === 'object' && typeof b === 'object' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((key) => differences(a[key], b[key], `${path}.${key}`)) : a === b ? [] : [path])
  assert.deepEqual(differences(one, other), ['.experiment.id', '.experiment.name', '.experiment.description', '.data.source', '.condition_a.name', '.condition_a.model.reasoning_effort', '.execution.relay_max_runs'])
  assert.equal(other.condition_a.model.reasoning_effort, 'medium')
})

test('integrity-every-earlier-run: 19 runs, and every one of them loses at least 40 successes', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['integrity-every-earlier-run']
  const counted = await Promise.all(data.rows.map(async ({ id }) => { const rows = await tableOf(id); const won = rows.filter((row) => row.status === 'success'); return [id, won.length, count(won, (row) => passed(row.score))] }))
  assert.deepEqual(data.rows.map(({ id, recorded, high }) => [id, recorded, high]), counted)
  assert.equal(digest(counted), '92f9703a0db1175fa06009360cf7b39476c96b5a54240143c0708ec4b8c2f086')
  const [won, high] = [1, 2].map((cell) => counted.reduce((sum, row) => sum + row[cell], 0))
  assert.deepEqual([numbers.recorded, numbers.low, numbers.share], [won, won - high, Number((100 * (won - high) / won).toFixed(1))])
  assert.deepEqual([numbers.recorded, numbers.low, numbers.share], [3961, 899, 22.7])
  assert.deepEqual([numbers.least, numbers.most, numbers.may], [40, 72, `--${numbers.ruleChanged.slice(5, 7)}`])
  assert.ok(counted.every(([, recorded, own]) => recorded - own >= numbers.least))
  // "The 19 experiments that ran all 220 tasks before May 17": every one in the index that has the model's own scores, and no other.
  const { reports } = JSON.parse(await readRepoFile('public/generated/reports-index.json'))
  const early = reports.filter((entry) => entry.meta.date < numbers.ruleChanged && entry.summary.total_tasks === numbers.tasks)
  assert.deepEqual(data.rows.map((row) => row.id).sort(), early.map((entry) => entry.short_id).sort())
  assert.equal(numbers.runs, early.length)
  assert.deepEqual(data.rows.map((row) => row.date), data.rows.map((row) => row.date).sort(), 'the rows do not stand by date')
  assert.equal(JSON.parse(await readRepoFile('public/generated/integrity-note.json')).history.applied_at.slice(0, 10), numbers.ruleChanged)
  // The experiments differ in the model, so a longer line is no ranking.
  assert.ok(new Set(early.map((entry) => entry.meta.model)).size > 1)

  // The line for the lost successes has the colour of a low score, in the drawing and in its key.
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { createElement } = await import('react')
  const view = (await chartOf('integrity-every-earlier-run')).view('en')
  const markup = renderToStaticMarkup(createElement('svg', null, view.layout(343).draw()))
  assert.equal([...markup.matchAll(/<line [^>]*stroke="var\(--chart-failed\)"/g)].length, data.rows.length)
  assert.deepEqual(view.legend.map(({ role, shape }) => [role, shape]), [['none', 'dot'], ['success', 'dot'], ['failed', 'line']])
})
