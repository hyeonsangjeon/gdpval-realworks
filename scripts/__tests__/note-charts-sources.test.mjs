// The readers behind the charts of the Field Notes, held against totals that
// were counted by hand or by another program when the charts were designed. If
// one of these numbers moves, a published record has changed, and the words of
// every chart that rests on it have to be read again.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

import { ROOT, inOrder } from '../aggregate-note-charts.mjs'
import { CAUSES, OUR_SIDE, UNSORTED, causeOf, serviceCauseOf } from '../note-charts/causes.mjs'
import { FIRST_RUN_FILE, extractFirstRun } from '../note-charts/exp004-first-run.mjs'
import { CHECKED_RUNS, HEADLINE_GRADES, byDate, loadSources } from '../note-charts/sources.mjs'
import { OFFICIAL_GRADE_IDS } from '../../src/lib/officialExperimentScope.js'
import { readRepoFile } from './note-text.mjs'

const sources = await loadSources(ROOT)
const ask = () => sources.forChart()
const tally = (values) => values.reduce((sum, value) => ({ ...sum, [value]: (sum[value] ?? 0) + 1 }), {})
const { tasks, run, table, causes, order } = ask()
const ids = tasks().map((task) => task.id)

test('the 220 tasks: what comes with each, and what kind of file the expert made of it', () => {
  assert.deepEqual(tally(tasks().map((task) => task.kind)), { none: 95, documents: 107, other: 13, sound: 4, video: 1 })
  assert.equal(tasks().flatMap((task) => task.given).length, 261)
  assert.deepEqual(tasks().filter((task) => task.kind === 'sound').map((task) => task.id).sort(), ['38889c3b', '4b894ae3', '75401f7c', 'ff85ee58'])
  assert.deepEqual(tasks().filter((task) => ['sound', 'video'].includes(task.kind)).map((task) => task.sector), Array(5).fill('information'))
  assert.equal(tasks().filter((task) => task.asks.includes('pdf')).length, 68)
  assert.equal(tasks().filter((task) => task.asks.length === 0).length, 35)
  assert.equal(tasks().filter((task) => task.given.includes('xlsx')).length, 57)
})

test('every run a note speaks of can be asked for whole: its table, its notes, its reasons and its settings', async () => {
  for (const id of [...CHECKED_RUNS, 'exp012', 'exp027']) {
    const chart = ask()
    const one = chart.run(id)
    const { rows, row } = await chart.table(id)
    const [cause, notes, settings] = await Promise.all([chart.causes(id), chart.selfCheck(id), chart.settings(id)])
    assert.equal(rows.length, one.total, id)
    for (const task of one.covered) {
      assert.equal(row(task).status, one.recorded(task), `${id} ${task}`)
      assert.equal(cause(task) !== null, one.recorded(task) === 'error', `${id} ${task}`)
      assert.equal(notes.count(task) !== null, one.score(task) !== null, `${id} ${task}`)
    }
    assert.ok(settings.condition_a.prompt.suffix.length > 100, id)
    assert.ok(one.minutes > 1 && one.seconds > 1, id)
    assert.deepEqual([...chart.used].sort(), [`report:${id}`, `settings:${id}`])
  }
})

test('a run knows its early days, its parts and how many reruns the report admits', () => {
  assert.equal(CHECKED_RUNS.length, 21)
  assert.ok(CHECKED_RUNS.map(run).every((one) => one.checked && one.total === 220))
  assert.deepEqual(CHECKED_RUNS.filter((id) => !run(id).early), ['exp025', 'exp026'])
  assert.deepEqual(byDate(['exp014', 'exp021', 'exp017', 'exp013'].map(run)).map((one) => one.id), ['exp017', 'exp021', 'exp013', 'exp014'])
  assert.deepEqual(['exp003', 'exp004', 'exp005', 'exp026'].map((id) => run(id).again), [37, 72, 59, 105])
  assert.deepEqual([run('exp026').date, run('exp026').written], ['2026-07-10', '2026-07-13'])
  assert.deepEqual(run('exp042').parts.map((part) => [part.id, part.date, part.total, part.success, part.error, part.retry]), [
    ['exp037', '2026-11-10', 25, 24, 1, false], ['exp039', '2026-11-20', 98, 92, 6, false], ['exp040', '2026-11-24', 97, 89, 8, false], ['exp041', '2026-11-27', 10, 10, 0, true],
  ])
  assert.equal(run('exp013').parts, null)
})

test('the same error has the same cause in every chart', async () => {
  const errors = (await Promise.all(CHECKED_RUNS.map(async (id) => { const cause = await causes(id); return ids.map((task) => ({ id, task, model: run(id).model, cause: cause(task) })) }))).flat().filter((one) => one.cause)
  assert.equal(errors.length, 242)
  assert.deepEqual(tally(errors.map((error) => error.model)), { 'gpt-5.2-chat': 144, 'gpt-5.4-mini': 57, 'gpt-5.4': 41 })
  const counted = tally(errors.map((error) => error.cause))
  assert.deepEqual(counted, { 'wrong-guess': 120, 'code-cut': 33, confidence: 12, libreoffice: 7, moviepy: 5, output: 1, memory: 4, 'no-file': 2, pages: 1, decoding: 1, other: 56 })
  const sum = (kinds) => kinds.reduce((total, kind) => total + (counted[kind] ?? 0), 0)
  assert.deepEqual([sum(OUR_SIDE), sum(UNSORTED)], [58, 58])
  // Nobody can guess wrong about a file where the task came without one.
  assert.ok(errors.filter((error) => error.cause === 'wrong-guess').every((error) => tasks().find((task) => task.id === error.task).given.length > 0))
  assert.deepEqual(new Set(errors.filter((error) => error.cause === 'code-cut').map((error) => error.task)), new Set(['854f3814', '7de33b48', '4122f866']))

  // The nine runs up to March 5, as the sandbox note counts them.
  const spring = errors.filter((error) => error.id < 'exp012')
  assert.deepEqual([spring.length, new Set(spring.map((error) => error.task)).size], [107, 43])
  assert.deepEqual(['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009', 'exp011', 'exp010'].map((id) => spring.filter((error) => error.id === id && error.cause === 'wrong-guess').length), [6, 9, 9, 12, 7, 4, 8, 8, 0])
  const guessed = new Set(spring.filter((error) => error.cause === 'wrong-guess').map((error) => error.task))
  assert.equal(guessed.size, 20)
  assert.ok(tasks().filter((task) => guessed.has(task.id)).every((task) => task.given.includes('xlsx')), 'a wrong guess without an Excel file')

  // The four tasks that have to hand in a finished video, from exp011 on.
  const video = ['c94452e4', '75401f7c', 'a941b6d8', 'e222075d']
  const stuck = (await Promise.all(['exp011', 'exp012', ...CHECKED_RUNS.filter((id) => id > 'exp012'), 'exp027'].map(async (id) => { const cause = await causes(id); return video.map(cause) }))).flat().filter(Boolean)
  assert.deepEqual(tally(stuck), { moviepy: 6, memory: 4, decoding: 2, output: 1, other: 2 })

  // September: the service, not the code.
  const september = await causes('exp035')
  assert.deepEqual(tally(ids.map(september).filter(Boolean)), { refused: 41, connection: 16, filtered: 9, 'too-long': 3, other: 1 })
  assert.ok([...errors.map((error) => error.cause), ...ids.map(september).filter(Boolean)].every((cause) => CAUSES.includes(cause)))
  await assert.rejects(causes('exp042'), /recorded no reasons/)
})

test('a cause is a code: nothing of the text it was read from is left', () => {
  assert.equal(causeOf('0112fc9b', "Traceback\n  File \"/work/solution.py\"\nKeyError: 'Region'"), 'wrong-guess')
  assert.equal(causeOf('0112fc9b', "Traceback\nAttributeError: 'MergedCell' object attribute 'value' is read-only"), 'other')
  // What the code looked for in a file and did not find, however the error says it; and the same words where there was no file.
  for (const line of ['StopIteration', 'IndexError: index 0 is out of bounds for axis 0 with size 0', 'ValueError: Length mismatch: Expected axis has 6 elements, new values have 5 elements', 'ValueError: No revenue rows found in tour manager sheet.', "ValueError: Missing data for: ['A']", 'ValueError: Cannot parse quantity range from: Quantity Range', "ValueError: Expected quarter sequence ['Q1'], found []"]) assert.deepEqual([causeOf('0112fc9b', line), causeOf('0112fc9b', line, false)], ['wrong-guess', 'other'], line)
  assert.equal(causeOf('0112fc9b', "Execution error: 'utf-8' codec can't decode byte 0xa9 in position 1: invalid start byte"), 'output')
  // Only the line that names the error counts, not the code around it.
  assert.equal(causeOf('0112fc9b', "    raise KeyError(name)\nTypeError: unhashable type: 'StyleProxy'"), 'other')
  assert.equal(causeOf('854f3814', 'SyntaxError: unterminated triple-quoted string literal (detected at line 16)'), 'code-cut')
  assert.equal(causeOf('0112fc9b', 'SyntaxError: unterminated string literal (detected at line 16)'), 'other')
  assert.equal(serviceCauseOf({ reason: 'turn_failed', message: '503 Service Unavailable' }), 'connection')
  assert.equal(serviceCauseOf({ reason: 'turn_failed' }), 'other')
})

test('the task table says who was run again, also where the report set no mark', async () => {
  const rerun = async (id) => { const { rows } = await table(id); return [rows.filter((row) => row.again).length, rows.filter((row) => row.takenOver).length, rows.filter((row) => row.rerun).length, rows.filter((row) => row.score >= 5 && !row.rerun).length] }
  assert.deepEqual(await rerun('exp013'), [54, 0, 54, 130])
  assert.equal((await rerun('exp014'))[3], 136)
  assert.deepEqual(await rerun('exp025'), [66, 70, 86, 134])
  assert.deepEqual((await rerun('exp026')).slice(0, 3), [105, 138, 159])
  // The first session of July got to the 166th task, and 49 of those had succeeded at once.
  const place = new Map((await order()).map((task, index) => [task, index + 1]))
  const july = await table('exp026')
  assert.equal(july.rows.filter((row) => row.status === 'success' && !row.rerun && place.get(row.id) <= 166).length, 49)
  assert.equal(july.rows.filter((row) => !row.again && !row.takenOver && row.status !== 'success').length, 0)
  assert.equal(july.rows.find((row) => row.id === 'a941b6d8').seconds, 854.42)
  assert.equal(july.row('a941b6d8').status, 'success')
  // Five of one occupation in a row, the same row of 220 in every run of March.
  assert.equal(new Set(await order()).size, 220)
  for (const id of ['exp003', 'exp010', 'exp013', 'exp020']) assert.deepEqual((await table(id)).rows.map((row) => row.id), await order(), id)
  // Runs of chosen tasks have an order of their own, so nothing is read from it.
  assert.ok((await table('exp027')).rows.every((row) => !row.takenOver))
})

test('the notes of the self-check leave as codes', async () => {
  const july = run('exp026')
  const notes = await ask().selfCheck('exp026')
  const won = ids.filter((task) => july.recorded(task) === 'success')
  const failed = ids.filter((task) => july.recorded(task) === 'failed')
  assert.deepEqual([won.filter(notes.unconfirmed).length, won.filter((task) => notes.count(task) > 0 && !notes.unconfirmed(task)).length, won.filter((task) => notes.count(task) === 0).length], [128, 66, 6])
  assert.deepEqual(won.filter((task) => notes.count(task) === 0).sort(), ['0fad6023', '403b9234', '41f6ef59', '9a0d8d36', '9e8607e7', 'dfb4e0cd'])
  assert.deepEqual([failed.filter(notes.internet).length, won.filter(notes.internet).length], [10, 27])
  assert.deepEqual([5, 6, 7, 8, 9].map((score) => won.filter((task) => july.score(task) === score && notes.internet(task)).length), [12, 10, 4, 0, 1])
  assert.equal(ids.filter((task) => notes.count(task) === null).length, july.error)
  const may = await ask().selfCheck('exp025')
  assert.throws(() => may.internet('8079e27d'), /only checked against exp026/)
})

test('a grade says whether a judge read the result, and a second judge can be asked', () => {
  const [first, second] = [ask().grade('exp003'), ask().secondGrade('exp003')]
  const own = run('exp003')
  const both = ids.filter((task) => own.score(task) !== null && first.read(task))
  assert.equal(both.length, 197)
  // The zeros nobody read: 9 tasks without a file and 14 whose file the program took for the wrong kind.
  assert.deepEqual([first.unread, ids.filter((task) => own.score(task) !== null && !first.read(task)).length], [23, 14])
  assert.ok(ids.filter((task) => !first.read(task)).every((task) => first.score(task) === 0))
  assert.deepEqual([both.filter((task) => own.score(task) >= 5).length, both.filter((task) => own.score(task) >= 5 && first.score(task) < 50).length], [161, 24])
  assert.deepEqual([both.filter((task) => own.score(task) < 5).length, both.filter((task) => own.score(task) < 5 && first.score(task) >= 50).length], [36, 17])
  const pairs = both.filter(second.read)
  assert.deepEqual([second.judge, pairs.length, pairs.filter((task) => Math.abs(first.score(task) - second.score(task)) <= 10).length], ['gpt-5.4', 192, 167])
  assert.throws(() => ask().secondGrade('exp042'), /no second grade/)
  assert.deepEqual(['exp035', 'exp042'].map((id) => [ask().grade(id).graded, ask().grade(id).unread]), [[142, 0], [213, 1]])
})

test('the first exp004 run is the one in the history, and its confidence number says nothing the second time', async () => {
  const cwd = fileURLToPath(new URL('../..', import.meta.url))
  const show = (commit, path) => execFileSync('git', ['show', `${commit}:${path}`], { cwd, encoding: 'utf8', maxBuffer: 1 << 28 })
  assert.equal(await readRepoFile(FIRST_RUN_FILE), extractFirstRun(show), 'node scripts/note-charts/exp004-first-run.mjs writes it again')

  const [first, second] = [await ask().firstRun(), run('exp004')]
  assert.deepEqual([first.date, first.success, first.error, first.again], ['2026-02-26', 191, 29, 68])
  const stopped = tally(ids.map(first.cause).filter(Boolean))
  assert.deepEqual([stopped.libreoffice, stopped.confidence, 29 - stopped.libreoffice - stopped.confidence], [3, 13, 13])
  const twice = ids.filter((task) => first.recorded(task) === 'success' && second.recorded(task) === 'success')
  const pairs = twice.map((task) => [task, first.confidence(task), first.confidenceInSecond(task)]).filter(([, one, other]) => one !== null && other !== null)
  assert.deepEqual([twice.length, pairs.length], [180, 172])
  const apart = (list) => (list.reduce((sum, [, one, other]) => sum + Math.abs(one - other), 0) / list.length).toFixed(1)
  assert.equal(apart(pairs), '12.4')
  assert.equal(apart(pairs.map(([task]) => [task, first.score(task), second.score(task)])), '1.0')
})

test('the listening model named most sounds and put every end too early', async () => {
  const sounds = await ask().listening()
  const own = sounds.filter((sound) => sound.own)
  assert.deepEqual([own.length, own.filter((sound) => sound.answers.every((answer) => answer.right)).length], [10, 8])
  const heard = sounds.filter((sound) => !sound.silent).flatMap((sound) => sound.answers.map((answer) => ({ ...answer, seconds: sound.seconds })))
  assert.deepEqual([heard.length, heard.filter((answer) => answer.right).length, heard.filter((answer) => answer.ends < answer.seconds).length], [25, 21, 25])
  const silent = sounds.filter((sound) => sound.silent)
  assert.deepEqual(silent.flatMap((sound) => sound.answers.map((answer) => answer.ends)).sort((a, b) => a - b), [12, 14.5, 15.5, 18, 20])
  assert.ok(silent.every((sound) => sound.seconds === 10 && sound.loudness.every((level) => level === null) && sound.answers.every((answer) => answer.hears)))
  assert.deepEqual(own.map((sound) => sound.loudness.length), [12, 21, 12, 21, 12, 21, 17, 8, 8, 12])
  assert.doesNotMatch(JSON.stringify(sounds), /\.(?:wav|mp3)|State of|TAVARUA/i)
})

test('nothing a chart can ask for changes when a new grade is published, and an unfinished one cannot be asked for', async () => {
  // This part of the build also runs at the end of every paid grading job, so a new file there may neither break it nor get into it.
  for (const name of ['runtime', 'integrity', 'perception', 'success']) {
    const note = JSON.stringify(await ask().note(name))
    assert.doesNotMatch(note, /"_generated"|checked_files|exp05\d/, name)
  }
  // Only the three headline grades and the one second grade have a name here. A run of September or later that is still being graded has none.
  for (const id of ['exp036', 'exp052', 'exp053', 'exp054']) {
    assert.throws(() => ask().grade(id), /no headline grade/, id)
    assert.throws(() => ask().secondGrade(id), /no second grade/, id)
  }
  // If one of them is no longer the official grade of its run, the texts that rest on it have to be read again.
  assert.ok(Object.values(HEADLINE_GRADES).every((id) => OFFICIAL_GRADE_IDS.has(id)))
  const reader = await readRepoFile('scripts/note-charts/sources.mjs')
  assert.doesNotMatch(reader, /readdir|glob\(|\.at\(-1\)|latest/, 'a reader walks a folder or takes the newest')
})

test('the sources of a chart stand in one order, whichever file was read first', () => {
  const sorted = ['report:exp013', 'report:exp025', 'grade:exp003', 'record:listening-test', 'settings:exp013', 'note:runtime', 'facts:360-minute-experiment', 'tasks']
  assert.deepEqual(inOrder(new Set([...sorted].reverse())), sorted)
  assert.deepEqual(inOrder(new Set(sorted)), sorted)
})

test('what a chart asked for is its source, and a low score of an early run is noticed', async () => {
  const chart = ask()
  chart.run('exp013').recorded(ids[0])
  await chart.table('exp013')
  await chart.causes('exp035')
  assert.deepEqual([...chart.used], ['report:exp013', 'record:september-errors', 'report:exp035'])
  const early = run('exp013')
  const low = ids.find((task) => early.score(task) < 5)
  assert.equal(chart.run('exp013').recorded(low), 'success')
  assert.equal(chart.told.ownScoreOnly, false)
  assert.equal(chart.run('exp013').byOneRule(low), 'failed')
  assert.equal(chart.told.ownScoreOnly, true)
  // In May the same score was a failed check, and that is what it may be called.
  const may = ask()
  ids.forEach(may.run('exp025').byOneRule)
  assert.equal(may.told.ownScoreOnly, false)
  // Nobody can change a file that the next chart is given too.
  assert.throws(() => { chart.run('exp013').date = '2026-01-01' }, TypeError)
  assert.ok(Object.isFrozen((await chart.settings('exp013')).condition_a))
})
