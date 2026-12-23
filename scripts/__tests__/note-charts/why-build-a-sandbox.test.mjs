// The numbers in the charts of the note about the sandbox, counted again from
// another record than the one the chart was made from, and every claim of their
// texts that is not a number. What helps with that is in ../note-charts-set.mjs.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import YAML from 'yaml'

import { builtCharts, everyChartIsRecounted, gitShow, reportEntry, reportText, shownCharts } from '../note-charts-set.mjs'
import { readRepoFile } from '../note-text.mjs'

const SLUG = 'why-build-a-sandbox'
everyChartIsRecounted(SLUG, import.meta.url)

const built = builtCharts(SLUG)
const shown = async (id) => (await shownCharts(SLUG)).find((chart) => chart.id === id)
const ids = JSON.parse(await readRepoFile('src/generated/note-charts/tasks.json')).ids
const { tasks: catalog } = JSON.parse(await readRepoFile('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json'))
const settings = async (name) => YAML.parse(await readRepoFile(`batch-runner/experiments/${name}.yaml`))

/** The task table of a report: { task: { status, score, ms } }. */
const tableIn = (text) => new Map([...text.matchAll(/^\| \d+ \| `([0-9a-f]{8})…` \|[^|]*\|[^|]*\| \S+ (\w+) \| \S+ \| \d+ \| (?:(\d+)\/10|-) \| (?:([\d.]+)ms|-) \|/gm)]
  .map(([, task, status, score, ms]) => [task, { status, score: score ? Number(score) : null, ms: ms ? Number(ms) : null }]))
/** The same table as it was in the commit that first published the run, not as it is today. */
const FIRST = {
  exp008: ['4fed01b8', 'exp008_GPT52Chat_resume2_elicit_v2'], exp010: ['d8b74ae4', 'exp010_GPT52Chat_resume2_elicit_v2'], exp011: ['57943f3a', 'exp011_GPT52Chat_domain_packages'],
  exp025: ['6e7f2847', 'exp025_GPT54_high_postfix'], exp026: ['52e38e17', 'exp026_sandbox_skills_multimodal'], exp027: ['2a33c998', 'exp027_GPT54_default_subprocess_bridge50'],
}
const firstTable = (id) => tableIn(gitShow(FIRST[id][0], `batch-runner/results/${FIRST[id][1]}/report/report.md`))
const middleOf = (values) => { const sorted = [...values].sort((a, b) => a - b); return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2 }
const meanOf = (values) => values.reduce((sum, value) => sum + value, 0) / values.length
const checksum = (rows) => createHash('sha256').update(JSON.stringify([...rows].sort((a, b) => (a[0] < b[0] ? -1 : 1)))).digest('hex')
const passed = (row) => row.score !== null && row.score >= 5

test('sandbox-azure-time: three runs of 220 tasks, each change counted from the report of the day', async () => {
  const { numbers, data } = (await built)['sandbox-azure-time']
  const [server, again, azure] = ['exp008', 'exp011', 'exp010'].map(firstTable)
  const CHECKSUMS = ['d2ae80a3ea1c529afa5f568c2746503631a62b49ab3b7fcc186fb0418ef2024d', '776f9ffd76e86cdfd46b76889a3b2760b49a6df00467685fba7d204d38ede916']
  for (const [row, run] of [again, azure].entries()) {
    assert.equal(run.size, 220)
    const changes = [...run].map(([task, { ms }]) => [task, ms - server.get(task).ms])
    assert.equal(checksum(changes), CHECKSUMS[row])
    const values = changes.map(([, ms]) => ms)
    const drawn = data.rows[row]
    assert.deepEqual([drawn.longer, drawn.shorter, drawn.off], [values.filter((ms) => ms > 0).length, values.filter((ms) => ms < 0).length, values.filter((ms) => ms < -30_000 || ms > 60_000).length])
    assert.ok(Math.abs(drawn.middle - middleOf(values) / 1000) <= 0.05)
    drawn.seconds.forEach((seconds, task) => assert.ok(Math.abs(seconds - run.get(ids[task]).ms / 1000) < 0.0501, ids[task]))
  }
  data.first.forEach((seconds, task) => assert.ok(Math.abs(seconds - server.get(ids[task]).ms / 1000) < 0.0501))
  assert.deepEqual([numbers.tasks, numbers.longer, numbers.shorter, numbers.sameLonger, numbers.sameShorter, numbers.even, numbers.offAbove, numbers.offBelow], [220, 174, 46, 105, 114, 1, 1, 5])
  // "1 took exactly as long both times and counts on neither side."
  assert.deepEqual([...again].filter(([task, { ms }]) => ms === server.get(task).ms).map(([task]) => task), ['f3351922'])
  assert.equal(numbers.sameLonger + numbers.sameShorter + numbers.even, numbers.tasks)

  // "About as many tasks took longer as took less time" and "most of them took longer".
  assert.ok(Math.abs(numbers.sameLonger - numbers.sameShorter) < 10 && numbers.longer > 3 * numbers.shorter)
  // The two averages of the paragraph over the chart come from the same rows.
  assert.deepEqual([server, azure].map((run) => meanOf([...run.values()].map((row) => row.ms / 1000)).toFixed(1)), ['29.4', '39.1'])
  // "Two days later", "a day later".
  const day = async (id) => Date.parse((await reportEntry(id)).meta.date) / 86_400_000
  assert.deepEqual([await day('exp011') - await day('exp008'), await day('exp010') - await day('exp008')], [2, 1])
  // "More Python tools installed and listed in the instructions": exp011 only.
  const [plain, tools] = await Promise.all(['exp008', 'exp011'].map((id) => readRepoFile(`batch-runner/experiments/${FIRST[id][1]}.yaml`)))
  assert.ok(!plain.includes('Available packages') && /Available packages\n[\s\S]*Audio: soundfile/.test(tools) && /~80 Python/.test(tools))
  // "Only the attempt that was kept, without the self-check": the clock runs inside one attempt, and the check is made by its caller.
  const code = gitShow('4b2890ef', 'batch-runner/step2_run_inference.py')
  const [start, stop, next] = [code.indexOf('        start = time.time()'), code.indexOf('latency_ms = (time.time() - start) * 1000'), code.indexOf('\ndef ', code.indexOf('latency_ms = (time.time() - start) * 1000'))]
  assert.ok(start > 0 && start < stop && stop < next)
  assert.doesNotMatch(code.slice(start, next), /_run_self_qa\(/)
  assert.match(code.slice(next), /= _run_self_qa\(/)
})

test('sandbox-azure-scores: the same 220 tasks by two scores, counted from the report tables', async () => {
  const { numbers, data } = (await built)['sandbox-azure-scores']
  const [server, azure, again] = (await Promise.all(['exp008', 'exp010', 'exp011'].map(reportText))).map(tableIn)
  assert.equal(checksum([...server].map(([task, row]) => [task, row.score ?? 'E', azure.get(task).score ?? 'E'])), '04c5d550184ce4cdce5073c306f8b9fc0fc9c5a0d0c8eae74ee2b5f34037dd76')
  const cells = new Map()
  for (const [task, row] of server) { const key = [row, azure.get(task)].map(({ score }) => (score === null ? 0 : data.steps.indexOf(score) + 1)).join(); cells.set(key, (cells.get(key) ?? 0) + 1) }
  assert.deepEqual(Object.fromEntries(data.pairs.map(([i, j, count]) => [`${i},${j}`, count])), Object.fromEntries(cells))
  const count = (one, other, holds) => [...one].filter(([task, row]) => holds(passed(row), passed(other.get(task)))).length
  assert.deepEqual([numbers.both, numbers.serverOnly, numbers.azureOnly, numbers.neither], [count(server, azure, (a, b) => a && b), count(server, azure, (a, b) => a && !b), count(server, azure, (a, b) => !a && b), count(server, azure, (a, b) => !a && !b)])
  assert.deepEqual([numbers.both, numbers.serverOnly, numbers.azureOnly, numbers.neither], [125, 43, 22, 30])
  // 168 and 147 are the numbers of the paragraph over the chart.
  assert.deepEqual([numbers.serverAll, numbers.azureAll], [[...server.values()].filter(passed).length, [...azure.values()].filter(passed).length])
  assert.deepEqual([numbers.serverAll, numbers.azureAll], [168, 147])
  assert.deepEqual([numbers.firstOnly, numbers.againOnly], [count(server, again, (a, b) => a && !b), count(server, again, (a, b) => !a && b)])
  // "About the same" on the same server, and not between the two places.
  assert.ok(Math.abs(numbers.firstOnly - numbers.againOnly) <= 3 && numbers.serverOnly > 1.5 * numbers.azureOnly)
  // Nobody got a score the axis does not have.
  for (const run of [server, azure]) for (const { score } of run.values()) assert.ok(score === null || data.steps.includes(score))
})

/** The rule of the spec for the kind of an error, written down again from the error texts and not taken from the build. */
function kindOf(text) {
  if (/No such file or directory: '(?:libreoffice|soffice)'/.test(text)) return 2
  if (/SyntaxError/.test(text)) return 1
  if (/name 'CONFIDENCE' is not defined/.test(text)) return 3
  const lines = text.trim().split('\n')
  const line = lines.findLast((one) => /^[\w.]*(?:Error|Exception)\b/.test(one.trim())) ?? lines.at(-1)
  if (/UnicodeDecodeError|struct\.error|Insufficient memory|no deliverable files/.test(text)) return 4
  // Where only the bare name of the error stands ("StopIteration"), the code looked for a column that the file does not have; an axis of
  // another length is a table with more or fewer columns than the code gave names to, and an index 0 out of bounds a row that is not there.
  return /KeyError|StopIteration|not found|could not (?:find|locate|parse)|columns?\b|could not convert string to float|cannot convert float NaN|IndexError: (?:list index|index 0 )|Expected axis has/i.test(line) ? 0 : 4
}

test('sandbox-what-stopped: which task stopped in which run, and why', async () => {
  const { numbers, data } = (await built)['sandbox-what-stopped']
  const runs = data.runs.map((run) => run.id)
  assert.deepEqual(runs, ['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009', 'exp011', 'exp010'])
  // "All runs of the 220 tasks up to March 5": no other is that old.
  const { reports } = JSON.parse(await readRepoFile('public/generated/reports-index.json'))
  assert.deepEqual(reports.filter((entry) => entry.summary.total_tasks === 220 && entry.meta.date <= '2026-03-05').map((entry) => entry.short_id).sort(), [...runs].sort())

  // Which tasks: the build asks the index, and this is the task table of each report.
  for (const [row, id] of runs.entries()) {
    const stopped = [...tableIn(await reportText(id))].filter(([, { status }]) => status === 'error').map(([task]) => task).sort()
    assert.deepEqual(data.tasks.filter((_, column) => data.cells[row][column] >= 0).map((task) => ids[task]).sort(), stopped, id)
  }
  // Why: from the result files the first five runs were published with, and for the later four from the index, by a rule of its own.
  const RESULTS = { exp003: ['fa8e992f', 'exp003_GPT52Chat_baseline_runner_exec'], exp004: ['8b51e672', 'exp004_GPT52Chat_elicit_runner_exec'], exp005: ['1b3ca0f8', 'exp005_GPT52Chat_elicit_v2_runner_exec'], exp006: ['8c09a688', 'exp006_GPT52Chat_token16k_lite_elicit'], exp007: ['28aa7447', 'exp007_GPT52Chat_token16k_elicit_v2'] }
  const results = Object.fromEntries(Object.entries(RESULTS).map(([id, [commit, name]]) => [id, JSON.parse(gitShow(commit, `batch-runner/results/${name}/${name}.json`)).results]))
  for (const [row, id] of runs.entries()) {
    const errors = results[id]?.filter((result) => result.status === 'error') ?? (await reportEntry(id)).error_tasks
    for (const { task_id: task, error } of errors) assert.equal(data.cells[row][data.tasks.indexOf(ids.indexOf(task.slice(0, 8)))], kindOf(error), `${id} ${task}`)
  }
  // Two sentences of the reports themselves say the same of exp008 and exp011.
  assert.match(await reportText('exp008'), /Four of the five hard failures were pandas KeyErrors/)
  assert.match(await reportText('exp011'), /Eight of the ten errors are exact-header or type-conversion crashes/)

  const cells = data.cells.flat().filter((cell) => cell >= 0)
  const guesses = data.cells.map((row) => row.filter((cell) => cell === 0).length)
  assert.deepEqual([numbers.tasks, numbers.errors, numbers.guesses, numbers.excel], [43, cells.length, guesses.reduce((sum, count) => sum + count, 0), 20])
  assert.deepEqual([cells.length, guesses], [107, [6, 9, 9, 12, 7, 4, 8, 8, 0]])
  assert.deepEqual(data.groups.map((group) => group.tasks), [20, 2, 7, 7, 7])
  // "A task that stopped for several reasons stands only once, with the most frequent one": so there are such tasks, and none stands with a rarer one.
  const times = data.tasks.map((_, column) => data.groups.map((__, kind) => data.cells.filter((row) => row[column] === kind).length))
  assert.ok(times.some((own) => own.filter(Boolean).length > 1))
  let from = 0
  data.groups.forEach(({ tasks }, kind) => { for (const own of times.slice(from, from + tasks)) assert.equal(own[kind], Math.max(...own)); from += tasks })
  assert.deepEqual([numbers.moreErrors, numbers.moreGuesses], [data.cells[7].filter((cell) => cell >= 0).length, guesses[7]])
  // "All with an Excel file", by the list of tasks; only 57 of the 220 have one.
  const guessed = data.tasks.filter((_, column) => data.cells.some((row) => row[column] === 0))
  assert.deepEqual(guessed, data.tasks.slice(0, 20))
  const excel = (task) => catalog.find((entry) => entry.task_id.startsWith(ids[task])).reference_file_extensions.includes('.xlsx')
  assert.ok(guessed.every(excel))
  assert.equal(catalog.filter((entry) => entry.reference_file_extensions.includes('.xlsx')).length, 57)
  // "Kept failing": most of them stopped for this reason more than once, on our server only.
  assert.equal(guessed.filter((_, column) => data.cells.filter((row) => row[column] === 0).length > 1).length, 13)
  assert.equal(guesses[8], 0)
  // ②: the text left over when the code was taken out of an answer of February goes on to the line that writes the file, so the answer was whole.
  const cut = results.exp003.find((result) => result.task_id.startsWith('854f3814'))
  assert.match(cut.error, /unterminated string literal/)
  assert.match(cut.deliverable_text, /output_path\.write_text\(content/)
  // In Azure whatever comes back is a success: nothing there looks at an error of the code.
  assert.match(gitShow('4b2890ef', 'batch-runner/core/code_interpreter.py'), /output_files = self\._collect_output\(response, verbose=verbose\)\s+return \{\s+"success": True,/)

  // The table has one line for each task, with the sign of the kind where it stopped.
  const { table } = (await shown('sandbox-what-stopped')).view('en')
  assert.equal(table.rows.length, 43)
  assert.deepEqual(table.rows.map((row) => row.slice(1).filter(Boolean).length), data.tasks.map((_, column) => data.cells.filter((row) => row[column] >= 0).length))
  assert.equal(table.rows.flat().filter((cell) => cell === '①').length, 63)
})

test('sandbox-three-runs: 50 tasks in three runs, by the Status column of the reports of the day', async () => {
  const { numbers, data } = (await built)['sandbox-three-runs']
  const runs = ['exp025', 'exp026', 'exp027'].map(firstTable)
  const LETTER = { success: 'S', qa_failed: 'Q', error: 'E' }
  const own = [...runs[2].keys()].map((task) => [task, ...runs.map((run) => LETTER[run.get(task).status])])
  assert.equal(checksum(own), '75e3d0e502b7adb7c083b4875bf0be2587cf416c2d0726a2309e5cc7f1939f1a')
  for (const [task, ...letters] of own) {
    const path = data.paths.find((one) => ids[one.task] === task)
    assert.deepEqual(path.through.map((state) => 'SQE'[state]), letters)
    assert.deepEqual(path.scores, runs.map((run) => run.get(task).score))
  }
  const count = (holds) => own.filter(([, ...letters]) => holds(...letters)).length
  assert.deepEqual([numbers.tasks, numbers.saved, numbers.also, numbers.only, numbers.rest], [50, count((may, sandbox) => may !== 'S' && sandbox === 'S'), count((may, sandbox, later) => may !== 'S' && sandbox === 'S' && later === 'S'), count((may, sandbox, later) => may !== 'S' && sandbox === 'S' && later !== 'S'), count((may, sandbox) => may === 'S' || sandbox !== 'S')])
  assert.deepEqual([numbers.saved, numbers.also, numbers.only], [22, 11, 11])
  // The columns are what the paragraphs around the chart say: 30 and 23 successes, 6 and 13 errors, 14 each that failed the check.
  const columns = [0, 1, 2].map((run) => ['S', 'Q', 'E'].map((letter) => count((...letters) => letters[run] === letter)))
  assert.deepEqual(columns, [[11, 22, 17], [30, 14, 6], [23, 14, 13]])
  const analysis = await readRepoFile('tasks/0714_tuesday/EXP026_EXP027_PAIRED_ANALYSIS.md')
  for (const row of ['| Success | 19 | 5 | 6 | 30 |', '| QA Failed | 4 | 6 | 4 | 14 |', '| Error | 0 | 3 | 3 | 6 |', '| Total | 23 | 14 | 13 | 50 |']) assert.ok(analysis.includes(row), row)

  // "We picked these 50 by the results of the two runs on the left."
  const { groups } = JSON.parse(await readRepoFile('tasks/0714_tuesday/exp027_bridge50_selection.json'))
  const picked = Object.values(groups).map((group) => (group.task_ids ?? group).map((task) => task.slice(0, 8)))
  assert.deepEqual(picked.flat().sort(), own.map(([task]) => task).sort())
  const failedBefore = [...runs[0].keys()].filter((task) => runs[0].get(task).status !== 'success' || runs[1].get(task).status !== 'success')
  assert.deepEqual([...picked[0]].sort(), failedBefore.sort())
  // What July changed on the server, and how often a failed task was run again.
  const [may, sandbox, later] = await Promise.all(['exp025', 'exp026', 'exp027'].map((id) => settings(FIRST[id][1])))
  assert.ok(later.execution.timeout > may.execution.timeout && later.execution.tokens.code_generation > may.execution.tokens.code_generation)
  const looks = (config) => config.condition_a.preprocessors.some((step) => step.type === 'video_analyzer')
  assert.deepEqual([looks(may), looks(later)], [false, true])
  assert.equal(later.execution.resume_max_rounds, 2)
  assert.equal(sandbox.execution.relay_max_runs, 10)
  // The dates over the columns.
  assert.deepEqual([numbers.first, numbers.last, numbers.later], [10, 13, '2026-07-14'])
  assert.ok((await reportText('exp026')).includes('| **Date** | 2026-07-10 |') && /\*\*Generated At\*\* \| 2026-07-13T/.test(await reportText('exp026')))
})

test('sandbox-nineteen-times: the times of the 19 tasks that succeeded both ways', async () => {
  const { numbers, data } = (await built)['sandbox-nineteen-times']
  assert.deepEqual([numbers.topFrom, numbers.topTo], data.lines[0].slice(1).map(Math.round))
  const [sandbox, server] = ['exp026', 'exp027'].map(firstTable)
  const both = [...server].filter(([task, row]) => row.status === 'success' && sandbox.get(task).status === 'success').map(([task, row]) => ({ task, from: row.ms, to: sandbox.get(task).ms }))
  // The design listed them with the largest rise first.
  const listed = [...both].sort((a, b) => (b.to - b.from) - (a.to - a.from)).map(({ task, from, to }) => [task, from, to])
  assert.equal(createHash('sha256').update(JSON.stringify(listed)).digest('hex'), 'f818e10c1fa76ed4ccaee5737fac068e0ae15e351694c07b10a96d9abd8b49e8')
  assert.deepEqual([numbers.tasks, numbers.longer], [both.length, both.filter(({ from, to }) => to > from).length])
  for (const { task, from, to } of both) {
    const [, before, after] = data.lines.find(([index]) => ids[index] === task)
    assert.ok(Math.abs(before - from / 1000) < 0.0501 && Math.abs(after - to / 1000) < 0.0501, task)
    // No line is drawn the other way round by rounding.
    assert.equal(after > before, to > from, task)
  }
  const added = both.map(({ from, to }) => to - from)
  assert.equal(numbers.added, Math.round(added.reduce((sum, ms) => sum + ms, 0) / 1000))
  assert.equal(numbers.addedByOne, Math.round(Math.max(...added) / 1000))
  // The one that is named is the saxophone, and nothing else comes near it.
  assert.equal(ids[data.lines[0][0]], 'ff85ee58')
  assert.ok(Math.max(...added) > 1.9 * [...added].sort((a, b) => b - a)[1])
  const others = both.filter(({ task }) => task !== 'ff85ee58')
  const averages = (rows) => ['from', 'to'].map((side) => (meanOf(rows.map((row) => row[side])) / 1000).toFixed(1))
  assert.deepEqual([numbers.without, numbers.inside], averages(both))
  assert.deepEqual([numbers.withoutOthers, numbers.insideOthers], averages(others))
  // The averages of the paragraph over the chart, as the analysis of July has them.
  assert.match(await readRepoFile('tasks/0714_tuesday/EXP026_EXP027_PAIRED_ANALYSIS.md'), /On the 19 tasks successful in both runs, mean latency changed from 84\.78s to\s+65\.72s/)
  // "In the sandbox it also includes checking and fixing the result files": both are inside the one call the clock is held on.
  const runner = gitShow('8d5631bd', 'batch-runner/core/sandbox_runner.py')
  assert.match(runner, /for attempt_idx in range\(max_attempts \+ 1\):\s+attempt = self\._run_attempt\(/)
  assert.match(runner, /analysis = self\._analyze_output\(/)
})

test('sandbox-left-over: the 20 tasks that failed in the sandbox, and which need the internet', async () => {
  const { numbers, data } = (await built)['sandbox-left-over']
  const texts = await Promise.all(['exp025', 'exp026', 'exp027'].map(reportText))
  const [may, sandbox, later] = texts.map(tableIn)
  const left = [...sandbox].filter(([, { status }]) => status !== 'success').map(([task]) => task)
  const rows = data.groups.flatMap((group) => group.rows)
  assert.deepEqual(rows.map((row) => row.id).sort(), left.sort())
  const STATUS = { success: 'success', failed: 'qa_failed', error: 'error' }
  for (const row of rows) assert.deepEqual(row.cells.map((cell) => [STATUS[cell.state], cell.score]), [may, sandbox, later].map((run) => { const { status, score } = run.get(row.id); return [status, score] }), row.id)
  const failedTwice = (task) => may.get(task).status !== 'success' && later.get(task).status !== 'success'
  assert.equal(numbers.failedBoth, left.filter(failedTwice).length)
  assert.equal(numbers.failedBoth, 15)
  assert.deepEqual(data.groups.map((group) => [group.code, group.rows.length, group.both]), [['web', 11, 9], ['files', 6, 3], ['code', 3, 3]])
  for (const group of data.groups) {
    assert.equal(group.both, group.rows.filter((row) => failedTwice(row.id)).length)
    // The bracket is drawn beside the last ones of its group, so these have to be the ones that failed.
    group.rows.forEach((row, index) => assert.equal(failedTwice(row.id), index >= group.rows.length - group.both, row.id))
  }
  assert.deepEqual([numbers.web, numbers.webBoth, numbers.webRest, numbers.files, numbers.filesBoth, numbers.code, numbers.codeBoth], [11, 9, 2, 6, 3, 3, 3])

  // Which tasks need the internet: the model's own notes and the public rubric, each looked up in its source.
  const { internet } = YAML.parse(await readRepoFile('data/notes/charts/why-build-a-sandbox.yaml'))
  const notesOf = (text, task) => text.slice(text.indexOf('\n## QA Issues'), text.indexOf('\n## Failure Analysis')).split('\n### ').find((part) => part.includes(`\`${task}…\``)) ?? ''
  const { tasks: graded } = JSON.parse(await readFile(new URL(`../../../data/grades/${(await reportGrade()).id}.json`, import.meta.url), 'utf8'))
  assert.deepEqual(Object.keys(internet.value).sort(), data.groups[0].rows.map((row) => row.id).sort())
  for (const [task, { noted, asked }] of Object.entries(internet.value)) {
    for (const [run, line] of Object.entries(noted)) assert.ok(notesOf(texts[['exp025', 'exp026', 'exp027'].indexOf(run)], task).includes(`- ${line}\n`), `${task}: ${line}`)
    assert.ok(graded.find((one) => one.task_id.startsWith(task)).items.some((item) => item.criterion.startsWith(asked)), `${task}: ${asked}`)
  }
  // The others came with a file, except the three for software developers, who got none.
  for (const row of data.groups[1].rows) assert.ok(catalog.find((entry) => entry.task_id.startsWith(row.id)).reference_file_count > 0, row.id)
  for (const row of data.groups[2].rows) { const task = catalog.find((entry) => entry.task_id.startsWith(row.id)); assert.deepEqual([task.reference_file_count, task.occupation], [0, 'Software Developers']) }
  // The homes of 11593a50 come from its Excel file, so it does not need the internet, whatever the model noted.
  assert.ok(graded.find((one) => one.task_id.startsWith('11593a50')).items.some((item) => /one of the eligible homes listed in Massabama active listings\.xlsx/.test(item.criterion)))

  // "The other 2 were recorded as successes there, but the notes say the material was not real", all four times.
  const NOTES = {
    '6d2c8e55': [/not actual articles/, /citation handouts, not accessible full articles/],
    '94925f49': [/static offline data, not reputable live sources/, /fallback data instead of verified online sources/],
  }
  assert.deepEqual(data.groups[0].rows.slice(0, 2).map((row) => row.id).sort(), Object.keys(NOTES).sort())
  for (const [task, [first, second]] of Object.entries(NOTES)) {
    assert.ok(may.get(task).status === 'success' && later.get(task).status === 'success')
    assert.match(notesOf(texts[0], task), first)
    assert.match(notesOf(texts[2], task), second)
  }
  // "The same error all three times."
  for (const id of ['exp025', 'exp026', 'exp027']) {
    const { error_tasks: errors } = await reportEntry(id)
    for (const row of data.groups[2].rows) assert.match(errors.find((one) => one.task_id.startsWith(row.id)).error, /SyntaxError: unterminated triple-quoted string literal/, `${id} ${row.id}`)
  }
  // "The server's internet was not cut off, but our standard guidance told the model not to use it": in May and in July.
  for (const commit of ['6e0001503ad4f3760c007dc1981d3bdc53dd785d', FIRST.exp027[0]]) assert.match(gitShow(commit, 'batch-runner/prompts/subprocess_occupation_codegen.yaml'), /Do NOT use any external APIs or network requests/)
  // The internet was cut off in the sandbox and not on the server.
  assert.match(gitShow('8d5631bd', 'batch-runner/core/sandbox_runner.py'), /"--network", "none"/)
  assert.match(await readRepoFile('docs/experiments/EXP030-032_SPECIFICATION.md'), /a network call, fails in the container and can succeed on the host/)

  // The table and the drawing have a cell for each task and run.
  const view = (await shown('sandbox-left-over')).view('en')
  assert.deepEqual([view.table.rows.length, view.layout(343).marks.length, view.layout(712).marks.length], [20, 60, 60])
})
/** The published grade of exp003 the site shows first: its rubric is the public one. */
async function reportGrade() {
  const { OFFICIAL_GRADE_IDS } = await import('../../../src/lib/officialExperimentScope.js')
  const found = [...OFFICIAL_GRADE_IDS].filter((id) => id.startsWith('exp003_'))
  assert.equal(found.length, 1)
  return { id: found[0] }
}
