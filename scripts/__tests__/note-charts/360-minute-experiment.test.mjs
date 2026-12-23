// The numbers in the charts of the note about the time limit, counted again
// from another record than the one the chart was made from, and every claim of
// their texts that is not a number. What helps with that is in ../note-charts-set.mjs.
//
// The time of a single task stands only in the task table of a report. It is
// read here by a parser of its own and held against the totals, averages and
// longest times of the report index. The order, the industries and the jobs
// come from the published grade of exp003, the ends from the report index.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import YAML from 'yaml'

import { importSource, readRepoFile } from '../note-text.mjs'
import { builtCharts, everyChartIsRecounted, gitShow, reportEntry, reportText, shownCharts } from '../note-charts-set.mjs'

const SLUG = '360-minute-experiment'
everyChartIsRecounted(SLUG, import.meta.url)

const RUNS = ['exp008', 'exp010', 'exp025', 'exp026']
const sum = (values) => values.reduce((total, value) => total + value, 0)
const sha256 = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const chartOf = async (id) => ({ ...(await builtCharts(SLUG))[id], shown: (await shownCharts(SLUG)).find((one) => one.id === id) })

/** The 220 tasks in the order every experiment runs them, with the full names of their industry and job. */
const order = JSON.parse(await readRepoFile('data/grades/exp003_GPT52Chat_baseline_runner_exec__gpt-5_4-hybrid__11e7900__v1.json')).tasks
  .map((task) => ({ id: task.task_id.slice(0, 8), sector: task.sector, occupation: task.occupation }))
/** The rows of a report's task table as they stand there, cell by cell. */
const rowsOf = async (id) => {
  const text = await reportText(id)
  const start = text.indexOf('\n## Task Results')
  const lines = text.slice(start, text.indexOf('\n## ', start + 5)).split('\n').filter((line) => /^\| \d+ \|/.test(line))
  return lines.map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim())).map((cells) => ({
    id: cells[1].slice(1, 9), status: cells[4].split(' ').at(-1), again: cells[5] === 'Yes', score: cells[7] === '-' ? null : Number.parseInt(cells[7], 10), ms: Number.parseInt(cells[8], 10),
  }))
}
const tables = Object.fromEntries(await Promise.all([...RUNS, 'exp013'].map(async (id) => [id, await rowsOf(id)])))
const msOf = (id) => { const own = new Map(tables[id].map((row) => [row.id, row.ms])); return order.map((task) => own.get(task.id)) }
/** How a task ended, from the report index: 'error', a low own score, or a success. In March a low score was still a success. */
const endOf = async (id) => {
  const { error_tasks: errors, task_qa: scores } = await reportEntry(id)
  const stopped = new Set(errors.map((task) => task.task_id.slice(0, 8)))
  const own = new Map(Object.entries(scores).map(([task, score]) => [task.slice(0, 8), score]))
  return (task) => (stopped.has(task) ? 'error' : own.get(task) < 5 ? 'qa_failed' : 'success')
}

test('what no report holds is the same here and in the text of the note', async () => {
  const [facts, benchmark] = await Promise.all([readRepoFile(`data/notes/charts/${SLUG}.yaml`).then(YAML.parse), importSource('src/lib/runtimeNoteBenchmark.ts')])
  assert.equal(facts.first_pass_of_the_stopped_session.value, benchmark.STOPPED_RUN_FIRST_PASS_MINUTES)
  assert.equal(facts.first_session_of_july.tried, benchmark.HANDOVER_COUNTS.exp026FirstRun.tried)
  assert.equal(facts.first_session_of_july.temporary_file_errors, benchmark.HANDOVER_COUNTS.exp026FirstRun.cleanupErrors)
  // The timer of the first pass was already there on the day of the shutdown, and it did not measure the self-check.
  const program = gitShow('8d5631bd4a0497ecf15c4d7cf2aabad69206fb86', 'batch-runner/step2_run_inference.py')
  const measured = program.slice(program.indexOf('        start = time.time()'), program.indexOf('latency_ms = (time.time() - start) * 1000'))
  assert.match(measured, /executor\.execute\(/)
  assert.doesNotMatch(measured, /_run_self_qa|_run_preprocessors/)
})

test('runtime-one-pass-against-the-limit: the sums, the tasks within 290 minutes, and only July past the limit', async () => {
  const { numbers, data, shown } = await chartOf('runtime-one-pass-against-the-limit')
  assert.deepEqual([numbers.stop, numbers.limit, numbers.stopped, numbers.tried], [290, 360, 250, 166])
  assert.equal(sha256(RUNS.map((id) => [id, msOf(id)])), '17c480ed2a831f0142f469618bc53228a43aae648dd0708a4f6eed4d18020293')
  const minutes = {}
  for (const [index, id] of RUNS.entries()) {
    const { summary, meta } = await reportEntry(id)
    const ms = msOf(id)
    // The index rounds a few times to whole milliseconds.
    assert.ok(Math.abs(sum(ms) - summary.total_latency_ms) <= 220, `${id}: ${sum(ms)} and ${summary.total_latency_ms}`)
    assert.equal(Math.round(sum(ms) / 220), Math.round(summary.avg_latency_ms))
    let run = 0
    minutes[id] = ms.map((value) => { run += value; return run / 60_000 })
    const pass = data.passes[index]
    assert.deepEqual([pass.id, pass.model, pass.month, pass.whole], [id, meta.model, `--${meta.date.slice(5, 7)}`, Math.round(Number.parseInt(meta.duration, 10) + Number(meta.duration.match(/m (\d+)s/)[1]) / 60)])
    assert.deepEqual([pass.half, pass.all, pass.done], [Math.round(minutes[id][109]), Math.round(minutes[id][219]), minutes[id].filter((value) => value <= 290).length])
    pass.minutes.forEach((value, place) => assert.ok(value - minutes[id][place] > -1e-9 && value - minutes[id][place] < 0.1, `${id}: task ${place + 1}`))
  }
  assert.deepEqual([numbers.least, numbers.more, numbers.inMay, numbers.inJuly, numbers.done, numbers.hours, numbers.film, numbers.filmMinutes], [108, 143, 268, 361, 171, 6, 5, 28])
  // The flat stretch is the five tasks of the film and video editors.
  assert.deepEqual([...new Set(order.slice(55, 60).map((task) => task.occupation))], ['Film and Video Editors'])
  // "Only July goes past the limit", and the whole of each experiment took longer than its line.
  assert.deepEqual(RUNS.filter((id) => minutes[id][219] > numbers.limit), ['exp026'])
  assert.ok(data.passes.every((pass) => pass.whole > pass.all))
  // What the drawing says at each ten minutes is counted, not rounded: 290.04 minutes are not within 290.
  for (const [index, mark] of shown.view('en').layout(712).marks.entries()) {
    const at = (index + 1) * 10
    assert.equal(mark.value, `Tasks finished by ${at} min`)
    assert.deepEqual([...mark.name.matchAll(/exp(\d{3}):\u00a0(\d+)/g)].map(([, id, count]) => [`exp${id}`, Number(count)]), RUNS.map((id) => [id, minutes[id].filter((value) => value <= at).length]).filter(([, count]) => count))
  }
})

test('runtime-time-per-task-by-industry: the times, the averages of the index, and one task that makes the difference', async () => {
  const { numbers, data, shown } = await chartOf('runtime-time-per-task-by-industry')
  const [ms, entry] = [msOf('exp026'), await reportEntry('exp026')]
  assert.equal(sha256(order.map((task, place) => [task.id, task.sector, ms[place]])), '7b3a7618df37c54c7339492dbcd2a5a77d20a0bf9dcd9e77c707ac5854907f49')
  assert.deepEqual([numbers.quick, numbers.slow], [ms.filter((value) => value <= 180_000).length, ms.filter((value) => value > 300_000).length])
  assert.deepEqual([numbers.quick, numbers.slow, numbers.minutes, numbers.seconds], [203, 3, 14, 14])
  assert.equal(Math.max(...ms), entry.summary.max_latency_ms)
  assert.equal(order[ms.indexOf(Math.max(...ms))].id, 'a941b6d8')
  // Each industry against the average the index has for it, and the middle value counted by hand.
  const table = shown.view('en').table.rows
  assert.equal(table.length, 9)
  for (const { sector, total, avg_latency_ms: average } of entry.sector_breakdown) {
    const own = ms.filter((_, place) => order[place].sector === sector).sort((a, b) => a - b)
    const middle = own.length % 2 ? own[(own.length - 1) / 2] : (own[own.length / 2 - 1] + own[own.length / 2]) / 2
    const row = data.rows.find((one) => one.values.length === total && Math.abs(one.average - average / 1000) < 0.051)
    assert.ok(row, sector)
    assert.ok(Math.abs(row.middle - middle / 1000) < 0.051, sector)
    // What the table prints is rounded once: 64.487 seconds are 64 and not 65.
    assert.deepEqual(table[data.rows.indexOf(row)].slice(1, 4), [total, `${Math.round(sum(own) / total / 1000)}\u00a0s`, `${Math.round(middle / 1000)}\u00a0s`], sector)
    assert.deepEqual(row.values.map(([, seconds]) => seconds).sort((a, b) => a - b), own.map((value) => value / 1000))
  }
  // "That one task pulls the average up": without it Information is still first, but by little.
  const information = ms.filter((_, place) => order[place].sector === 'Information')
  assert.deepEqual([numbers.average, numbers.without], [Math.round(sum(information) / 25_000), Math.round((sum(information) - Math.max(...information)) / 24_000)])
  assert.deepEqual([numbers.average, numbers.without], [144, 115])
  // The box beside a dot rounds once too, so it says what the table says: 0e4fe8cd took 64.487 seconds, the middle value of its row.
  const inWords = (value) => { const all = Math.round(value / 1000); const [minutes, seconds] = [Math.floor(all / 60), all % 60]; return [minutes ? `${minutes}\u00a0min` : '', seconds || !minutes ? `${seconds}\u00a0s` : ''].filter(Boolean).join(' ') }
  assert.deepEqual(shown.view('en').layout(712).marks.map((mark) => mark.value).sort(), ms.map(inWords).sort())
  // "Among the earlier attempts one took almost 22 minutes": longer than what the report kept of that task and of any other, and still within the time to spare.
  const { longest_attempt_of_july: earlier } = YAML.parse(await readRepoFile(`data/notes/charts/${SLUG}.yaml`))
  assert.ok(earlier.seconds * 1000 > Math.max(...ms) && earlier.seconds * 1000 > ms[order.findIndex((task) => task.id === earlier.task)])
  assert.ok(earlier.seconds / 60 < numbers.earlier && earlier.seconds / 60 > numbers.earlier - 0.5 && numbers.earlier < numbers.spare)
  assert.ok(numbers.minutes < numbers.spare)
  assert.deepEqual([numbers.fewest, numbers.most], [20, 25])
  assert.deepEqual([...new Set(entry.sector_breakdown.map((row) => row.total))].sort(), [20, 25])
  // The record each dot names.
  const end = await endOf('exp026')
  const ends = data.ended.map((place) => ['success', 'qa_failed', 'error'][place])
  assert.deepEqual(['success', 'qa_failed', 'error'].map((name) => ends.filter((one) => one === name).length), ['success', 'qa_failed', 'error'].map((name) => order.filter((task) => end(task.id) === name).length))
})

/** What the first session left of each task: a task that was handed on is written down again at the end of the table, and a rerun round leaves a mark. */
const firstPass = (id, reached) => {
  const places = new Map(order.map((task, place) => [task.id, place]))
  const rows = tables[id]
  const back = rows.findIndex((row, index) => index > 0 && places.get(row.id) < places.get(rows[index - 1].id))
  const kept = new Set(rows.slice(0, back).filter((row) => !row.again).map((row) => row.id))
  return { handedOn: rows.length - back, state: (task) => (places.get(task) >= reached ? 'notRun' : kept.has(task) ? 'success' : 'failed') }
}

test('runtime-first-pass-to-final-record: every band, and more than half of the failed tasks saved both times', async () => {
  const { numbers, data } = await chartOf('runtime-first-pass-to-final-record')
  const { HANDOVER_COUNTS } = await importSource('src/lib/runtimeNoteBenchmark.ts')
  const [may, july] = [firstPass('exp025', 220), firstPass('exp026', HANDOVER_COUNTS.exp026FirstRun.tried)]
  // The place where the table steps back is where the second session took over: 70 tasks in May, as its own file says.
  assert.equal(may.handedOn, HANDOVER_COUNTS.exp025LeftForSecondRun)
  const ways = []
  for (const [id, pass, links] of [['exp025', may, data.may], ['exp026', july, data.july]]) {
    const end = await endOf(id)
    const all = order.map((task) => [task.id, pass.state(task.id), end(task.id)])
    ways.push([id, all])
    for (const [i, from] of ['success', 'failed', 'notRun'].entries()) for (const [j, to] of ['success', 'qa_failed', 'error'].entries()) {
      assert.equal(links.find(([a, b]) => a === i && b === j)?.[2] ?? 0, all.filter(([, one, other]) => one === from && other === to).length, `${id}: ${from} to ${to}`)
    }
    // A task without a rerun ended the way it first did.
    assert.ok(all.every(([, from, to]) => from !== 'success' || to === 'success'))
    const { success_count: success, error_count: error } = (await reportEntry(id)).summary
    assert.deepEqual([0, 2].map((last) => sum(links.filter(([, to]) => to === last).map(([, , count]) => count))), [success, error])
  }
  assert.equal(sha256(ways), '00cfc651bfc430f5e667c723c4e052651d38adf8930b773ac6621f21eb1e838e')
  assert.deepEqual([numbers.mayAtOnce, numbers.mayFailed, numbers.maySaved, numbers.julyAtOnce, numbers.julyFailed, numbers.julySaved, numbers.waiting, numbers.waitingSaved, numbers.files], [134, 86, 47, 49, 117, 108, 54, 43, 100])
  assert.ok(numbers.maySaved > numbers.mayFailed / 2 && numbers.julySaved > numbers.julyFailed / 2)
  // In May the first session ended while it was rerunning failed tasks, so it had been through all of them.
  assert.ok(numbers.mayFailed > may.handedOn)
})

test('runtime-same-tasks-failed-twice: 17 of the 20, all of them low or stopped in March too, and three of them cut', async () => {
  const { numbers, data, shown } = await chartOf('runtime-same-tasks-failed-twice')
  // The chart uses the index; this is the task table of each report.
  const status = (id) => new Map(tables[id].map((row) => [row.id, row.status]))
  const [may, july] = [status('exp025'), status('exp026')]
  assert.equal(sha256(order.map(({ id }) => [id, may.get(id), july.get(id)])), '7f68a026ecd02c7576cc91df7f6e1a45e80f545aac1f8c623fdeb744ce754ed3')
  const failed = (record) => order.filter(({ id }) => record.get(id) !== 'success').map(({ id }) => id)
  const both = failed(july).filter((id) => failed(may).includes(id))
  assert.deepEqual([numbers.failed, numbers.both, numbers.onlyMay, numbers.onlyJuly, numbers.neither], [failed(july).length, both.length, failed(may).length - both.length, failed(july).length - both.length, 220 - failed(may).length - failed(july).length + both.length])
  assert.deepEqual([numbers.failed, numbers.both, numbers.onlyMay, numbers.onlyJuly, numbers.neither], [20, 17, 22, 3, 178])
  const byChance = (failed(may).length * failed(july).length) / 220
  assert.ok(byChance > numbers.few && byChance < numbers.more && numbers.more - numbers.few === 1, String(byChance))
  // The same model each time, no sandbox in May, and in March all of them ended in an error or below 5.
  const metas = await Promise.all(['exp013', 'exp025', 'exp026'].map(async (id) => (await reportEntry(id)).meta))
  assert.equal(new Set(metas.map((meta) => meta.model)).size, 1)
  assert.deepEqual(metas.map((meta) => meta.execution_mode), ['subprocess', 'subprocess', 'sandbox'])
  assert.equal(metas[0].date.slice(0, 7), '2026-03')
  const march = new Map(tables.exp013.map((row) => [row.id, row]))
  assert.deepEqual([both.filter((id) => march.get(id).status === 'error').length, both.filter((id) => march.get(id).score !== null && march.get(id).score < 5).length], [3, 14])
  // The three whose code was cut: software developers, and the same unclosed text in both experiments.
  const cut = await Promise.all(['exp025', 'exp026'].map(async (id) => (await reportEntry(id)).error_tasks.filter((task) => /unterminated/.test(task.error) && both.includes(task.task_id.slice(0, 8))).map((task) => task.task_id.slice(0, 8)).sort()))
  assert.deepEqual(cut[0], cut[1])
  assert.equal(numbers.cut, cut[0].length)
  assert.ok(cut[0].every((id) => order.find((task) => task.id === id).occupation === 'Software Developers'))
  // Every industry in the table of the page.
  const rows = shown.view('en').table.rows
  assert.deepEqual([1, 2, 3, 4].map((column) => sum(rows.map((row) => row[column]))), [17, 22, 3, 178])
  assert.deepEqual(rows.map((row) => row[1]), [2, 5, 1, 2, 1, 1, 2, 3, 0])
  // The scores the marks name.
  const scores = (id) => new Map(tables[id].map((row) => [row.id, row.score]))
  const sorted = (values) => [...values].map(String).sort()
  assert.deepEqual([sorted(data.may), sorted(data.july)], [sorted(scores('exp025').values()), sorted(scores('exp026').values())])
})

test('runtime-where-the-first-pass-stops: what is missing at each of the 219 places, and Information mostly less than its share', async () => {
  const { numbers, data, shown } = await chartOf('runtime-where-the-first-pass-stops')
  assert.equal(sha256(order.map((task) => [task.id, task.sector])), '374f603983527c9fe1319b81d9ffaa574cad2a57b262f820717672112af3fce4')
  // exp010 ran them in the same order as the grade of exp003 lists them, and five of one job stand in a row.
  assert.deepEqual(tables.exp010.map((row) => row.id), order.map((task) => task.id))
  assert.ok(order.every((task, place) => task.occupation === order[place - (place % 5)].occupation))
  assert.deepEqual([...data.places].sort((a, b) => a - b), order.map((_, place) => place + 1))

  const industries = { Information: 'Information', 'Professional, Scientific, and Technical Services': 'Professional services', 'Finance and Insurance': 'Finance & insurance', 'Real Estate and Rental and Leasing': 'Real estate & rental', 'Wholesale Trade': 'Wholesale trade', 'Retail Trade': 'Retail trade', Manufacturing: 'Manufacturing', 'Health Care and Social Assistance': 'Health & social care', Government: 'Government' }
  const missing = (sector, stop) => order.slice(stop).filter((task) => task.sector === sector).length
  const size = (sector) => order.filter((task) => task.sector === sector).length
  const stops = Array.from({ length: 219 }, (_, index) => index + 1)
  for (const stop of stops) {
    const rows = shown.view('en', stop).table.rows
    assert.deepEqual(rows.slice(0, -1).map(([name, ran, gone]) => [name, ran, gone]), Object.entries(industries).map(([sector, name]) => [name, size(sector) - missing(sector, stop), missing(sector, stop)]), `at ${stop}`)
    assert.deepEqual(rows.at(-1).slice(1, 3), [String(stop), String(220 - stop)])
  }
  assert.deepEqual([numbers.stop, numbers.left, numbers.wholesaleMissing, numbers.wholesale], [166, 54, missing('Wholesale Trade', 166), size('Wholesale Trade')])
  assert.deepEqual(Object.keys(industries).map((sector) => missing(sector, 166)), [0, 5, 5, 9, 15, 5, 5, 5, 5])
  const lower = (sector) => stops.filter((stop) => missing(sector, stop) / size(sector) < (220 - stop) / 220).length
  assert.deepEqual([numbers.stops, numbers.lower, lower('Information')], [219, 201, 201])
  // "The industries near the end lose their tasks": the one hit hardest at the real stop stands late, the one that loses none early.
  const middle = (sector) => sum(order.map((task, place) => (task.sector === sector ? place + 1 : 0))) / size(sector)
  assert.ok(middle('Wholesale Trade') === Math.max(...Object.keys(industries).map(middle)) && middle('Information') < 110.5)
  // "Information tasks took the longest on average", in this experiment.
  const [slowest] = (await reportEntry('exp026')).sector_breakdown.sort((a, b) => b.avg_latency_ms - a.avg_latency_ms)
  assert.equal(slowest.sector, 'Information')
  // Moving the line moves nothing else: the blocks stay where they are.
  for (const width of [288, 343, 712, 960]) {
    const placesAt = (stop) => JSON.stringify(shown.view('ko', stop).layout(width).marks.map(({ x, y, w, h }) => [x, y, w, h]))
    for (const stop of [1, 40, 166, 219]) assert.equal(placesAt(stop), placesAt(110), `${width} px at ${stop}`)
  }
  // Every choice is told in words of its own to a reader who cannot see it.
  assert.equal(new Set(stops.map((stop) => shown.view('ko', stop).alt)).size, 219)
})
