// The numbers in the charts of the note about sound and video, counted again from another record
// than the one the chart was made from, and every claim of their texts that is
// not a number. What helps with that is in ../note-charts-set.mjs.
//
// The charts take the scores from the report index and what a run had from its
// settings file of today. Here the scores come from the task tables of the
// reports, and the settings from the commit that brought in each report.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { parse } from 'yaml'

import { builtCharts, everyChartIsRecounted, gitShow, reportEntry, reportText, shownCharts } from '../note-charts-set.mjs'
import { importSource, readRepoFile } from '../note-text.mjs'

const SLUG = 'from-audio-to-multimodal-sandbox'
everyChartIsRecounted(SLUG, import.meta.url)

const RUNS = ['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009', 'exp010', 'exp011', 'exp012', 'exp013', 'exp014', 'exp017', 'exp018', 'exp019', 'exp020', 'exp021', 'exp022', 'exp023', 'exp024', 'exp025', 'exp026', 'exp027']
/** The commit that brought in the results of each run up to the first one with the listening model. */
const RESULTS = { exp003: 'fa8e992f', exp004: '8b51e672', exp005: '1b3ca0f8', exp006: '8c09a688', exp007: '28aa7447', exp008: '4fed01b8', exp009: '23efa19a', exp010: 'd8b74ae4', exp011: '57943f3a', exp012: '0eb616c9' }
/** The change that made our program keep every kind of file. */
const FIX = '12811572840fd4ed9428860f621ef2c7fabb46d0'
const [DRUMS, SAX, BASS, FILM] = ['38889c3b', 'ff85ee58', '4b894ae3', '75401f7c']

const tables = new Map()
/** Each task of a report: its score (null for an error), what was recorded, and whether it has the mark of a rerun. */
const tableOf = (id) => {
  if (!tables.has(id)) {
    tables.set(id, reportText(id).then((text) => new Map([...text.matchAll(/^\| \d+ \| `([0-9a-f]{8})…` \| ([^|]*?) \|.*?\| \S+ (success|error|qa_failed) \| (Yes|-) \| \d+ \| (?:(\d+)\/10|-) \|/gm)]
      .map(([, task, sector, status, again, score]) => [task, { sector, status, again: again === 'Yes', score: score ? Number(score) : null }]))))
  }
  return tables.get(id)
}
const dayOf = async (id) => (await reportText(id)).match(/\*\*Date\*\* \| (\d{4}-\d{2}-\d{2})/)[1]
const byDay = async (ids) => (await Promise.all(ids.map(async (id) => [await dayOf(id), id]))).sort().map(([, id]) => id)
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length
const catalog = readRepoFile('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json').then((text) => ({ text, tasks: JSON.parse(text).tasks.map((task) => ({ ...task, id: task.task_id.slice(0, 8) })) }))

/** The lines every task is graded by, from the grade of exp003 by GPT-5.4. */
let rules
const rulesOf = () => (rules ??= readRepoFile('data/grades/exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_4__rubric_v2_tools.json')
  .then((text) => new Map(JSON.parse(text).tasks.map((task) => [task.task_id.slice(0, 8), task.items.map((item) => item.criterion)]))))
const facts = readRepoFile(`data/notes/charts/${SLUG}.yaml`).then(parse)
const chartOf = async (id) => (await shownCharts(SLUG)).find((chart) => chart.id === id)

test('perception-input-files: which kind of file comes with each task, and what our program made of it in March', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['perception-input-files']
  const { text, tasks } = await catalog
  assert.equal(createHash('sha256').update(text).digest('hex'), '5f1eca853979b2b4efe6c6ba656545c3a416da920e3faf067d52f5d8ac4ae0eb', 'the list of tasks has changed')
  // The branches of the program as it was: what it returned the contents of, and what it only measured.
  const code = gitShow(FIX, 'batch-runner/core/file_preview.py')
  const branches = [...code.matchAll(/^ {8}(?:el)?if ext (?:in|==) \(?([^)\n]*?)\)?:\n\s+return (_preview_\w+)/gm)].map(([, kinds, does]) => [does, kinds.match(/\.\w+/g)])
  const shown = new Set(branches.filter(([does]) => does !== '_preview_image').flatMap(([, kinds]) => kinds))
  assert.deepEqual([...shown].sort(), ['.csv', '.docx', '.html', '.json', '.md', '.pdf', '.txt', '.xls', '.xlsx', '.xml', '.yaml', '.yml'])
  // The catalog names the kinds twice; the chart reads the paths.
  const kinds = tasks.map(({ reference_file_extensions: given }) => (!given.length ? 'none' : given.some((kind) => ['.wav', '.mp3'].includes(kind)) ? 'sound' : given.includes('.mp4') ? 'video' : given.every((kind) => shown.has(kind)) ? 'documents' : 'other'))
  assert.deepEqual(data.kinds, kinds.map((kind) => ['sound', 'video', 'other', 'documents', 'none'].indexOf(kind)))
  const count = (kind) => kinds.filter((one) => one === kind).length
  assert.deepEqual([numbers.sound, numbers.video, numbers.other, numbers.documents, numbers.none], [4, 1, 13, 107, 95])
  assert.deepEqual([numbers.sound, numbers.video, numbers.other, numbers.documents, numbers.none], ['sound', 'video', 'other', 'documents', 'none'].map(count))
  assert.equal(numbers.both, count('sound') + count('video'))
  // "At least one file of a kind that could not be turned into text."
  assert.equal(numbers.unread, tasks.filter((task) => task.reference_file_extensions.some((kind) => !shown.has(kind))).length)
  // "Only the name and size of audio and video", "only the width and height of pictures".
  assert.match(code, /preview not supported/)
  assert.match(code, /dimensions and file size only/)
  // "Long documents only in part, and the last of many files could be left out."
  assert.match(code, /MAX_PREVIEW_CHARS_PER_FILE = 3000\nMAX_TOTAL_PREVIEW_CHARS = 10000/)
  assert.match(code, /more files, truncated/)
  // "All in the Information industry", which is the first row.
  assert.ok(tasks.every((task, index) => !['sound', 'video'].includes(kinds[index]) || task.sector === 'Information'))
  // "The promotional video also comes with video clips, packed in an archive": the rubric calls the clips by name, and the list has the archive.
  const promotion = tasks.find((task) => task.id === FILM)
  assert.deepEqual([...promotion.reference_file_extensions].sort(), ['.mp3', '.zip'])
  assert.ok((await rulesOf()).get(FILM).some((rule) => /\.mp4\b/.test(rule)))
  const chart = await chartOf('perception-input-files')
  assert.deepEqual(chart.view('ko').table.rows.map((row) => row.slice(1)), [[4, 1, 2, 9, 9], [0, 0, 0, 12, 13], [0, 0, 0, 13, 12], [0, 0, 2, 13, 10], [0, 0, 1, 19, 5], [0, 0, 3, 7, 10], [0, 0, 3, 14, 8], [0, 0, 2, 12, 11], [0, 0, 0, 8, 17]])
})

test('perception-sound-scores: every score of the four tasks by date, and what each run had been given', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['perception-sound-scores']
  assert.ok(data.tasks.slice(0, 3).every((task) => task.values[data.at] === numbers.six && task.values[data.at + 1] === numbers.six))
  assert.deepEqual([...new Set(data.tasks[0].values.slice(0, data.at).filter((value) => value >= numbers.pass))].sort(), [numbers.lower, numbers.higher])
  const order = await byDay(RUNS)
  assert.deepEqual(data.runs.map((run) => run.id), order)
  assert.deepEqual(order.slice(8), ['exp011', 'exp012', 'exp017', 'exp021', 'exp018', 'exp022', 'exp019', 'exp023', 'exp013', 'exp024', 'exp014', 'exp020', 'exp025', 'exp026', 'exp027'])
  const scores = await Promise.all([DRUMS, SAX, BASS, FILM].map(async (task) => Promise.all(order.map(async (id) => {
    const row = (await tableOf(id)).get(task)
    assert.equal(row.score === null, row.status === 'error', `${id} ${task}`)
    return row.score
  }))))
  assert.deepEqual(data.tasks.map((task) => task.values), scores)
  assert.deepEqual([numbers.runs, numbers.tasks, numbers.first, numbers.last], [23, 4, '--02', '--07'])

  // What each run had, from its settings file as it was when its results came in. From March 9 on every settings file has the listening model.
  const at = order.indexOf('exp011')
  const nameOf = async (id) => (await reportEntry(id)).meta.experiment_id
  for (const [index, id] of order.entries()) {
    const path = `batch-runner/experiments/${await nameOf(id)}.yaml`
    const settings = RESULTS[id] ? gitShow(RESULTS[id], path) : await readRepoFile(path)
    assert.equal(/soundfile/.test(settings), index >= at, `${id}: tools`)
    assert.equal((parse(settings).condition_a.preprocessors ?? []).some((step) => step.type === 'audio_analyzer'), index > at, `${id}: listening model`)
    assert.equal(data.runs[index].kind, index > at ? 'after' : index === at ? 'tools' : /\*\*Execution Mode\*\* \| code_interpreter/.test(await reportText(id)) ? 'azure' : 'before')
  }

  const known = (values) => values.filter((value) => value !== null)
  const [before, after] = [scores.map((values) => known(values.slice(0, at))), scores.map((values) => known(values.slice(at + 1)))]
  assert.deepEqual([numbers.drumsBefore, numbers.saxBefore, numbers.bassBefore, numbers.filmBefore], before.map((values) => mean(values).toFixed(1)))
  assert.deepEqual([numbers.drumsAfter, numbers.saxAfter, numbers.bassAfter, numbers.filmAfter], after.map((values) => mean(values).toFixed(1)))
  // "All three scored 6 in exp011, and 6 again in exp012."
  assert.deepEqual(scores.slice(0, 3).map((values) => values.slice(at, at + 2)), [[6, 6], [6, 6], [6, 6]])
  // "Before that, the drum task had scored 6 or 7 three times, but the saxophone and bass tasks had never scored above 4."
  assert.deepEqual(before[0].filter((value) => value >= 5).sort(), [6, 6, 7])
  assert.equal(Math.max(...before[1], ...before[2]), numbers.most)
  // "Scored higher even before the listening model": above the average before in each of the three. "The promotional video did not go up in these two": 3 in both runs, as most times before.
  for (const task of [0, 1, 2]) assert.ok(scores[task][at] > mean(before[task]) + 1.5)
  assert.deepEqual(scores[3].slice(at, at + 2), [3, 3])
  assert.ok(before[3].filter((value) => value === 3).length > before[3].length / 2)
  // "Its average rose only a little": by half a point, where the others rose by more than two.
  assert.ok(mean(after[3]) - mean(before[3]) < 0.6 && [0, 1, 2].every((task) => mean(after[task]) - mean(before[task]) > 2))
  // "Other things besides the tools changed in exp011 as well": what the program kept (see the next test), and the memory the model's code could use.
  const memory = (commit) => (/RLIMIT_AS, \((\d) \* 1024\*\*3/.exec(gitShow(commit, 'batch-runner/core/subprocess_runner.py')) ?? /getenv\("SUBPROCESS_MEMORY_GB", "(\d)"\)/.exec(gitShow(commit, 'batch-runner/core/config.py')))[1]
  assert.deepEqual(['exp003', 'exp008', 'exp009', 'exp011'].map((id) => memory(RESULTS[id])), ['2', '2', '2', '5'])
  // "After exp012 some of the experiments used other models", and up to it none did.
  assert.equal(new Set(data.runs.slice(0, at + 2).map((run) => run.model)).size, 1)
  assert.ok(new Set(data.runs.slice(at + 2).map((run) => run.model)).size > 1)
})

test('perception-dropped-files: how far the average of 218 tasks moved, and which nine ask for a file that was thrown away', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['perception-dropped-files']
  assert.equal(numbers.others, numbers.tasks - numbers.nine)
  const { tasks } = await catalog
  const [early, late] = [['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009'], ['exp011', 'exp017', 'exp018', 'exp019', 'exp020']]
  const scoresOf = async (ids, task) => (await Promise.all(ids.map(async (id) => (await tableOf(id)).get(task).score))).filter((score) => score !== null)
  const changes = new Map()
  const alone = new Map()
  /** The checksum of the design was made in Python, which writes a whole change as 1 if both averages are whole and else as 1.0. */
  const inPython = new Map()
  for (const { id } of tasks) {
    const [before, after] = [await scoresOf(early, id), await scoresOf(late, id)]
    if (before.length && after.length) {
      changes.set(id, mean(after) - mean(before))
      const change = Number(changes.get(id).toFixed(3))
      inPython.set(id, Number.isInteger(change) && ![before, after].every((values) => Number.isInteger(mean(values))) ? change.toFixed(1) : String(change))
    }
    const [only] = await scoresOf(['exp011'], id)
    if (before.length && only !== undefined) alone.set(id, only - mean(before))
  }
  const sorted = [...changes].map(([id, change]) => [id, Number(change.toFixed(3))]).sort(([one], [other]) => (one < other ? -1 : 1))
  assert.equal(createHash('sha256').update(`{${sorted.map(([id]) => `"${id}":${inPython.get(id)}`).join()}}`).digest('hex'), '3b6d5f32fa0fa3cdd7e5db1721c5a88b2399230a2d4070fa15be040e14ddc4bd')
  assert.deepEqual(data.changes.map(([task, , , change]) => [tasks[task].id, change]).sort(([one], [other]) => (one < other ? -1 : 1)), sorted)
  assert.deepEqual([numbers.tasks, numbers.before, numbers.after, numbers.within], [218, 7, 5, [...changes.values()].filter((change) => Math.abs(change) <= 1).length])
  for (const id of [...early, ...late]) assert.match(await reportText(id), /\*\*Model\*\* \| gpt-5\.2-chat \|\n\| \*\*Execution Mode\*\* \| subprocess/, id)

  // What our program kept: the same twelve kinds in the code each of the seven runs was made with, and no list any more from the change on.
  const { kept, asks, sound, lost } = await facts
  const keptBy = (commit) => gitShow(commit, 'batch-runner/core/subprocess_runner.py').match(/file_extensions = \[([^\]]*)\]/)?.[1].match(/\w+/g)
  for (const commit of [...early.map((id) => RESULTS[id]), `${FIX}~1`]) assert.deepEqual(keptBy(commit), kept.value, commit)
  assert.equal(numbers.kinds, 12)
  assert.equal(keptBy(FIX), undefined)
  // "Until just before we ran exp011": its results stand directly on the change.
  assert.match(gitShow(RESULTS.exp011, 'batch-runner/core/subprocess_runner.py'), /denylist/)
  // "What the model's code printed is on record for 5 of the 7 runs before the fix, and there it said 5, 3 and 1 times that it had made such a file, but none was kept."
  assert.deepEqual([lost.runs, lost.commits.map((commit) => commit.slice(0, 8))], [early.slice(0, 5), early.slice(0, 5).map((id) => RESULTS[id])])
  const seen = Object.fromEntries(Object.keys(lost.value).map((id) => [id, 0]))
  for (const [index, id] of lost.runs.entries()) {
    const name = (await reportEntry(id)).meta.experiment_id
    const { results } = JSON.parse(gitShow(lost.commits[index], `batch-runner/results/${name}/${name}.json`))
    assert.ok(results.flatMap((result) => result.deliverable_files).every((file) => kept.value.includes(String(file.filename ?? file).split('.').at(-1).toLowerCase())), id)
    for (const task of Object.keys(seen)) seen[task] += Number(new RegExp(`\\.${asks.value[task]}\\b`).test(results.find((result) => result.task_id.startsWith(task)).content ?? ''))
  }
  assert.deepEqual(seen, lost.value)
  assert.deepEqual([numbers.recorded, numbers.yamlLost, numbers.bassLost, numbers.saxLost], [lost.runs.length, seen['2c249e0f'], seen[BASS], seen[SAX]])
  // The other two runs before the fix have a report and nothing else in the history.
  for (const id of early.slice(5)) { const name = (await reportEntry(id)).meta.experiment_id; assert.throws(() => gitShow(RESULTS[id], `batch-runner/results/${name}/${name}.json`), id) }
  // "2 with no score on one side are left out."
  assert.deepEqual([numbers.left, tasks.length - changes.size], [2, 2])

  // The nine: a scoring rule names a file of a kind that was not kept, and nothing says that it comes inside a .zip.
  const lines = await rulesOf()
  const named = (rule) => [...rule.matchAll(/\.(wav|mp4|ya?ml|ipynb|step|stp)\b/g)].map(([, kind]) => kind)
  const wanted = [...lines].filter(([, own]) => own.some((rule) => named(rule).length) && !own.some((rule) => rule.startsWith('Exactly one top-level ZIP archive'))).map(([id]) => id).sort()
  assert.deepEqual(Object.keys(asks.value).sort(), wanted)
  assert.deepEqual(data.asks.map((task) => task.id).sort(), wanted)
  for (const [id, kind] of Object.entries(asks.value)) assert.ok(lines.get(id).flatMap(named).includes(kind) && !kept.value.includes(kind), `${id}: .${kind}`)
  assert.ok(lines.get(DRUMS)[0].startsWith('Exactly one top-level ZIP archive') && kept.value.includes('zip'), 'the drum task hands in a .zip, and those were kept')
  for (const id of sound.value) assert.ok(lines.get(id).some((rule) => /\bWAV\b/.test(rule)), id)

  // "The three that rose most", with all five runs and with exp011 alone.
  const top = (all) => [...all].sort(([, one], [, other]) => other - one).slice(0, 3).map(([id]) => id)
  assert.deepEqual(top(changes), ['2c249e0f', BASS, SAX])
  assert.deepEqual(top(alone).sort(), top(changes).sort())
  const ranked = [...changes.values()].sort((one, other) => other - one).map((change) => Number(change.toFixed(1)))
  assert.deepEqual([numbers.highest, numbers.least, numbers.fourth], [ranked[0], ranked[2], ranked[3]])
  // "None of the 4 video tasks went up by more than 1.2."
  const film = Object.keys(asks.value).filter((id) => asks.value[id] === 'mp4')
  assert.equal(film.length, numbers.film)
  assert.ok(film.every((id) => changes.get(id) <= numbers.filmMost))
  // "The listening model was on in 4 of the 5 runs after the fix", and exp011 was made before there was one.
  assert.equal(numbers.listened, late.length - 1)

  // The table starts with the three of the title.
  const { rows } = (await chartOf('perception-dropped-files')).view('en').table
  assert.equal(rows.length, changes.size)
  assert.deepEqual(rows.slice(0, 3).map((row) => row[1]), ['.yaml', '.wav', '.wav'])
  assert.equal(rows.filter((row) => row[1]).length, numbers.nine)
})

test('perception-video-stuck: 25 tasks in 15 runs, by what they have to hand in', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['perception-video-stuck']
  const order = await byDay(RUNS.slice(RUNS.indexOf('exp011')))
  assert.deepEqual(data.runs.map((run) => run.id), order)
  const all = await Promise.all(order.map(tableOf))
  const { tasks } = await catalog
  const own = tasks.filter((task) => task.sector === 'Information').map((task) => task.id)
  // What a task hands in, by its scoring rules.
  const lines = await rulesOf()
  const kindOf = (id) => (lines.get(id).some((rule) => /Final deliverable is an MP4|extension is \.mp4|final composited video file/.test(rule)) ? 0 : lines.get(id).some((rule) => /file is a WAV file|Master track file in WAV format/.test(rule)) ? 1 : 2)
  assert.deepEqual(data.groups.map((group) => group.map((task) => task.id).sort()), [0, 1, 2].map((kind) => own.filter((id) => kindOf(id) === kind).sort()))
  assert.deepEqual(data.groups.map((group) => group.length), [4, 3, 18])

  const tally = data.groups.map((group) => {
    const tries = group.flatMap((task) => all.flatMap((table) => (table.has(task.id) ? [table.get(task.id)] : [])))
    return { tries: tries.length, high: tries.filter((row) => row.score !== null && row.score >= 5).length, errors: tries.filter((row) => row.status === 'error').length }
  })
  assert.deepEqual(tally, [{ tries: 60, high: 11, errors: 15 }, { tries: 45, high: 42, errors: 0 }, { tries: 255, high: 221, errors: 3 }])
  assert.deepEqual([numbers.filmPassed, numbers.filmTries, numbers.audioPassed, numbers.audioTries, numbers.documentsPassed, numbers.documentsTries, numbers.stopped], [11, 60, 42, 45, 221, 255, 15])
  for (const task of data.groups.flat()) assert.deepEqual(task.cells, all.map((table) => (table.has(task.id) ? table.get(task.id).score : -1)), task.id)

  // "In all 15 runs, 2 or more of the 4 video tasks stopped or scored below 5", whatever the model, and in one of them no more than 2.
  const short = all.map((table) => data.groups[0].filter((task) => { const { score } = table.get(task.id); return score === null || score < 5 }).length)
  assert.deepEqual([numbers.fewest, Math.min(...short)], [2, 2])
  // "In the 14 experiments on our server the standard guidance said not to make any video; only exp026, in the sandbox, did not say so."
  const places = await Promise.all(order.map(async (id) => (await reportEntry(id)).meta.execution_mode))
  assert.deepEqual([numbers.server, numbers.sandboxRun], [places.filter((place) => place === 'subprocess').length, order[places.indexOf('sandbox')]])
  assert.deepEqual([...new Set(places)].sort(), ['sandbox', 'subprocess'])
  const guidance = 'batch-runner/prompts/subprocess_occupation_codegen.yaml'
  assert.match(await readRepoFile(guidance), /Do NOT use matplotlib\.animation, ffmpeg, or any video\/GIF encoding/)
  // The same file from exp011 to exp027, and the runner on the server reads it.
  for (const commit of [RESULTS.exp011, '6e0001503ad4f3760c007dc1981d3bdc53dd785d', '2a33c998']) assert.equal(gitShow(commit, guidance), await readRepoFile(guidance), commit)
  assert.match(gitShow('6e0001503ad4f3760c007dc1981d3bdc53dd785d', 'batch-runner/core/subprocess_runner.py'), /subprocess_occupation_codegen/)
  assert.doesNotMatch(gitShow('8d5631bd4a0497ecf15c4d7cf2aabad69206fb86', 'batch-runner/prompts/sandbox_occupation_codegen.yaml'), /Do NOT use[^\n]*(?:ffmpeg|video)/i)
  // The two commercials are called by their length.
  assert.ok(lines.get('c94452e4').some((rule) => /15\.1s/.test(rule)) && lines.get('e222075d').some((rule) => /30\.1 s/.test(rule)))
  // Why the video tasks stopped, by the words of the errors themselves.
  const errors = (await Promise.all(order.map(reportEntry))).flatMap((entry) => entry.error_tasks).filter((task) => kindOf(task.task_id.slice(0, 8)) === 0).map((task) => task.error)
  assert.equal(errors.length, 15)
  assert.equal(numbers.moviepy, errors.filter((error) => error.includes("No module named 'moviepy.editor'")).length)
  assert.equal(numbers.memory, errors.filter((error) => error.includes('Insufficient memory')).length)
  // "A blank means that the task was not part of that experiment": only in the one of 50 tasks.
  assert.deepEqual(order.filter((_, run) => data.groups.flat().some((task) => task.cells[run] === -1)), ['exp027'])

  // The drawing has a cell for each try, and the table a score.
  const view = (await chartOf('perception-video-stuck')).view('ko')
  assert.equal(view.layout(712).marks.length, 360)
  assert.equal(view.table.rows.flatMap((row) => row.slice(2)).filter((cell) => cell !== null).length, 360)
})

test('perception-same-rule: three experiments held to a score of 5', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['perception-same-rule']
  const counted = await Promise.all(['exp011', 'exp012', 'exp026'].map(async (id) => {
    const rows = [...(await tableOf(id)).values()].filter((row) => row.sector === 'Information')
    assert.equal(rows.length, 25, id)
    const recorded = rows.filter((row) => row.status === 'success')
    // The table by industry says the same.
    assert.equal(recorded.length, (await reportEntry(id)).sector_breakdown.find((row) => row.sector === 'Information').success, id)
    return { recorded: recorded.length, high: rows.filter((row) => row.score >= 5).length, low: recorded.filter((row) => row.score < 5).length, failed: rows.filter((row) => row.status === 'qa_failed').length, error: rows.filter((row) => row.status === 'error').length, again: rows.filter((row) => row.again).length }
  }))
  assert.deepEqual(counted, [
    { recorded: 25, high: 20, low: 5, failed: 0, error: 0, again: 6 },
    { recorded: 24, high: 19, low: 5, failed: 0, error: 1, again: 5 },
    { recorded: 23, high: 23, low: 0, failed: 1, error: 1, again: 12 },
  ])
  assert.deepEqual([numbers.recordedA, numbers.recordedB, numbers.recordedC, numbers.highA, numbers.highB, numbers.highC, numbers.low], [25, 24, 23, 20, 19, 23, 5])
  assert.deepEqual([numbers.againA, numbers.againB, numbers.againC], counted.map((run) => run.again))
  assert.deepEqual(data.runs.map((run) => [0, 1, 2, 3].map((state) => run.cells.filter((cell) => cell === state).length)), counted.map((run) => [run.high, run.low, run.failed, run.error]))
  // "It used a different model."
  const models = await Promise.all(['exp011', 'exp012', 'exp026'].map(async (id) => (await reportText(id)).match(/\*\*Model\*\* \| (\S+)/)[1]))
  assert.ok(models[0] === models[1] && models[2] !== models[0])
  const { table } = (await chartOf('perception-same-rule')).view('en')
  assert.deepEqual(table.rows.slice(0, 2).map((row) => row.slice(1)), [['25', '24', '23'], ['20', '19', '23']])
  assert.equal(table.rows.length, 27)
})

test('perception-what-it-heard: ten files, 25 answers about a sound, five about a silence', async () => {
  const { numbers, data } = (await builtCharts(SLUG))['perception-what-it-heard']
  const folder = 'batch-runner/docs/run_records/audio_listening_test_20261222'
  const [record, account] = await Promise.all([readRepoFile(`${folder}/report.json`), readRepoFile(`${folder}/README.md`)])
  assert.equal(createHash('sha256').update(record).digest('hex'), 'd2189ef3a827e1d5dd11c60474049d93017088b0dcb015900999fd80b7743786')
  // The account of the test, written by hand when it was made: | request | task | what was sent | own clips right | labels right | outcome |
  const requests = [...account.matchAll(/^\| (\d) \| ([0-9a-f]{8}) \| [^|]+ \| (?:(\d) of (\d)|-) \| (?:(\d) of (\d)|-) \|/gm)].map(([, request, task, right, own, names, clips]) => ({ request, task, right: Number(right), own: Number(own), names: Number(names), clips: Number(clips) }))
  assert.equal(requests.length, 8)
  const asked = requests.filter((one) => one.own)
  const first = asked.filter((one) => one.request !== '8')
  const sum = (list, key) => list.reduce((all, one) => all + one[key], 0)
  assert.deepEqual([numbers.files, numbers.filesRight], [sum(first, 'own'), sum(first, 'right')])
  assert.deepEqual([numbers.answers, numbers.right], [sum(asked, 'clips'), sum(asked, 'names')])
  assert.match(account, /21 of 25 labels on clips with sound are right/)
  assert.match(account, /five silent clips of 10 seconds/)

  // Every answer from the record itself: too early about a sound, too late about a silence.
  const answers = JSON.parse(record).results.filter((one) => ['clips', 'clips_repeat', 'control'].includes(one.arm)).flatMap((one) => one.clips.map((clip) => ({ ...clip, silent: one.arm === 'control' })))
  const [heard, silent] = [answers.filter((one) => !one.silent), answers.filter((one) => one.silent)]
  assert.deepEqual([heard.length, silent.length], [25, 5])
  assert.ok(heard.every((one) => one.says_it_ends_at < one.seconds) && silent.every((one) => one.says_it_ends_at > one.seconds && one.can_hear === true))
  assert.equal(heard.filter((one) => one.right).length, numbers.right)
  // The files the chart draws, one by one: real length and the ends the model gave.
  assert.deepEqual(data.tasks.flatMap((task) => task.files.map((file) => [file.seconds, file.ends, file.right])), [
    [116.5, [44.3], true], [78.1, [29.5, 22.9], false], [76.1, [29.5, 28.8], true], [111.6, [29.5, 29.3], false],
    [204, [115.2], true], [116.5, [111.3], true], [204, [120.5], true], [116.5, [73.5], true], [204, [95.8], true], [165.7, [94], true],
  ])
  // A bar for every ten seconds of a file, the rest of it included.
  for (const file of data.tasks.flatMap((task) => task.files)) assert.equal(file.loudness.length, Math.ceil(file.seconds / numbers.block))

  // In the drawing every line stands inside its file, and behind the end of a silence.
  const { clock } = await importSource('src/components/notes/charts/forms/soundLanes.tsx')
  assert.deepEqual([116.5, 44.3, 9.6, 60].map(clock), ['1:57', '0:44', '0:10', '1:00'])
  const chart = await chartOf('perception-what-it-heard')
  for (const width of [288, 343, 712]) {
    const { marks } = chart.view('en').layout(width)
    assert.equal(marks.length, numbers.files + numbers.silent)
    const lengths = data.tasks.flatMap((task) => task.files.map((file) => file.seconds))
    const perSecond = (marks[0].w - 1) / lengths[0]
    lengths.forEach((seconds, index) => assert.ok(Math.abs(marks[index].w - 1 - seconds * perSecond) < 0.01, `${width}: file ${index} has another scale`))
  }
  // No name of a file reaches the page.
  const names = Object.values(JSON.parse(record).clips).flat().map((clip) => clip.file.replace(/\.\w+$/, '')).filter((name) => name !== 'silence')
  assert.ok(new Set(names).size === 10)
  const page = JSON.stringify([await readRepoFile(`src/generated/note-charts/${SLUG}.json`), chart.words, chart.view('en').table])
  for (const name of names) assert.ok(!page.includes(name), 'the page has the name of a file')
})
