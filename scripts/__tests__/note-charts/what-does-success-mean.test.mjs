// The numbers in the charts of the note about what a success means, counted
// again from another record than the one each chart was made from. The charts
// read the two indexes the page is served with. Here the task tables of the
// reports, the graded file itself, the public task catalog and the program as it
// was in July are read instead, and the checksums are those the design was
// approved with. Every claim that is not a number is held up as well.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import YAML from 'yaml'

import { builtCharts, everyChartIsRecounted, gitShow, groupBy, reportEntry, reportText, shownCharts } from '../note-charts-set.mjs'
import { readRepoFile } from '../note-text.mjs'

const SLUG = 'what-does-success-mean'
everyChartIsRecounted(SLUG, import.meta.url)

const [WORKBOOK, BRIEFING] = ['8079e27d', '9e8607e7']
const LANGUAGES = ['ko', 'en']
const count = (rows, holds) => rows.filter(holds).length
const checksum = (lines) => createHash('sha256').update([...lines].sort().join('\n')).digest('hex')
const chartOf = async (id) => (await shownCharts(SLUG)).find((one) => one.id === id)

/** The public list of tasks: the place of a task in it is how the charts name one. */
const { tasks: catalog } = JSON.parse(await readRepoFile('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json'))
const placeOf = new Map(catalog.map((task, place) => [task.task_id.slice(0, 8), place]))
const wholeId = new Map(catalog.map((task) => [task.task_id.slice(0, 8), task.task_id]))

/** The task table of a report: how each task was recorded, and the score, or null where the task ended in an error. */
const tableOf = async (id) => [...(await reportText(id)).matchAll(/^\| \d+ \| `([0-9a-f]{8})…` \|([^|]*)\|([^|]*)\| \S+ (success|error|qa_failed) \| (?:Yes|-) \| \d+ \| (?:(\d+)\/10|-) \|/gm)]
  .map(([, task, sector, job, status, score]) => ({ task, sector: sector.trim(), job: job.trim(), status, score: score ? Number(score) : null }))
const july = await tableOf('exp026')
const won = july.filter((row) => row.status === 'success')
const failed = july.filter((row) => row.status === 'qa_failed')
const errors = july.filter((row) => row.status === 'error')

/** The problems the model noted, up to three for a task, from the report's list of them. A task that is not in the list has none. */
const notesOf = async (id) => {
  const [, list] = (await reportText(id)).split('\n## QA Issues')
  return new Map(list.split('\n## ')[0].split('\n### ').slice(1).map((part) => [part.match(/`([0-9a-f]{8})…`/)[1], part.split('\n').filter((line) => line.startsWith('- ')).map((line) => line.slice(2))]))
}
const notes = await notesOf('exp026')

test('success-scores-of-220: every task stands on its score, and most successes scored between 5 and 7', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['success-scores-of-220']
  assert.equal(july.length, 220)
  assert.equal(checksum(july.map((row) => `${wholeId.get(row.task)},${row.status},${row.score ?? ''}`)), '9925ce93496c9b79902853a3f1c0b434cc6cbfb833da44117b2c1983236f5ce6')
  assert.deepEqual(data.tasks.map((own) => own.length), [6, 2, 6, 6, 39, 83, 49, 8, 20, 1])
  data.bins.forEach((bin, index) => assert.deepEqual([...data.tasks[index]].sort((a, b) => a - b), july.filter((row) => (row.score ?? -1) === bin).map((row) => placeOf.get(row.task)).sort((a, b) => a - b), `score ${bin}`))
  assert.deepEqual([numbers.total, numbers.won, numbers.failed, numbers.stopped], [220, won.length, failed.length, errors.length])
  assert.deepEqual([numbers.middle, numbers.highs], [count(won, (row) => row.score >= 5 && row.score <= 7), count(won, (row) => row.score >= 8)])
  assert.deepEqual([numbers.middle, numbers.highs], [171, 29])
  // "Most successes": far more than half of them. "The errors have no score."
  assert.ok(numbers.middle > numbers.won * 0.8)
  assert.ok(errors.every((row) => row.score === null) && [...won, ...failed].every((row) => row.score !== null))
  // The dashed line: every success is on its right and every failed self-check on its left.
  assert.ok(won.every((row) => row.score >= 5) && failed.every((row) => row.score < 5))
  // The two dots with a ring are the two results that were opened, and they stand where the note says.
  assert.deepEqual([data.workbook, data.briefing], [placeOf.get(WORKBOOK), placeOf.get(BRIEFING)])
  assert.deepEqual([numbers.workbook, numbers.briefing], [july.find((row) => row.task === WORKBOOK).score, july.find((row) => row.task === BRIEFING).score])
  for (const language of LANGUAGES) assert.deepEqual((await chartOf('success-scores-of-220')).view(language).table.rows.map((row) => row[1]), [6, 2, 6, 6, 39, 83, 49, 8, 20, 1])
})

test('success-44-jobs: five tasks for each job, 29 jobs without a failure, and the three errors of the software developers are code that broke off', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['success-44-jobs']
  const scores = new Map(july.map((row) => [row.task, row]))
  const jobs = groupBy(catalog, (task) => `${task.sector}: ${task.occupation}`)
  assert.equal(numbers.jobs, jobs.size)
  assert.ok([...jobs.values()].every((own) => own.length === 5))
  // The report prints the first letters of the job beside each score: the scores stand at the right jobs.
  for (const task of catalog) { const row = scores.get(task.task_id.slice(0, 8)); assert.ok(task.occupation.startsWith(row.job) && task.sector.startsWith(row.sector), task.task_id) }
  assert.deepEqual(data.scores, catalog.map((task) => scores.get(task.task_id.slice(0, 8)).score))
  assert.deepEqual([numbers.tasks, numbers.won, numbers.failed, numbers.stopped], [220, 200, 14, 6])
  assert.equal(numbers.whole, count([...jobs.values()], (own) => own.every((task) => scores.get(task.task_id.slice(0, 8)).status === 'success')))
  assert.equal(numbers.whole, 29)
  // Both opened results are tasks of one job: its highest and its lowest score.
  const analysts = catalog.filter((task) => task.occupation === 'Financial and Investment Analysts').map((task) => task.task_id.slice(0, 8))
  assert.ok(analysts.includes(WORKBOOK) && analysts.includes(BRIEFING))
  assert.deepEqual(data.opened, [WORKBOOK, BRIEFING].map((task) => placeOf.get(task)))
  // "For software developers, three ended in an error. All three stopped because the code broke off in the middle."
  const developers = catalog.filter((task) => task.occupation === 'Software Developers').map((task) => task.task_id.slice(0, 8)).filter((task) => scores.get(task).status === 'error')
  assert.equal(developers.length, 3)
  const { error_tasks: stopped } = await reportEntry('exp026')
  for (const task of developers) assert.match(stopped.find((one) => one.task_id.startsWith(task)).error, /unterminated (?:triple-quoted )?(?:f-)?string/, task)
  // "It looks as if our own program cut it short": it stops reading at the first ``` it meets, also where that stands inside the code.
  const reads = gitShow('865b3e4', 'batch-runner/core/subprocess_runner.py').match(/def extract_code[\s\S]*?\n\ndef /)[0]
  assert.match(reads, /```python[^\n]*\(\.\*\?\)[^\n]*```/)
  // One line for each job in the table, the same in both languages, with all five of its results.
  const [korean, english] = await Promise.all(LANGUAGES.map(async (language) => (await chartOf('success-44-jobs')).view(language).table.rows))
  assert.equal(korean.length, 44)
  korean.forEach((row, index) => assert.deepEqual(row[2].match(/\d+/g), english[index][2].match(/\d+/g)))
  assert.equal(korean.flatMap((row) => row[2].split(' · ')).length, 220)
})

test('success-two-tasks-in-22-runs: 18 successes for the spreadsheet before May 17, 16 of them below 5, and none after', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['success-two-tasks-in-22-runs']
  const { reports } = JSON.parse(await readRepoFile('public/generated/reports-index.json'))
  const has = (rows, task) => rows.some((row) => row.task === task)
  // "The experiments that had the two tasks and a self-check": every report with a score for one of them, and no other.
  // Up to the day this was written: a run of next year makes the sentence old, but it may not stop a deployment.
  const wanted = []
  for (const { short_id: id, meta, task_qa: scores } of reports) if (Object.keys(scores ?? {}).length && meta.date <= '2026-12-24') { const rows = await tableOf(id); if (has(rows, WORKBOOK) || has(rows, BRIEFING)) wanted.push({ id, date: meta.date, rows }) }
  wanted.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  assert.deepEqual(data.rows.map((row) => row.id), wanted.map((run) => run.id))
  assert.equal(numbers.runs, 22)
  const said = (rows, task) => { const row = rows.find((one) => one.task === task); return row ? { score: row.score ?? -1, recorded: row.status === 'qa_failed' ? 'failed' : row.status } : null }
  for (const [index, { rows, date }] of wanted.entries()) {
    assert.deepEqual([data.rows[index].workbook, data.rows[index].briefing, data.rows[index].date], [said(rows, WORKBOOK), said(rows, BRIEFING), date], wanted[index].id)
  }
  const lines = wanted.map(({ id, rows }) => [id, ...[WORKBOOK, BRIEFING].flatMap((task) => { const row = rows.find((one) => one.task === task); return [row?.status ?? '', row?.score ?? ''] })].join())
  assert.equal(checksum(lines), '5f0eba65b27dd3af9d74c2eb7f7da592eaa90712ac8fa3315191e754bb763633')

  const { history } = JSON.parse(await readRepoFile('public/generated/integrity-note.json'))
  assert.equal(numbers.changed, history.applied_at)
  const [before, after] = [wanted.filter((run) => run.date < history.applied_at), wanted.filter((run) => run.date > history.applied_at)]
  assert.deepEqual([numbers.before, data.changed, after.length], [before.length, before.length, 3])
  const workbooks = before.map((run) => said(run.rows, WORKBOOK)).filter((one) => one.recorded === 'success')
  assert.deepEqual([numbers.before, numbers.won, numbers.wonLow], [19, workbooks.length, count(workbooks, (one) => one.score < 5)])
  assert.deepEqual([numbers.won, numbers.wonLow], [18, 16])
  assert.ok(after.every((run) => said(run.rows, WORKBOOK).recorded !== 'success'))
  // "The last one had only the spreadsheet task", and the presentation was a success every time.
  assert.deepEqual(wanted.filter((run) => !has(run.rows, BRIEFING)).map((run) => run.id), [wanted.at(-1).id])
  const briefings = wanted.map((run) => said(run.rows, BRIEFING)).filter(Boolean)
  assert.deepEqual([numbers.briefings, numbers.briefingsWon], [briefings.length, count(briefings, (one) => one.recorded === 'success')])
  assert.equal(numbers.briefingsWon, 21)
  // "Before May 17, a success however low the score": no task with a score was anything else, and after it every low score failed.
  for (const run of before) assert.ok(run.rows.every((row) => (row.score === null) === (row.status === 'error') && row.status !== 'qa_failed'), run.id)
  for (const run of after) assert.ok(run.rows.every((row) => row.score === null || (row.score < 5) === (row.status === 'qa_failed')), run.id)
  // "The model, the instructions and the place where the code ran differed."
  const index = new Map(reports.map((entry) => [entry.short_id, entry.meta]))
  for (const field of ['model', 'execution_mode']) assert.ok(new Set(before.map((run) => index.get(run.id)[field])).size > 1, field)
})

test('success-what-the-check-wrote: 128 of 200 successes with something not confirmed, 6 with no problem, the presentation among them', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['success-what-the-check-wrote']
  const UNSEEN = ['truncat', 'unverified', 'unconfirmed', 'content preview is missing']
  const UNSEEN_RULES = [
    /no (?:\w+ )?(?:evidence|confirmation)\b/, /can(?:not|'t) (?:be )?(?:\w+ )?verif/, /not (?:\w+ )?(?:verified|verifiable|confirm(?:ed)?\b|evidenced|evident|inspectable|previewed|verify)/,
    /n't (?:\w+ )?(?:confirm|verify|prove|evidenced)/, /lacks (?:clear )?(?:evidence|confirmation)/,
  ]
  const kindOf = (task) => {
    const own = (notes.get(task) ?? []).map((line) => line.toLowerCase())
    return !own.length ? 'none' : own.some((line) => UNSEEN.some((word) => line.includes(word)) || UNSEEN_RULES.some((rule) => rule.test(line))) ? 'unseen' : 'other'
  }
  assert.equal(checksum(won.map((row) => `${wholeId.get(row.task)},${row.score},${kindOf(row.task)}`)), 'b4f8f4384fd7109cf029af87bcb236279bd258227a24548ee13d6cf2611c697a')
  assert.deepEqual(data.columns.map((column) => column.counts), data.columns.map(({ low, high }) => ['unseen', 'other', 'none'].map((kind) => count(won, (row) => row.score >= low && row.score <= high && kindOf(row.task) === kind))))
  assert.deepEqual([numbers.unconfirmed, numbers.other, numbers.none], [128, 66, 6])
  assert.equal(numbers.unconfirmed + numbers.other + numbers.none, numbers.won)
  // "One of the 6 with no problem noted at all", in the column of its score.
  assert.equal(kindOf(BRIEFING), 'none')
  assert.ok(numbers.briefing === 9 && data.columns[data.briefing].low <= 9 && data.columns[data.briefing].high >= 9)
  // The words the caption quotes are among those that were counted.
  assert.ok(won.some((row) => (notes.get(row.task) ?? []).some((line) => /cannot verify|cannot be verified/i.test(line))) && won.some((row) => (notes.get(row.task) ?? []).some((line) => /truncated/i.test(line))))

  // What the model was shown, in the program as it was before, during and after the run of July.
  for (const commit of ['eaa27890', '4306fa55', '865b3e4']) {
    const [step, preview] = [gitShow(commit, 'batch-runner/step2_run_inference.py'), gitShow(commit, 'batch-runner/core/file_preview.py')]
    assert.match(step, new RegExp(`if len\\(preview\\) > ${numbers.characters}:\\n\\s+preview = preview\\[:${numbers.characters}\\]`), commit)
    assert.match(preview, new RegExp(`for page in pdf\\.pages\\[:${numbers.pages}\\]:`), commit)
    // A PowerPoint file has no reader of its own: it gets the line with a name, a size and a type.
    assert.doesNotMatch(preview, /pptx/, commit)
    assert.match(preview, /preview not supported/, commit)
  }
  assert.equal(numbers.next, numbers.pages + 1)
  assert.match(JSON.stringify(YAML.parse(await readRepoFile('data/notes/success-layers.yaml'))), new RegExp(`"page_count":${numbers.slides}\\b`))
  // The table adds up to the same 200, and the legend prints the three totals.
  for (const language of LANGUAGES) {
    const view = (await chartOf('success-what-the-check-wrote')).view(language)
    assert.deepEqual([1, 2, 3].map((column) => view.table.rows.reduce((sum, row) => sum + row[column], 0)), [128, 66, 6])
    assert.deepEqual(view.table.rows.map((row) => row[4]), ['44%', '65%', '76%', '88%', '62%'])
    assert.deepEqual(view.legend.map((item) => Number(item.name.match(/\d+/)[0])), [128, 66, 6])
  }
})

test('success-self-score-vs-grade: 197 results with both scores, and the same own score with grades far apart', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['success-self-score-vs-grade']
  assert.deepEqual([numbers.first, numbers.firstMiddle, numbers.last, numbers.lastMiddle], [data.rows[0], data.rows.at(-1)].flatMap((row) => [row.score, Math.round(row.middle)]))
  const { OFFICIAL_GRADE_IDS } = await import('../../../src/lib/officialExperimentScope.js')
  const graded = async (name) => new Map(JSON.parse(await readRepoFile(`data/grades/${name}.json`)).tasks.map((task) => [task.task_id.slice(0, 8), task]))
  const sol = await graded([...OFFICIAL_GRADE_IDS].find((id) => id.startsWith('exp003_')))
  const other = await graded('exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_4__rubric_v2_tools')
  const february = await tableOf('exp003')
  assert.equal(numbers.stopped, count(february, (row) => row.status === 'error'))
  const checked = february.filter((row) => row.score !== null)
  // No judge was called for these: the grading program found no file of the kind it wanted, and wrote a 0.
  const unread = checked.filter((row) => sol.get(row.task).judge_call_count === 0)
  assert.ok(unread.every((row) => sol.get(row.task).pct === 0 && sol.get(row.task).selection_status !== 'ok'))
  assert.equal(numbers.unread, unread.length)
  const read = checked.filter((row) => !unread.includes(row)).map((row) => ({ ...row, grade: sol.get(row.task).pct, second: other.get(row.task).error ? null : other.get(row.task).pct }))
  assert.equal(numbers.graded, read.length)
  assert.equal(checksum(read.map((row) => `${wholeId.get(row.task)},${row.score},${row.grade},${row.second ?? ''}`)), 'f9242be9c3381ff6f7652a470b51312a40ae526416f2cc71c71087a8661c08cd')

  const middleOf = (values) => { const own = [...values].sort((a, b) => a - b); const half = own.length >> 1; return own.length % 2 ? own[half] : (own[half - 1] + own[half]) / 2 }
  for (const row of data.rows) {
    const own = read.filter((one) => one.score === row.score)
    assert.deepEqual(new Map(row.values), new Map(own.map((one) => [placeOf.get(one.task), Number(one.grade.toFixed(1))])), `own score ${row.score}`)
    assert.ok(Math.abs(row.middle - middleOf(own.map((one) => one.grade))) <= 0.051, `the middle of ${row.score}`)
    assert.deepEqual([...row.unread].sort((a, b) => a - b), unread.filter((one) => one.score === row.score).map((one) => placeOf.get(one.task)).sort((a, b) => a - b))
  }
  assert.deepEqual(data.rows.map((row) => Math.round(row.middle)), [83, 78, 69, 66, 60, 52, 44])
  const [high, low] = [read.filter((row) => row.score >= 5), read.filter((row) => row.score < 5)]
  assert.deepEqual([numbers.high, numbers.highBelow, numbers.low, numbers.lowAbove], [high.length, count(high, (row) => row.grade < 50), low.length, count(low, (row) => row.grade >= 50)])
  assert.deepEqual([numbers.high, numbers.highBelow, numbers.low, numbers.lowAbove], [161, 24, 36, 17])
  const both = read.filter((row) => row.second !== null)
  assert.deepEqual([numbers.both, numbers.close], [both.length, count(both, (row) => Math.round(Math.abs(row.grade - row.second) * 100) <= 1000)])
  assert.deepEqual([numbers.both, numbers.close], [192, 167])
  // "Results the model scored higher tended to get higher grades": the middle grade rises with every step.
  data.rows.slice(1).forEach((row, index) => assert.ok(row.middle < data.rows[index].middle, `own score ${row.score}`))
  // "Results with the same self-check score got very different grades": in every row more than 50 points lie between the lowest and the highest.
  for (const row of data.rows) { const values = row.values.map(([, value]) => value); assert.ok(Math.max(...values) - Math.min(...values) > 50, `own score ${row.score}`) }
  // "exp003 was run with GPT-5.2-chat, so these grades say nothing about the quality of exp026": that stays so when another experiment is graded.
  const { reports } = JSON.parse(await readRepoFile('public/generated/reports-index.json'))
  const [{ meta, summary }, inJuly] = [numbers.run, numbers.july].map((id) => reports.find((entry) => entry.short_id === id))
  assert.deepEqual([numbers.month, numbers.model, numbers.total], [`--${meta.date.slice(5, 7)}`, meta.model, summary.total_tasks])
  assert.notEqual(inJuly.meta.model, meta.model)
})

test('success-missing-internet: 10 of 14 that failed and 27 of 200 that did not, fewer with every step of the score', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['success-missing-internet']
  // The 37 tasks were picked by reading all 613 notes of July, the last four of them in a second reading. They are written down here, so that a changed rule cannot move them.
  const flagged = {
    failed: ['c94452e4', '8079e27d', 'f1be6436', '6d2c8e55', '02aa1805', '0818571f', '11593a50', '94925f49', 'f2986c1f', '105f8ad0'],
    won: ['bbe0a93b', 'a10ec48c', 'fccaa4a1', '2fa8e956', '0e4fe8cd', 'a941b6d8', 'e21cd746', 'a1963a68', '8314d1b1', '74d6e8b0', '61e7b9c6', '60221cd0', '1a78e076', '3600de06', 'e14e32ba', '5ad0c554', '90f37ff3', '1bff4551', 'b57efde3', '9efbcd35', '1d4672c8', 'bb499d9c', '5349dd7b', 'f5d428fd', 'bd72994f', 'f84ea6ac', '46bc7238'],
  }
  const all = [...flagged.failed, ...flagged.won]
  assert.equal(checksum(all.map((task) => wholeId.get(task))), '8ece8723497b9249ecd6e2404396203aacc86be8f9cc095add2e17a3b0f55c26')
  assert.deepEqual([[...notes.values()].flat().length, all.length], [613, 37])
  assert.ok(flagged.failed.every((task) => failed.some((row) => row.task === task)) && flagged.won.every((task) => won.some((row) => row.task === task)))
  const bounds = [[0, 4], [5, 5], [6, 6], [7, 7], [8, 10]]
  assert.deepEqual(data.groups.map(({ low, high }) => [low, high]), bounds)
  data.groups.forEach((group, index) => {
    const own = july.filter((row) => row.score !== null && row.score >= bounds[index][0] && row.score <= bounds[index][1])
    assert.deepEqual([...group.tasks].sort((a, b) => a - b), own.map((row) => placeOf.get(row.task)).sort((a, b) => a - b))
    assert.deepEqual(new Set(group.tasks.slice(0, group.noted)), new Set(own.filter((row) => all.includes(row.task)).map((row) => placeOf.get(row.task))))
  })
  assert.deepEqual(data.groups.map((group) => [group.tasks.length, group.noted]), [[14, 10], [39, 12], [83, 10], [49, 4], [29, 1]])
  assert.deepEqual([numbers.failed, numbers.failedNoted, numbers.won, numbers.wonNoted, numbers.stopped], [failed.length, 10, won.length, 27, errors.length])
  // The share falls from each group to the next.
  const shares = data.groups.map((group) => group.noted / group.tasks.length)
  shares.slice(1).forEach((share, index) => assert.ok(share < shares[index]))
  // The outlined square is the spreadsheet, and it is one of the 10.
  assert.equal(data.workbook, placeOf.get(WORKBOOK))
  assert.ok(data.groups[0].tasks.slice(0, data.groups[0].noted).includes(data.workbook))
  // "A set of home flyers came with the list of homes in an Excel file."
  const flyers = catalog[placeOf.get('11593a50')]
  assert.ok(flyers.occupation === 'Real Estate Sales Agents' && flyers.reference_file_paths.some((path) => /listings\.xlsx$/.test(path)))
  // "Experiments outside the sandbox had the same notes": May and March ran on our own server, and low scores there say it outright.
  for (const id of ['exp013', 'exp025']) {
    assert.equal((await reportEntry(id)).meta.execution_mode, 'subprocess')
    const low = new Set((await tableOf(id)).filter((row) => row.score !== null && row.score < 5).map((row) => row.task))
    assert.ok([...(await notesOf(id))].filter(([task, lines]) => low.has(task) && lines.some((line) => /online research|live web|web access|internet/i.test(line))).length >= 3, id)
  }
  // "The standard guidance our program adds to every task said not to use it": the same file in March, in May and today.
  const guidance = 'batch-runner/prompts/subprocess_occupation_codegen.yaml'
  assert.match(await readRepoFile(guidance), /Do NOT use any external APIs or network requests/)
  for (const commit of ['ee757e376a895b09e20deef4d7b8d47e06dc8874', '6e0001503ad4f3760c007dc1981d3bdc53dd785d']) assert.equal(gitShow(commit, guidance), await readRepoFile(guidance), commit)
  // "The tasks that ended in an error were never self-checked."
  assert.ok(errors.every((row) => row.score === null && !notes.has(row.task)))
})
