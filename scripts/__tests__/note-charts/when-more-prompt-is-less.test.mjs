// The numbers in the charts of the note about long instructions, counted again
// from another record than the one the chart was made from, and every claim of
// their texts that is not a number.
//
// The charts were made from the report index, the task tables of the reports,
// the settings files as they are today and two facts files. Here the numbers
// come from the commits in which each run wrote down its own results, and from
// the settings and the program as they were on that day.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import YAML from 'yaml'

import { builtCharts, everyChartIsRecounted, gitShow, reportEntry, reportText, shownCharts } from '../note-charts-set.mjs'
import { NOTE_SLUGS, loadNotes, readRepoFile } from '../note-text.mjs'

const SLUG = NOTE_SLUGS.prompt
everyChartIsRecounted(SLUG, import.meta.url)

/** The four runs of this note, each with the commit that holds its results: the first run of exp004 is only there. */
const RUNS = {
  exp003: { commit: 'fa8e992f', name: 'exp003_GPT52Chat_baseline_runner_exec' },
  'exp004-first': { commit: '6fc3554ac7c72dae27db8f227d5d2f996aa66efb', name: 'exp004_GPT52Chat_elicit_runner_exec' },
  exp004: { commit: '8b51e672949300711001a7eca998810113562a62', name: 'exp004_GPT52Chat_elicit_runner_exec' },
  exp005: { commit: '1b3ca0f8', name: 'exp005_GPT52Chat_elicit_v2_runner_exec' },
}
const NAMES = Object.keys(RUNS)
const lazy = (make) => { const kept = new Map(); return (key) => { if (!kept.has(key)) kept.set(key, make(key)); return kept.get(key) } }
/** What a run wrote for its report, and the full results with the answers of the model. */
const reportOf = lazy((run) => JSON.parse(gitShow(RUNS[run].commit, `batch-runner/results/${RUNS[run].name}/report/report_data.json`)))
const resultsOf = lazy((run) => JSON.parse(gitShow(RUNS[run].commit, `batch-runner/results/${RUNS[run].name}/${RUNS[run].name}.json`)).results)
const settingsAt = (commit, name) => YAML.parse(gitShow(commit, `batch-runner/experiments/${name}.yaml`))
const suffixOf = (settings) => settings.condition_a.prompt.suffix.trim()
const wordsIn = (text) => text.match(/\S+/g)
const sha256 = (lines) => createHash('sha256').update(lines.join('\n')).digest('hex')
const count = (values, holds) => values.filter(holds).length
const catalog = JSON.parse(await readRepoFile('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json')).tasks

const failedFirst = lazy((run) => new Set(resultsOf(run).filter((task) => task.retried).map((task) => task.task_id)))
const failedInTheEnd = lazy((run) => new Map(reportOf(run).error_tasks.map((task) => [task.task_id, task.error])))
const ownScore = (run, task) => resultsOf(run).find((result) => result.task_id === task).qa_score
/** Told apart by the one sentence each of the three leaves behind. */
const causeOf = (error) => (/No such file or directory: '(?:libreoffice|soffice)'/.test(error) ? 'libreoffice' : /name 'CONFIDENCE' is not defined/.test(error) ? 'confidence' : /Page count is outside required range/.test(error) ? 'pages' : 'other')

const built = await builtCharts(SLUG)
const shown = Object.fromEntries((await shownCharts(SLUG)).map((chart) => [chart.id, chart]))

test('the four runs are those of the published reports, and a task was run again exactly when its first try had failed', async () => {
  for (const run of NAMES) {
    const [report, results] = [reportOf(run), resultsOf(run)]
    assert.equal(results.length, 220)
    assert.equal(failedFirst(run).size, report.summary.retried_count, run)
    assert.ok(results.every((task) => task.retried === (task.resume_round !== null && task.resume_round !== undefined)), run)
    // No task that failed for good was left without a second try.
    assert.ok([...failedInTheEnd(run).keys()].every((task) => failedFirst(run).has(task)), run)
    if (run === 'exp004-first') continue
    const { summary, error_tasks: errors } = await reportEntry(run)
    assert.deepEqual([summary.retried_count, summary.error_count], [failedFirst(run).size, failedInTheEnd(run).size], run)
    assert.deepEqual(errors.map((task) => task.task_id).sort(), [...failedInTheEnd(run).keys()].sort(), run)
  }
  assert.deepEqual(NAMES.map((run) => failedFirst(run).size), [37, 68, 72, 59])
})

test('prompt-instruction-text: every word of the three instructions, as the runs had them', () => {
  const { numbers, data } = built['prompt-instruction-text']
  const settings = [settingsAt('18a7f101', RUNS.exp003.name), settingsAt('83d206db', RUNS.exp004.name), settingsAt('6c97ffac', RUNS.exp005.name)]
  const texts = settings.map(suffixOf)
  const paragraphs = texts.map((text) => text.split(/\n[ \t]*\n/).map((paragraph) => paragraph.trim()))
  // Paragraph by paragraph the same lengths of the same words.
  paragraphs.forEach((own, page) => assert.deepEqual(data.pages[page].map((index) => data.paragraphs[index].words), own.map((paragraph) => wordsIn(paragraph).map((word) => word.length))))
  const partOf = (paragraph) => (paragraphs[0].includes(paragraph) ? 'short' : /LibreOffice/.test(paragraph) ? 'libreoffice' : /CONFIDENCE/.test(paragraph) ? 'confidence' : /^(?:STEP|Video|Mandatory|If any|This is IMPORTANT)/.test(paragraph) ? 'checks' : 'rules')
  const lines = paragraphs.flatMap((own, page) => own.map((paragraph, index) => `${['exp003', 'exp004', 'exp005'][page]} ${index} ${partOf(paragraph)} ${wordsIn(paragraph).length} ${wordsIn(paragraph).join('').length}`))
  assert.equal(sha256(lines.sort()), '0e689176fd17ae42919413670877bd0bc8cf3086ba39d3c4706ede93681e99ff')
  const words = (page, part) => paragraphs[page].filter((paragraph) => partOf(paragraph) === part).flatMap(wordsIn).length
  assert.deepEqual([numbers.short, numbers.long, numbers.revised], texts.map((text) => wordsIn(text).length))
  assert.deepEqual([numbers.libreoffice, numbers.confidence, numbers.others], [words(1, 'libreoffice'), words(1, 'confidence'), words(1, 'rules') + words(1, 'checks')])
  assert.equal(numbers.asked, words(1, 'libreoffice') + words(1, 'confidence'))
  assert.ok(Math.abs((100 * numbers.asked) / numbers.long - numbers.share) <= 0.5)
  // "Include 21 dashes and other signs": pieces of the long text in which no letter and no digit stands.
  assert.deepEqual([numbers.marks, count(wordsIn(texts[1]), (word) => !/[A-Za-z0-9]/.test(word))], [21, 21])
  // "The 108 words of the short instructions are all in the long ones too", and in the revised ones.
  for (const page of [1, 2]) assert.ok(paragraphs[0].every((paragraph) => paragraphs[page].includes(paragraph)))
  // Only the second check was changed, and the drawing frames that one.
  assert.deepEqual(paragraphs[1].flatMap((paragraph, index) => (paragraphs[2][index] === paragraph ? [] : [index])), [12])
  assert.match(paragraphs[2][12], /^STEP 2: Inspect the PNGs programmatically/)
  // The confidence number stands near the very end: one paragraph comes after it.
  assert.equal(paragraphs[1].findIndex((paragraph) => /CONFIDENCE/.test(paragraph)), paragraphs[1].length - 2)
  // What a paragraph is called fits what it says, in the order of the long instructions.
  const heads = [/generate the\s+actual file/, /plain-text summary/, /^Special characters/, /^Graphics/, /^PDFs/, /^Fonts/, /^Deliverable text/, /^Verbosity/, /^Filetypes/, /^Video files/, /^Mandatory/, /^STEP 1/, /^STEP 2: Display/, /^STEP 3/, /^STEP 4/, /^STEP 5/, /^If any of these checks/, /IMPORTANT and MANDATORY/, /CONFIDENCE/, /reference files first/]
  paragraphs[1].forEach((paragraph, index) => assert.match(paragraph, heads[index]))
  const marks = shown['prompt-instruction-text'].view('en').layout(712).marks
  const nameOf = (words, page) => marks.find((mark) => mark.value === `${words} words` && mark.name.startsWith(`${page} · `)).name
  assert.match(nameOf(32, 'Long'), /Make PDFs with LibreOffice/)
  assert.match(nameOf(69, 'Long'), /First check: .*LibreOffice/)
  assert.match(nameOf(35, 'Long'), /confidence number/)
  assert.match(nameOf(44, 'Revised'), /Second check: .*program/)
  // "The standard guidance our program added to all three experiments": the same file each time, and the same few lines before the task.
  assert.equal(new Set(['8b47573e', '83d206db', '6c97ffac'].map((commit) => gitShow(commit, 'batch-runner/prompts/subprocess_occupation_codegen.yaml'))).size, 1)
  assert.equal(new Set(settings.map(({ condition_a: { prompt } }) => JSON.stringify({ ...prompt, suffix: null }))).size, 1)
  // "Went on to stop a number of tasks": a program or a confidence number stopped some in every run with these instructions.
  for (const run of NAMES.slice(1)) assert.ok([...failedInTheEnd(run).values()].some((error) => ['libreoffice', 'confidence'].includes(causeOf(error))), run)
})

test('prompt-same-tasks-twice: who got better and who got worse, from the results of each run', () => {
  const { numbers, data } = built['prompt-same-tasks-twice']
  assert.deepEqual([numbers.better, numbers.worse, numbers.firstBetter, numbers.firstWorse, numbers.secondBetter, numbers.secondWorse, numbers.revisedBetter, numbers.revisedWorse], data.pairs.flatMap((pair) => [pair.better.length, pair.worse.length]))
  const pairs = [['exp004-first', 'exp004'], ['exp003', 'exp004-first'], ['exp003', 'exp004'], ['exp003', 'exp005']]
  const lines = []
  pairs.forEach(([one, other], index) => {
    const of = (before, after) => catalog.filter(({ task_id: id }) => failedFirst(one).has(id) === before && failedFirst(other).has(id) === after).map(({ task_id: id }) => id)
    const [better, worse, both, neither] = [of(true, false), of(false, true), of(true, true), of(false, false)]
    const { better: left, worse: right, failedBoth, succeededBoth } = data.pairs[index]
    assert.deepEqual([left, right].map((own) => own.map((task) => catalog[task].task_id)), [better, worse])
    assert.deepEqual([failedBoth, succeededBoth], [both.length, neither.length])
    assert.equal(better.length + worse.length + both.length + neither.length, 220)
    for (const [name, ids] of Object.entries({ better, worse, bothFailed: both })) lines.push(...ids.map((id) => `${one}>${other} ${name} ${id}`))
  })
  assert.equal(sha256(lines.sort()), 'a7e21aa584b46e0c0d5c444fd3970376076fcc7accc153ccbc0941a92927c3cb')
  assert.deepEqual(data.pairs.map((pair) => [pair.better.length, pair.worse.length]), [[28, 32], [19, 50], [10, 45], [10, 32]])
  assert.equal(numbers.changed, numbers.better + numbers.worse)
  // "When the instructions changed, far more tasks got worse than better": about even in the first pair, more than twice as many in each of the others.
  const [same, ...changed] = data.pairs.map((pair) => pair.worse.length / pair.better.length)
  assert.ok(same < 1.2 && changed.every((share) => share > 2.5))
  // Even odds would give the first pair often (p = 0.70) and the others almost never.
  const choose = (n, k) => Array.from({ length: k }, (_, i) => (n - i) / (i + 1)).reduce((product, factor) => product * factor, 1)
  const chance = ({ better, worse }) => { const [n, low] = [better.length + worse.length, Math.min(better.length, worse.length)]; return Math.min(1, 2 * Array.from({ length: low + 1 }, (_, k) => choose(n, k)).reduce((sum, ways) => sum + ways, 0) / 2 ** n) }
  assert.ok(chance(data.pairs[0]) > 0.6 && data.pairs.slice(1).every((pair) => chance(pair) < 0.001))
  // "The same long instructions run twice", and nothing in the program between: only a rerun more was allowed.
  const [first, second] = [settingsAt(RUNS['exp004-first'].commit, RUNS.exp004.name), settingsAt('83d206db', RUNS.exp004.name)]
  assert.deepEqual([first.execution.resume_max_rounds, second.execution.resume_max_rounds], [1, 2])
  assert.deepEqual({ ...first, execution: null }, { ...second, execution: null })
})

test('prompt-pdf-tasks: the first failures of the tasks an expert answered with a PDF, and what the server had', async () => {
  const { numbers, data } = built['prompt-pdf-tasks']
  assert.deepEqual([numbers.pdfShort, numbers.pdfFirst, numbers.pdfSecond, numbers.pdfRevised, numbers.restShort, numbers.restFirst, numbers.restSecond, numbers.restRevised], [...data.pdf.failed, ...data.rest.failed])
  const isPdf = new Set(catalog.filter((task) => task.deliverable_file_extensions.some((extension) => extension.toLowerCase() === '.pdf')).map((task) => task.task_id))
  const unknown = new Set(catalog.filter((task) => task.deliverable_file_extensions.length === 0).map((task) => task.task_id))
  assert.deepEqual([numbers.pdf, numbers.rest, numbers.known, numbers.unknown], [isPdf.size, 220 - isPdf.size, 220 - isPdf.size - unknown.size, unknown.size])
  const failed = NAMES.map((run) => [...failedFirst(run)])
  assert.deepEqual(data.pdf.failed, failed.map((own) => count(own, (task) => isPdf.has(task))))
  assert.deepEqual(data.rest.failed, failed.map((own) => count(own, (task) => !isPdf.has(task))))
  assert.deepEqual(data.unknown, failed.map((own) => count(own, (task) => unknown.has(task))))
  assert.deepEqual(data.known, data.rest.failed.map((all, run) => all - data.unknown[run]))
  for (const { tasks, failed: counts, share } of [data.pdf, data.rest]) counts.forEach((own, run) => assert.ok(Math.abs((100 * own) / tasks - share[run]) <= 0.05))
  assert.equal(sha256(NAMES.flatMap((run) => [...failedFirst(run)].map((task) => `${run} ${task} ${isPdf.has(task) ? 'pdf' : 'rest'}`)).sort()), '1caa8ed9995534d761677db1aeb9ceda0069b1d76ef0722bcd1518856641e5da')
  // "12 of the 35 without an expert answer ask for a PDF in the task itself". The texts are not in the repository, but the public rubric is, and it wants a PDF of each of them.
  const { asks_for_pdf: also } = YAML.parse(await readRepoFile(`data/notes/charts/${SLUG}.yaml`))
  assert.deepEqual([numbers.alsoPdf, new Set(also.value).size], [12, 12])
  const { tasks: graded } = JSON.parse(await readRepoFile('data/grades/exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_4__rubric_v2_tools.json'))
  for (const id of also.value) {
    const task = graded.find((one) => one.task_id.startsWith(id))
    assert.ok(unknown.has(task.task_id) && task.items.some(({ criterion }) => /\b(?:deliver|provide|submi|create|format|presentation|exactly one|single)[^.]*\bPDF\b/i.test(criterion)), id)
  }
  // "In both runs about 70% of the extra first-try failures came from these tasks": 22 of 31, and 24 of 35.
  for (const run of [1, 2]) {
    const share = (100 * (data.pdf.failed[run] - data.pdf.failed[0])) / (failedFirst(NAMES[run]).size - failedFirst('exp003').size)
    assert.ok(Math.abs(share - numbers.about) < 2, share)
    // "Most of those succeeded when they were rerun", of all PDF tasks and of those that had not failed with the short instructions.
    const own = [...failedFirst(NAMES[run])].filter((task) => isPdf.has(task))
    for (const tasks of [own, own.filter((task) => !failedFirst('exp003').has(task))]) assert.ok(count(tasks, (task) => !failedInTheEnd(NAMES[run]).has(task)) > tasks.length * 0.7)
  }
  // "Failed often when we asked for a program that was missing": the two runs with that are the only ones above the other tasks.
  const missing = data.asked.map((asked, run) => asked && !data.installed[run])
  assert.deepEqual(missing, [false, true, true, false])
  assert.deepEqual(data.pdf.share.map((share, run) => share > data.rest.share[run]), missing)
  assert.ok(Math.min(data.pdf.share[1], data.pdf.share[2]) > 2 * Math.max(data.pdf.share[0], data.pdf.share[3]))
  // Asked: from the instructions of that day. On the server: whether the settings of the server install it, and whether the experiment asked them to.
  const { installed } = YAML.parse(await readRepoFile(`data/notes/charts/${SLUG}.yaml`))
  assert.deepEqual(installed.value, data.installed)
  installed.commits.forEach((commit, run) => {
    const [workflow, settings] = [gitShow(commit, installed.file), settingsAt(commit, RUNS[NAMES[run]].name)]
    assert.equal(/apt-get install[\s\S]*?libreoffice/.test(workflow) && settings.execution.install_libreoffice === true, installed.value[run], NAMES[run])
    assert.equal(suffixOf(settings).includes('LibreOffice'), data.asked[run], NAMES[run])
  })
  // "The errors from first tries were not kept": a result of a task that was run again says only how the last try ended.
  assert.ok(resultsOf('exp004').filter((task) => task.retried && task.status === 'success').every((task) => !task.error))
})

test('prompt-failed-tasks: which tasks failed for good, when and why', () => {
  const { numbers, data } = built['prompt-failed-tasks']
  const CODES = ['none', 'libreoffice', 'confidence', 'pages', 'other']
  const rows = catalog.map(({ task_id: task }) => ({ task, causes: NAMES.map((run) => { const error = failedInTheEnd(run).get(task); return error === undefined ? null : causeOf(error) }) })).filter(({ causes }) => causes.some(Boolean))
  assert.equal(sha256(rows.map(({ task, causes }) => `${task} ${causes.map((cause) => cause ?? '-').join(' ')}`).sort()), '4e7f64af00c32922f182020a02ce9029427ba7605642576519a967fdbbb97ee2')
  // Each column of the drawing is that task in the four runs.
  assert.deepEqual([...data.order].sort((a, b) => a - b), rows.map(({ task }) => catalog.findIndex((one) => one.task_id === task)))
  data.order.forEach((index, column) => {
    const { task, causes } = rows.find((row) => row.task === catalog[index].task_id)
    assert.equal(data.ids[column], task.slice(0, 8))
    assert.deepEqual(data.rows.map((own) => CODES[own[column]]), causes.map((cause) => cause ?? 'none'))
  })
  const times = ({ causes }) => count(causes, Boolean)
  const byInstructions = ({ causes }) => causes.some((cause) => cause && cause !== 'other')
  const often = rows.filter((row) => times(row) > 1)
  assert.deepEqual([numbers.tasks, numbers.often, numbers.once], [rows.length, often.length, count(rows, (row) => times(row) === 1)])
  assert.deepEqual([numbers.stopped, numbers.onlyThen], [count(rows, byInstructions), count(rows, (row) => byInstructions(row) && times(row) === 1)])
  assert.ok(numbers.onlyThen > numbers.stopped * 0.8, '"most" of them')
  assert.deepEqual(data.rows.map((own) => count(own, Boolean)), NAMES.map((run) => failedInTheEnd(run).size))
  // How many stopped at something the instructions asked for, and how many at something else.
  assert.deepEqual(data.rows.map((own) => [count(own, (cell) => ['libreoffice', 'confidence', 'pages'].includes(CODES[cell])), count(own, (cell) => CODES[cell] === 'other')]), [[0, 9], [16, 13], [9, 11], [8, 13]])
  // The short instructions asked for none of it, and nothing of this kind stopped a task there.
  assert.ok(data.rows[0].every((cell) => cell === 0 || CODES[cell] === 'other'))
  // "Most of the 17 repeated other errors": in most of them they are more than half of what went wrong, and most of those errors look for a column that is not there.
  assert.ok(count(often, ({ causes }) => count(causes, (cause) => cause === 'other') > times({ causes }) / 2) > often.length / 2)
  const others = often.flatMap(({ task, causes }) => causes.flatMap((cause, run) => (cause === 'other' ? [failedInTheEnd(NAMES[run]).get(task)] : [])))
  assert.ok(count(others, (error) => /KeyError|column not found|header row/.test(error)) > others.length / 2)
  // "One of the 3 failed because our own program cut the code short": the code stops inside a string at the first ``` of its own,
  // and what the program left over begins with the word after that ```.
  const always = rows.filter((row) => times(row) === 4).map(({ task }) => task)
  assert.equal(always.length, numbers.always)
  const cut = always.filter((task) => NAMES.every((run) => {
    const { deliverable_text: left } = resultsOf(run).find((result) => result.task_id === task)
    return /SyntaxError: unterminated/.test(failedInTheEnd(run).get(task)) && /^overpassql(?:\\n"|$)/m.test(left)
  }))
  assert.deepEqual([cut.length, cut[0].slice(0, 8)], [numbers.cut, '854f3814'])
  assert.equal(numbers.cut, 1)
  assert.match(gitShow('83d206db', 'batch-runner/core/subprocess_runner.py'), /pattern = r"```python\\s\*\\n\(\.\*\?\)```"/)
  // How often a failed task could be run again: once in the first run of exp004 and in exp005, twice in the others.
  const reruns = [['8b47573e', 'exp003'], [RUNS['exp004-first'].commit, 'exp004-first'], ['83d206db', 'exp004'], ['6c97ffac', 'exp005']].map(([commit, run]) => settingsAt(commit, RUNS[run].name).execution.resume_max_rounds)
  assert.deepEqual(reruns, [2, 1, 2, 1])
  for (const [index, run] of NAMES.entries()) assert.equal(Math.max(...resultsOf(run).map((task) => task.resume_round ?? 0)), reruns[index], run)
  // The table begins with the causes, and they add up to every failure.
  const table = shown['prompt-failed-tasks'].view('en').table.rows
  assert.deepEqual(table.slice(0, 4).map((row) => row.slice(1)), CODES.slice(1).map((code) => NAMES.map((run) => count([...failedInTheEnd(run).values()], (error) => causeOf(error) === code) || null)))
  assert.equal(table.length, 4 + rows.length)
})

test('prompt-confidence-number: the last number in both answers to the same task', () => {
  const { numbers, data } = built['prompt-confidence-number']
  const last = (run) => new Map(resultsOf(run).map((task) => [task.task_id, { ended: task.status, number: Number((task.deliverable_text ?? '').split(/CONFIDENCE\s*\[/).slice(1).at(-1)?.match(/^(\d+)\]/)?.[1] ?? NaN) }]))
  const [first, second] = [last('exp004-first'), last('exp004')]
  const both = catalog.map((task) => task.task_id).filter((task) => first.get(task).ended === 'success' && second.get(task).ended === 'success')
  const own = both.filter((task) => !Number.isNaN(first.get(task).number + second.get(task).number))
  assert.deepEqual([both.length, own.length, numbers.pairs], [180, 172, 172])
  const pairs = own.map((task) => [task.slice(0, 8), first.get(task).number, second.get(task).number])
  assert.deepEqual(data.pairs.map(([task, ...values]) => [catalog[task].task_id.slice(0, 8), ...values]), pairs)
  assert.equal(createHash('sha256').update(JSON.stringify([...pairs].sort((a, b) => (a[0] < b[0] ? -1 : 1)))).digest('hex'), '3421b9a629253ce45e1d665923659fd55387c3ca06ff4d4618727169d5aba8d7')

  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length
  const apart = (values) => mean(values.map(([one, other]) => Math.abs(one - other)))
  const link = (values) => {
    const [xs, ys] = [values.map(([x]) => x), values.map(([, y]) => y)]
    const spread = (own) => Math.sqrt(mean(own.map((value) => (value - mean(own)) ** 2)))
    return mean(values.map(([x, y]) => (x - mean(xs)) * (y - mean(ys)))) / (spread(xs) * spread(ys))
  }
  // Paired at random: all ways to shift the second run against the first give every pair once.
  const shifted = (values) => mean(values.map((_, by) => apart(values.map(([one], index) => [one, values[(index + by) % values.length][1]]))))
  const numbersOf = pairs.map(([, ...values]) => values)
  const scores = own.map((task) => [ownScore('exp004-first', task), ownScore('exp004', task)])
  assert.deepEqual([apart(numbersOf), shifted(numbersOf), apart(scores), shifted(scores)].map((value) => value.toFixed(1)), [String(numbers.apart), String(numbers.random), numbers.own, numbers.ownRandom])
  // "Unrelated", while the self-check scores "did repeat fairly well".
  assert.ok(Math.abs(link(numbersOf)) < 0.05 && link(scores) > 0.6)
  assert.ok(apart(numbersOf) > 0.95 * shifted(numbersOf) && apart(scores) < 0.6 * shifted(scores))
  // The two scales: a number from 0 to 100, a score up to 10.
  assert.match(suffixOf(settingsAt('83d206db', RUNS.exp004.name)), /CONFIDENCE\[XX\], where XX is an integer between 0 and 100/)
  assert.ok(numbersOf.flat().every((value) => value >= numbers.low && value <= numbers.high) && scores.flat().every((value) => value >= 0 && value <= numbers.full))
})

test('prompt-confidence-number: nobody has graded a run of exp004', async () => {
  const grades = JSON.parse(await readRepoFile('public/generated/grades-index.json'))
  assert.equal(count(grades, (grade) => grade.id.startsWith('exp004_')), 0)
})

test('prompt-length: length and first failures of every run with this model on our server', async () => {
  const { numbers, data } = built['prompt-length']
  // Every run of that spring with all tasks and this model whose code ran on our server, and no other.
  const { reports } = JSON.parse(await readRepoFile('public/generated/reports-index.json'))
  const wanted = reports.filter(({ meta, summary }) => meta.date < '2026-06' && meta.model === 'gpt-5.2-chat' && meta.execution_mode === 'subprocess' && summary.total_tasks === 220).map((entry) => entry.short_id).sort()
  assert.deepEqual([...new Set(data.rows.map((row) => row.id))].sort(), wanted)

  // Two of them were run twice under one number. The report of the first time stands in its commit.
  const { replaced } = YAML.parse(await readRepoFile(`data/notes/charts/${SLUG}.yaml`))
  const read = (text) => {
    const of = (pattern) => text.match(pattern)[1]
    return { date: of(/^\| \*\*Date\*\* \| (\S+) \|/m), failed: Number(of(/^\| Retried Tasks \| (\d+) \|/m)), atEnd: Number(of(/^\| Errors \| (\d+) \|/m)) }
  }
  const nameOf = async (id) => (await reportEntry(id)).meta.experiment_id
  const recounted = []
  for (const id of wanted) recounted.push({ id, ...read(await reportText(id)) })
  for (const [id, { commit }] of Object.entries(replaced)) recounted.push({ id, ...read(gitShow(commit, `batch-runner/results/${await nameOf(id)}/report/report.md`)) })
  const key = (row) => `${row.id} ${row.date} ${row.failed} ${row.atEnd}`
  assert.deepEqual(data.rows.map(key).sort(), recounted.map(key).sort())
  assert.equal(numbers.runs, wanted.length + Object.keys(replaced).length)
  assert.deepEqual([replaced.exp020.date, replaced.exp020.failed_first, replaced.exp020.errors], Object.values(read(gitShow(replaced.exp020.commit, `batch-runner/results/${await nameOf('exp020')}/report/report.md`))))

  // The words of the instructions and the reruns allowed, from the settings as they were when the results came in.
  const commits = { exp003: 'fa8e992f', exp004: '83d206db', exp005: '1b3ca0f8', exp006: '8c09a688', exp007: '28aa7447', exp008: '4fed01b8', exp009: '23efa19a', exp011: '57943f3a', exp017: 'ab3cade4', exp018: 'ce24d581', exp019: '40fe5096', exp020: '85e543c3' }
  const names = Object.fromEntries(await Promise.all(wanted.map(async (id) => [id, await nameOf(id)])))
  for (const row of data.rows) {
    const again = replaced[row.id]
    const isFirst = again && data.rows.some((other) => other.id === row.id && other.date > row.date)
    const settings = settingsAt(isFirst ? again.commit : commits[row.id], names[row.id])
    assert.deepEqual([row.words, row.reruns], [wordsIn(suffixOf(settings)).length, settings.execution.resume_max_rounds], `${row.id} of ${row.date}`)
    if (isFirst) assert.equal(again.reruns, settings.execution.resume_max_rounds)
  }

  const [early, late] = [data.rows.filter((row) => row.date < '2026-03-02'), data.rows.filter((row) => row.date >= '2026-03-02')]
  assert.deepEqual([early.length, late.length], [5, 9], 'the legend says five runs and nine')
  assert.ok(data.rows.every((row) => row.after === late.includes(row)))
  assert.deepEqual([numbers.before, numbers.firstDay, numbers.lastDay], ['--02', 26, 28])
  assert.deepEqual([...new Set(early.map((row) => row.date))], ['2026-02-26', '2026-02-27', '2026-02-28'])
  assert.deepEqual(early.filter((row) => row.words === numbers.long).map((row) => row.failed), [numbers.longFirst, numbers.longSecond])
  const same = late.filter((row) => row.words === numbers.later)
  assert.equal(same.length, 5, 'the caption says five runs')
  assert.deepEqual([Math.min(...same.map((row) => row.failed)), Math.max(...same.map((row) => row.failed))], [numbers.laterLeast, numbers.laterMost])
  assert.ok(same.every((row) => row.date > '2026-03-20' && row.date < '2026-04-10'), 'late March and early April')
  // "About half the failures" at nearly the same length.
  const mean = (rows) => rows.reduce((sum, row) => sum + row.failed, 0) / rows.length
  const share = mean(same) / mean(early.filter((row) => row.words === numbers.long))
  assert.ok(share > 0.4 && share < 0.55, share)
  assert.ok(numbers.later / numbers.long > 0.95)
  assert.deepEqual([numbers.least, numbers.lateMost], [Math.min(...late.map((row) => row.failed)), Math.max(...late.map((row) => row.failed))])

  // "In between, we installed LibreOffice, allowed longer answers and had the confidence number deleted."
  assert.match(gitShow('83d206db', 'batch-runner/core/subprocess_runner.py'), /max_completion_tokens=4000/)
  const later = settingsAt(commits.exp017, names.exp017)
  assert.deepEqual([later.execution.install_libreoffice, later.execution.tokens.code_generation], [true, 16384])
  const deletes = (commit) => /re\.sub\(\s*r'\^\\s\*CONFIDENCE/.test(gitShow(commit, 'batch-runner/core/subprocess_runner.py'))
  assert.deepEqual([deletes('8c09a688'), deletes('5c7e9e3a'), deletes(commits.exp017)], [false, true, true])
  // "Since March 3 the guidance has held the 38 words that ask for a confidence number": the change of that day put them there, and until then the instructions had them.
  const { moved } = YAML.parse(await readRepoFile(`data/notes/charts/${SLUG}.yaml`))
  const [guidance, before] = [moved.commit, `${moved.commit}~1`].map((commit) => gitShow(commit, moved.file))
  const added = guidance.split('\n').filter((line) => !before.split('\n').includes(line))
  assert.deepEqual([moved.words, numbers.movedWords, wordsIn(guidance).length - wordsIn(before).length, wordsIn(added.join(' ')).length], [38, 38, 38, 38])
  assert.match(added.join(' '), /CONFIDENCE\[XX\]/)
  assert.deepEqual([numbers.moved, moved.date], ['2026-03-03', '2026-03-03'])
  for (const row of data.rows) {
    const asks = /CONFIDENCE\[/.test(suffixOf(settingsAt(commits[row.id], names[row.id])))
    assert.equal(asks, ['exp004', 'exp005', 'exp006', 'exp007'].includes(row.id), row.id)
    if (row.date > moved.date || row.id === 'exp008') assert.equal(gitShow(commits[row.id], moved.file), guidance, row.id)
  }
  // From exp017 to exp020 nothing in the instructions changed, so they are one dot after another at one length.
  assert.equal(new Set(['exp017', 'exp018', 'exp019', 'exp020'].map((id) => suffixOf(settingsAt(commits[id], names[id])))).size, 1)
})

test('prompt-length: five experiments that the note does not discuss, and the names of the others', async () => {
  const { wholeNote } = await loadNotes()
  const said = JSON.stringify(wholeNote('prompt', 'en'))
  const inChart = [...new Set(built['prompt-length'].data.rows.map((row) => row.id))]
  assert.deepEqual(inChart.filter((id) => !said.includes(id)), ['exp011', 'exp017', 'exp018', 'exp019', 'exp020'])
})
