// The numbers in the charts of the list page, counted again from another record
// than the one the chart was made from, and every claim of their texts that is
// not a number. The charts read the report index; here the task table of each
// report.md is read instead, and for exp042, which has none, those of the four
// runs it is made of. The checksums are those of the design, which was counted
// by somebody else.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import YAML from 'yaml'

import { builtCharts, everyChartIsRecounted, gitShow, groupBy, reportEntry, reportText, shownCharts } from '../note-charts-set.mjs'
import { readRepoFile } from '../note-text.mjs'

everyChartIsRecounted('list', import.meta.url)

const SPRING = ['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009', 'exp010', 'exp011', 'exp017', 'exp018', 'exp019', 'exp020', 'exp021', 'exp022', 'exp023', 'exp024', 'exp013', 'exp014']
const RUNS = [...SPRING, 'exp025', 'exp026', 'exp035', 'exp042']
const NOVEMBER = ['exp037_sol_first25', 'exp039_sol_next98', 'exp040_sol_last97', 'exp041_sol_retry10']

const sha256 = (lines) => createHash('sha256').update(lines.join('\n')).digest('hex')
const total = (numbers) => numbers.reduce((sum, number) => sum + number, 0)
const catalog = JSON.parse(await readRepoFile('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json')).tasks
const allTasks = catalog.map((task) => task.task_id).sort()
/** A chart names a task by its place in the catalog. */
const placeOf = new Map(catalog.map((task, index) => [task.task_id.slice(0, 8), index]))
const occupationOf = new Map(catalog.map((task) => [task.task_id.slice(0, 8), task.occupation]))

/** One row for each task of a report: how it ended, and the model's own score. */
const rowsOf = (text) => [...text.matchAll(/^\| \d+ \| `([0-9a-f]{8})…` \|.*?\| \S+ (success|error|qa_failed) \| (?:Yes|-) \| \d+ \| (?:(\d+)\/10|-) \|/gm)].map(([, task, status, score]) => ({ task, status, score: score ? Number(score) : null }))
const field = (text, name) => text.match(new RegExp(`\\*\\*${name}\\*\\* \\| (.+?) \\|`))[1]

const reports = new Map()
for (const id of RUNS.slice(0, -1)) reports.set(id, await reportText(id))
const november = await Promise.all(NOVEMBER.map((name) => readRepoFile(`batch-runner/docs/run_records/sol220_readout_20261128/stage_reports/${name}.report.md`)))
/** Each run as a map from a task to its row. In November the ten tasks that were run again have the row of the second time. */
const tables = new Map([...reports].map(([id, text]) => [id, new Map(rowsOf(text).map((row) => [row.task, row]))]))
tables.set('exp042', new Map(november.flatMap(rowsOf).map((row) => [row.task, row])))

/** 'o' own score 5 or more, 'l' below 5, 'e' an error, 'd' finished without a score. */
const letterOf = ({ status, score }) => (status === 'error' ? 'e' : score === null ? 'd' : score < 5 ? 'l' : 'o')
const letter = (run, task) => letterOf(tables.get(run).get(task.slice(0, 8)))
const isStuck = (run, task) => 'el'.includes(letter(run, task))
const timesOf = new Map(allTasks.map((task) => [task.slice(0, 8), SPRING.filter((run) => isStuck(run, task)).length]))

const outcomes = JSON.parse(await readRepoFile('batch-runner/docs/run_records/exp035_run34685779030_partial/outcomes.json'))
/** The errors of September in which the answer never arrived whole. */
const lost = outcomes.filter((row) => row.status !== 'success' && (['rate_limit', 'transport_error'].includes(row.reason) || /error sending request|503 Service/.test(row.message ?? ''))).length

const settings = async (id) => YAML.parse(await readRepoFile(`batch-runner/experiments/${(await reportEntry(id)).meta.experiment_id}.yaml`))
/** What two settings files differ in, but for names and descriptions. */
const differences = (one, other) => {
  const flat = (value, path = '') => (value && typeof value === 'object' ? Object.entries(value).flatMap(([key, item]) => flat(item, `${path}.${key}`)) : [[path, value]])
  const [a, b] = [one, other].map((value) => new Map(flat(value)))
  return [...new Set([...a.keys(), ...b.keys()])].filter((key) => a.get(key) !== b.get(key) && !/^\.experiment\.(?:id|name|description|created_at)|^\.condition_a\.name|^\.data\.source/.test(key))
}

test('every report has all 220 tasks', () => {
  for (const run of RUNS) assert.deepEqual([...tables.get(run).keys()].sort(), allTasks.map((task) => task.slice(0, 8)), run)
})

test('list-runs-in-time-order: 23 experiments, how each task ended, and what was called a success', async () => {
  const { numbers, data } = (await builtCharts('list'))['list-runs-in-time-order']
  const counted = RUNS.map((run) => { const letters = allTasks.map((task) => letter(run, task)); return ['o', 'd', 'l', 'e'].map((wanted) => letters.filter((one) => one === wanted).length) })
  assert.deepEqual(data.runs.map((run) => run.id), RUNS)
  assert.deepEqual(data.runs.map((run) => run.parts), counted)
  // "The tasks we recorded as a success at the time": the status in each report, before and after the rule changed.
  const recorded = RUNS.map((run) => [...tables.get(run).values()].filter((row) => row.status === 'success').length)
  assert.deepEqual(data.runs.map((run) => run.success), recorded)
  RUNS.forEach((run, index) => {
    const [high, unscored, low] = counted[index]
    assert.equal(recorded[index], SPRING.includes(run) ? high + low : high + unscored, `${run}: the line does not end where the text says`)
  })
  const model = (run) => (run === 'exp042' ? field(november[0], 'Model') : field(reports.get(run), 'Model'))
  const day = (run) => (run === 'exp042' ? field(november.at(-1), 'Date') : field(reports.get(run), 'Date'))
  assert.equal(sha256(RUNS.map((run, index) => [run, day(run), model(run), counted[index][0], counted[index][2], counted[index][3], counted[index][1], recorded[index]].join(','))), '2c4ab9e8ace36b7b42caa7bacec0b28c3b82c49f612df559d3385771aeb0bfce')
  assert.deepEqual(data.runs.map((run) => run.day), RUNS.map(day))

  // The groups stand in the order in which they began, and each has the days its reports give.
  assert.deepEqual(data.groups.flatMap((group) => group.runs), RUNS)
  assert.deepEqual(data.groups.map((group) => group.from), data.groups.map((group) => group.from).sort())
  for (const group of data.groups) {
    for (const run of group.runs) assert.equal(model(run), group.model)
    const last = group.runs.at(-1) === 'exp042' ? field(november.at(-1), 'Date') : field(reports.get(group.runs.at(-1)), 'Generated At').slice(0, 10)
    assert.deepEqual([group.from, group.to], [group.runs[0] === 'exp042' ? field(november[0], 'Date') : day(group.runs[0]), last])
  }
  assert.ok(SPRING.every((run) => day(run) < numbers.changed) && RUNS.slice(19).every((run) => day(run) > numbers.changed))
  assert.deepEqual([numbers.runs, numbers.tasks, numbers.pass, numbers.changed], [23, 220, 5, '2026-05-17'])

  // "Same setup": the settings differ in how long to think, which never reached the model, and in how often a run may be continued.
  const sizes = Object.fromEntries(data.groups.map((group) => [group.runs[0], group.runs.length]))
  assert.deepEqual([sizes.exp003, sizes.exp017, sizes.exp021, sizes.exp013], [9, 4, 4, 2])
  for (const [first, ...others] of data.groups.filter((group) => ['four', 'two'].includes(group.key)).map((group) => group.runs)) for (const other of others) {
    assert.deepEqual(differences(await settings(first), await settings(other)).filter((key) => !['.condition_a.model.reasoning_effort', '.execution.relay_max_runs'].includes(key)), [], `${first} and ${other}`)
  }
  assert.deepEqual(differences(await settings('exp013'), await settings('exp025')), [], 'May has other settings than March')
  // "Nine different setups".
  const nine = await Promise.all(data.groups[0].runs.map(settings))
  nine.forEach((one, index) => nine.slice(index + 1).forEach((other) => assert.notDeepEqual(differences(one, other), [])))
  // "Even four runs of GPT-5.2-chat with the same setup ranged from 208 to 214": the four of the other model had 204 to 207, so the text names the model.
  const four = data.groups[1].runs.map((run) => recorded[RUNS.indexOf(run)])
  assert.deepEqual([numbers.model, numbers.least, numbers.most, Math.min(...four), Math.max(...four)], [data.groups[1].model, 208, 214, 208, 214])

  // Where the code ran: Azure in exp010 alone, our own workspace in July, and the model's own hands in September and November.
  const places = RUNS.slice(0, -1).map((run) => field(reports.get(run), 'Execution Mode'))
  assert.deepEqual(RUNS.filter((_, index) => places[index] === 'code_interpreter'), [numbers.azure])
  // "A task could count as a success even after an error along the way": the code of that day asks once, collects the files and says so. Three of its successes have no file.
  const azure = gitShow('4b2890ef94fd448f96cc601fd76e6b107206aa7e', 'batch-runner/core/code_interpreter.py')
  assert.match(azure, /output_files = self\._collect_output\([^)]*\)\s+return \{\s+"success": True,/)
  assert.deepEqual([places[RUNS.indexOf('exp026')], places[RUNS.indexOf('exp035')], ...november.map((text) => field(text, 'Execution Mode'))], ['sandbox', ...Array(5).fill('codex_foundry')])
  for (const name of ['exp035_codex_foundry_full220', ...NOVEMBER]) assert.equal(YAML.parse(await readRepoFile(`batch-runner/experiments/${name}.yaml`)).execution.qa?.enabled ?? YAML.parse(await readRepoFile(`batch-runner/experiments/${name}.yaml`)).condition_a.qa?.enabled, false, `${name} asked for a score`)

  // September: 57 of 70. November: 205 at first, 15 failed, 10 of them run again.
  assert.deepEqual([numbers.septemberErrors, numbers.septemberLost], [counted[RUNS.indexOf('exp035')][3], lost])
  assert.deepEqual([numbers.septemberErrors, numbers.septemberLost], [70, 57])
  const firstTry = november.slice(0, 3).flatMap(rowsOf)
  const again = rowsOf(november[3])
  assert.deepEqual([numbers.firstTry, numbers.firstFailed, numbers.ranAgain], [firstTry.filter((row) => row.status === 'success').length, firstTry.filter((row) => row.status === 'error').length, again.length])
  assert.ok(again.every((row) => firstTry.find((one) => one.task === row.task).status === 'error'))

  // Two dashed lines, and the numbers at the end are the successes.
  const chart = (await shownCharts('list')).find((one) => one.id === 'list-runs-in-time-order')
  assert.deepEqual(chart.view('en').table.rows.map((row) => row.at(-1)), recorded.map(String))
})

test('list-jobs-stuck: how often each task got stuck, and what stands behind the loudest squares', async () => {
  const { numbers, data } = (await builtCharts('list'))['list-jobs-stuck']
  const errors = (task) => SPRING.filter((run) => letter(run, task) === 'e').length
  const low = (task) => SPRING.filter((run) => letter(run, task) === 'l').length
  assert.equal(sha256(allTasks.map((task) => `${task}:${errors(task)}:${low(task)}`)), 'c91042bcb3832d946d518b683ea0c81b3e7322d99e97fd440d9b6170a3e9cb68')
  for (const task of allTasks) assert.deepEqual([data.times[placeOf.get(task.slice(0, 8))], data.errors[placeOf.get(task.slice(0, 8))]], [errors(task) + low(task), errors(task)], task)
  assert.deepEqual([total(data.times), total(data.errors)], [1118, 219])

  const jobs = groupBy([...timesOf], ([task]) => occupationOf.get(task))
  const counts = [...jobs.values()].map((own) => own.map(([, times]) => times))
  assert.deepEqual([numbers.jobs, numbers.spring, numbers.each], [jobs.size, SPRING.length, 5])
  assert.ok(counts.every((own) => own.length === numbers.each))
  const often = counts.filter((own) => Math.max(...own) >= 10)
  assert.deepEqual([numbers.often, numbers.both], [often.length, often.filter((own) => Math.min(...own) <= 1).length])
  assert.deepEqual([numbers.never, numbers.always], [0, 19].map((wanted) => [...timesOf.values()].filter((times) => times === wanted).length))
  const days = SPRING.map((run) => field(reports.get(run), 'Date')).sort()
  assert.deepEqual([numbers.from, numbers.to], [days[0], days.at(-1)])

  // "It got stuck all 19 times, and each time the standard guidance our program adds to every task said not to use the internet": on our server and in Azure, in the first of the 19 and in the last.
  for (const [commit, name] of [['fa8e992f', 'subprocess'], ['d8b74ae4', 'code_interpreter'], ['85e543c3', 'subprocess']]) assert.match(gitShow(commit, `batch-runner/prompts/${name}_occupation_codegen.yaml`), /Do NOT use any external APIs or network requests/, commit)
  assert.ok(SPRING.every((run) => ['subprocess', 'code_interpreter'].includes(field(reports.get(run), 'Execution Mode'))))
  assert.deepEqual([timesOf.get('f84ea6ac'), numbers.paper, occupationOf.get('f84ea6ac')], [19, 19, 'Administrative Services Managers'])
  const { view } = (await shownCharts('list')).find((one) => one.id === 'list-jobs-stuck')
  const table = view('en').table.rows
  const government = table.filter((row) => row[1] === 'Government')
  assert.deepEqual([government[0][0], government[0][2].split(/\s·\s/).map(Number)], ['Administrative services managers', jobs.get('Administrative Services Managers').map(([, times]) => times).sort((a, b) => b - a)])
  assert.equal(table.length, 44)
  // In every job the most often stuck task stands first.
  for (const row of table) { const own = row[2].split(/\s·\s/).map(Number); assert.deepEqual(own, [...own].sort((a, b) => b - a)); assert.equal(row[3], total(own)) }

  // "Of the 70 times a software developer's task got stuck, 27 look like our own program cutting the code short."
  const coders = jobs.get('Software Developers')
  assert.equal(numbers.coders, total(coders.map(([, times]) => times)))
  const cut = (await Promise.all(SPRING.map(reportEntry))).flatMap((entry) => entry.error_tasks).filter((error) => /unterminated (?:triple-quoted )?(?:f-)?string/.test(error.error) && coders.some(([task]) => error.task_id.startsWith(task)))
  assert.deepEqual([numbers.cut, numbers.coders], [cut.length, 70])
  assert.equal(numbers.cut, 27)
})

/** The result files of the first runs as they were published then. They hold the errors, and what was left of an answer once the code had been taken out. */
const RESULT_FILES = [
  ['exp003', 'fa8e992fc01688803d696d7f1f977325f97191d7'], ['exp004', '8b51e672949300711001a7eca998810113562a62'], ['exp005', '1b3ca0f892355e1be036a563ce7a7ad9816af45f'],
  ['exp006', '8c09a688f0df9d0d6da89d53ec189d491cf64980'], ['exp007', '28aa744783601600eae1d8b654dc37e82e91706f'],
]

test('list-same-tasks-stuck: every result in its place, and the four rows that took no part in the order', async () => {
  const { numbers, data } = (await builtCharts('list'))['list-same-tasks-stuck']
  assert.deepEqual([numbers.often, numbers.never, numbers.runs, numbers.spring], [data.blocks[0], data.blocks[2], data.cells.length, data.spring])
  assert.equal(numbers.springEnd, SPRING.map((run) => field(reports.get(run), 'Date')).sort().at(-1))
  assert.equal(sha256(RUNS.map((run) => `${run}:${allTasks.map((task) => letter(run, task)).join('')}`)), 'f8a8ae1734dccf62bc4967d53862ab915a4f67a91522212af990ccb68bcf5c83')
  // The most often stuck in spring on the left, ties by task id.
  const order = [...allTasks].sort((a, b) => timesOf.get(b.slice(0, 8)) - timesOf.get(a.slice(0, 8)) || (a < b ? -1 : 1))
  assert.deepEqual(data.order, order.map((task) => placeOf.get(task.slice(0, 8))))
  assert.deepEqual(data.times, order.map((task) => timesOf.get(task.slice(0, 8))))
  assert.deepEqual(data.cells, RUNS.map((run) => order.map((task) => ({ o: 0, d: 0, l: 1, e: 2 })[letter(run, task)])))
  assert.deepEqual(data.unscored, RUNS.filter((run) => order.every((task) => 'de'.includes(letter(run, task)))))

  const blocks = [order.filter((task) => timesOf.get(task.slice(0, 8)) >= 10), order.filter((task) => { const times = timesOf.get(task.slice(0, 8)); return times > 0 && times < 10 }), order.filter((task) => timesOf.get(task.slice(0, 8)) === 0)]
  assert.deepEqual(data.blocks, [47, 125, 48])
  assert.deepEqual(data.blocks, blocks.map((own) => own.length))
  const stuckIn = (run) => blocks.map((own) => own.filter((task) => isStuck(run, task)).length)
  const [may, july, september, last] = RUNS.slice(19).map(stuckIn)
  assert.deepEqual([may, july, september, last], [[25, 14, 0], [17, 3, 0], [18, 36, 16], [1, 3, 1]])
  assert.deepEqual([numbers.mayStuck, numbers.mayOften, numbers.julyStuck, numbers.julyOften], [total(may), may[0], total(july), july[0]])
  // "The 48 that never got stuck in spring did not get stuck in May or July either."
  assert.deepEqual([numbers.never, may[2], july[2]], [48, 0, 0])
  // "The 70 errors in September fell everywhere": about a third of each block, and nothing but errors.
  assert.deepEqual([numbers.septemberErrors, numbers.septemberNever, numbers.septemberLost], [total(september), september[2], lost])
  for (const [index, own] of blocks.entries()) assert.ok(september[index] / own.length > 0.28 && september[index] / own.length < 0.39)
  assert.ok(['exp035', 'exp042'].every((run) => order.every((task) => letter(run, task) !== 'l')))

  // "The same tasks": if each experiment had stopped at any task alike, about 3 would have got stuck ten times or more, not 47, and none never.
  const chances = SPRING.reduce((all, run) => { const share = total(stuckIn(run)) / 220; return [...all, 0].map((chance, times) => chance * (1 - share) + (times ? all[times - 1] * share : 0)) }, [1])
  assert.ok(Math.abs(220 * total(chances.slice(10)) - 3.15) < 0.01 && 220 * chances[0] < 1)

  // The table has a row for each experiment and the three blocks, and the drawing one dashed line, over the first run after spring.
  const { view } = (await shownCharts('list')).find((one) => one.id === 'list-same-tasks-stuck')
  assert.deepEqual(view('ko').table.rows.map((row) => [row[0], ...row.slice(2, 5), row[5]]), RUNS.map((run) => [run, ...stuckIn(run), String(order.filter((task) => letter(run, task) === 'e').length)]))
})

test('list-why-stopped: 242 errors by cause, 58 of them ours', async () => {
  const { numbers, data } = (await builtCharts('list'))['list-why-stopped']
  const checked = RUNS.slice(0, 21)
  assert.deepEqual([numbers.runs, data.runs.map((run) => run.id).sort()], [21, [...checked].sort()])
  // Which tasks stopped, from the reports.
  const stopped = checked.flatMap((run) => allTasks.filter((task) => letter(run, task) === 'e').map((task) => `${run} ${placeOf.get(task.slice(0, 8))}`)).sort()
  assert.deepEqual(data.rows.flatMap((row) => row.errors.map(([task, run]) => `${data.runs[run].id} ${task}`)).sort(), stopped)
  assert.equal(numbers.errors, stopped.length)

  // Why, sorted once more by rules of its own: those of the first five runs from the result files as they were published, the others from the index.
  const published = new Map(RESULT_FILES)
  const texts = new Map()
  for (const run of checked) {
    const { meta, error_tasks: listed } = await reportEntry(run)
    const errors = published.has(run)
      ? JSON.parse(gitShow(published.get(run), `batch-runner/results/${meta.experiment_id}/${meta.experiment_id}.json`)).results.filter((row) => row.status !== 'success')
      : listed
    assert.equal(errors.length, listed.length, run)
    for (const { task_id: task, error } of errors) texts.set(`${run} ${placeOf.get(task.slice(0, 8))}`, error)
  }
  const reasonOf = (text, hasFile) => {
    const last = text.trim().split('\n').map((line) => line.trim()).findLast((line) => /^[\w.]*(?:Error|Exception)\b/.test(line)) ?? text
    if (/unterminated (?:triple-quoted )?(?:f-)?string/.test(text) && !/f-string: unterminated/.test(text)) return 'code-cut'
    if (text.includes("'CONFIDENCE' is not defined")) return 'confidence'
    if (/No such file or directory: '(?:libre|s)office'/.test(text)) return 'libreoffice'
    if (text.includes('moviepy.editor')) return 'moviepy'
    // The words of our own runner, for something that went wrong after the code had ended.
    if (text.startsWith('Execution error: ')) return 'output'
    if (/memory|unable to allocate/i.test(last) && /alloc/i.test(last)) return 'memory'
    if (/^No Python code|no deliverable files/.test(text)) return 'no-file'
    // A key, a column, a sheet, a header or a value that was not in the file the way the code expected. For that the task has to come with one.
    if (!hasFile) return 'unsorted'
    if (/^KeyError|index out of range|index 0 is out of bounds/.test(last) || /\nStopIteration\s*$/.test(text)) return 'wrong-guess'
    if (/^ValueError: (?:Length mismatch|Missing (?:wholesale )?data for|Expected quarter sequence|Cannot parse|Unable to parse|No (?:revenue rows|prepaid expense invoices|move-out records) )/.test(last)) return 'wrong-guess'
    if (/^ValueError: (?:could not convert string to float|cannot convert float NaN|Worksheet named)/.test(last)) return 'wrong-guess'
    if (/^ValueError/.test(last) && /could not (?:parse|locate|find)|columns?\b.*\b(?:missing|not found)|missing .*columns?\b|columns? (?:were )?(?:not found|missing)/i.test(last)) return 'wrong-guess'
    return 'unsorted'
  }
  const reasons = groupBy([...texts], ([key, text]) => reasonOf(text, catalog[key.split(' ')[1]].reference_file_count > 0))
  for (const row of data.rows) assert.deepEqual(row.errors.map(([task, run]) => `${data.runs[run].id} ${task}`).sort(), (reasons.get(row.cause) ?? []).map(([key]) => key).sort(), row.cause)
  assert.deepEqual(data.rows.map((row) => [row.cause, row.side, row.errors.length]), [
    ['wrong-guess', 0, 120], ['code-cut', 1, 33], ['confidence', 1, 12], ['libreoffice', 1, 7], ['moviepy', 1, 5], ['memory', 2, 4], ['no-file', 2, 2], ['output', 1, 1], ['unsorted', 2, 58],
  ])
  assert.deepEqual([numbers.guesses, numbers.ours, numbers.cut, numbers.unsorted], [120, 58, 33, 58])
  assert.equal(numbers.ours, total(data.rows.filter((row) => row.side === 1).map((row) => row.errors.length)))
  // The line that begins such an error stands in our own runner, where it reads what the code had printed.
  assert.match(gitShow('2177934d', 'batch-runner/core/subprocess_runner.py'), /except Exception as e:\s+return \{[^}]*"error": f"Execution error: \{str\(e\)\}"/)
  // "The largest group are the 120 …"
  assert.ok(data.rows.every((row) => row.errors.length <= numbers.guesses))

  // "Our program seems to have cut the code short": all of them are tasks of software developers, and where the rest of the answer
  // was kept, in four of the first five runs, it goes on with the end of the code, down to the line that says the file is there.
  const cut = data.rows.find((row) => row.cause === 'code-cut').errors
  assert.deepEqual([...new Set(cut.map(([task]) => catalog[task].occupation))], ['Software Developers'])
  const task = catalog.find((one) => one.task_id.startsWith('854f3814')).task_id
  for (const [run, commit] of RESULT_FILES.filter(([id]) => id !== 'exp004')) {
    const { experiment_id: name } = (await reportEntry(run)).meta
    const row = JSON.parse(gitShow(commit, `batch-runner/results/${name}/${name}.json`)).results.find((one) => one.task_id === task)
    assert.match(row.error, /unterminated/, run)
    assert.match(row.deliverable_text, /output_path\.write_text\([\s\S]*print\(f"Generated \{output_path\.name\}/, run)
  }
  // The number that got into the code was asked for, and LibreOffice was missing, only where the instructions said so.
  const runsOf = (cause) => [...new Set(data.rows.find((row) => row.cause === cause).errors.map(([, run]) => data.runs[run].id))].sort()
  assert.deepEqual([runsOf('confidence'), runsOf('libreoffice')], [['exp004', 'exp005', 'exp006'], ['exp004']])
  for (const run of runsOf('confidence')) assert.match(JSON.stringify((await settings(run)).condition_a.prompt), /CONFIDENCE\[/, run)

  // A model's low score has no reason on record, so none of those 935 is drawn.
  assert.equal(total(checked.map((run) => allTasks.filter((one) => letter(run, one) === 'l').length)), 935)
  const { view } = (await shownCharts('list')).find((one) => one.id === 'list-why-stopped')
  assert.equal(view('en').total, 242)
})
