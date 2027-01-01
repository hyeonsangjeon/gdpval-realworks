/**
 * The page "Errors": how a record is sorted into the reasons, and what the page
 * counts from them. First on small made-up records, then on the published runs,
 * against the reports and against the file of the first page.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildErrors, tasksTriedAgain, triedAgain, triesByTask, triesIn, withoutReport } from '../aggregate-errors.mjs';
import { REASONS, isNewWord, placeOf, wordOf } from '../../src/lib/whyNotFinished.js';
import { withRecordedReasons } from '../aggregate-reports.mjs';
import { REASONS as CAUSES } from '../aggregate-results.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const text = (path) => readFile(join(ROOT, path), 'utf8');
const generated = async (name) => JSON.parse(await text(`public/generated/${name}`));
async function load(path) {
  const { transform } = createRequire(join(ROOT, 'package.json'))('esbuild');
  const { code } = await transform(await text(path), { loader: 'ts', format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}
const { bySector, day, lostInFullRuns, modelsOf, mostFrequent, neverTriedAgain, notHere, outcomeOf, percent, readErrors, reasonsOf, repeated, runsOf, sideBySide, squares, triedElsewhere, usesCommands, wordsOf } = await load('src/components/errors/readErrors.ts');

const idOf = (word) => REASONS[placeOf(word).reason].id;
const plain = (value) => value?.replaceAll('\u00a0', ' ');

// ── Sorting a record ──────────────────────────────────────────────────────

test('the word comes from a name in the text of the error, then from the category, then from the type', () => {
  const last = (line) => `Traceback (most recent call last):\n  File "main.py", line 3, in <module>\n    ValueError: only quoted\n${line}\n`;
  assert.equal(wordOf({ error: last("KeyError: 'Total'") }), 'KeyError');
  assert.equal(wordOf({ error: last("openpyxl.utils.exceptions.InvalidFileException: no") }), 'InvalidFileException');
  assert.equal(wordOf({ error: last('struct.error: unpack requires a buffer') }), 'struct.error');
  assert.equal(wordOf({ error: last('StopIteration') }), 'StopIteration');
  assert.equal(wordOf({ error: 'memory_error: killed' }), 'out_of_memory');
  assert.equal(wordOf({ error: 'needs_files=True but no deliverable files' }), 'no_file');
  assert.equal(wordOf({ error: 'No Python code found in the reply' }), 'no_program');
  // The first is our runner, which could not read what the program had printed. The second is an error of the program.
  assert.equal(wordOf({ error: "Execution error: 'utf-8' codec can't decode byte 0x80" }), 'binary_decode_error');
  assert.equal(wordOf({ error: last("UnicodeDecodeError: 'utf-8' codec can't decode byte 0x80"), error_category: 'binary_decode_error' }), 'UnicodeDecodeError');
  assert.equal(wordOf({ error: last("KeyError: 'Total'"), error_category: 'schema_error' }), 'KeyError');
  assert.equal(wordOf({ error: 'the turn failed: it stopped', error_category: 'turn_failed' }), 'turn_failed');
  assert.equal(wordOf({ error: 'it stopped' }), 'execution_error');
  assert.equal(wordOf({ error_category: 'rate_limit', error_type: 'TaskExecutionError' }), 'rate_limit');
  assert.equal(wordOf({ error_type: 'TimeoutError' }), 'TimeoutError');
  assert.equal(wordOf({ error_type: 'TaskExecutionError' }), 'none');
});

test('every word has one place, and a new word is shown as it is', () => {
  const words = REASONS.flatMap(({ words: own }) => Object.keys(own));
  assert.equal(new Set(words).size, words.length);
  assert.deepEqual(['rate_limit', 'server_503', 'content_filter', 'turn_timeout', 'IndentationError', 'KeyError', 'no_file', 'none'].map(idOf), REASONS.map(({ id }) => id));
  // The name of a Python error does not say what went wrong, so all of them are one reason, with the name beside it.
  for (const name of ['TypeError', 'ValueError', 'IndexError', 'AttributeError', 'FileNotFoundError', 'StopIteration', 'struct.error']) assert.deepEqual([idOf(name), placeOf(name).said], ['program', name]);
  assert.deepEqual([idOf('binary_decode_error'), placeOf('binary_decode_error').said], ['other', "the program's output could not be read"]);
  assert.deepEqual(placeOf('SomethingNewError'), { reason: REASONS.findIndex(({ id }) => id === 'program'), said: 'SomethingNewError' });
  assert.deepEqual(placeOf('a_new_word'), { reason: REASONS.findIndex(({ id }) => id === 'other'), said: 'a new word' });
  assert.deepEqual(['a_new_word', 'SomethingNewError', 'rate_limit', 'none'].map(isNewWord), [true, false, false, false]);
  // Only a name may stand on the page. A whole message could hold words of a task, also one that ends like the name of an error.
  for (const text of ['it stopped: see the log', 'a'.repeat(41), 'The service said: Internal Error', 'row 3 of the list raised an Exception']) assert.deepEqual([placeOf(text).said, idOf(text), isNewWord(text)], ['a reason without a short name', 'other', true]);
  assert.deepEqual(['json.decoder.JSONDecodeError', 'struct.error', 'sqlite3.Error', 'RateLimitError'].map((word) => [placeOf(word).said, isNewWord(word)]), [['json.decoder.JSONDecodeError', false], ['struct.error', false], ['sqlite3.Error', false], ['RateLimitError', false]]);
});

test('the words that our own runners write for a failure have a place, and one without a plain name is reported', async (t) => {
  // The page shows a new word as it is, so none of this stops the publishing. A runner may also change its files and the form of its lines.
  const source = (path) => text(path).catch(() => { t.diagnostic(`${path} is gone, so its words for a failure are not checked here`); return ''; });
  const core = (name) => source(`batch-runner/core/${name}.py`);
  const runners = (await Promise.all(['codex_runner', 'sandbox_runner', 'subprocess_runner', 'hardened_sandbox_runner'].map(core))).join('\n');
  const errorsOfPrograms = await core('execution_errors');
  const stops = (await Promise.all(['codex_task_deadline', 'time_budget_observation_deadline', 'runner_environment'].map(core))).join('\n');
  const all = (source, pattern) => [...source.matchAll(pattern)].map(([, word]) => word);
  // What the program for the paid runs refuses to start, and the causes that a readout may give to a task without a score.
  const paid = await source('batch-runner/sol_batch_controls.py');
  const refused = new Set(all(paid, /^ +(?:refusal = |return )([A-Z_]+)(?:, (?:decision|\{\}))?$/gm));
  const readouts = (await source('batch-runner/scripts/merge_parity_regrade.py')).match(/^ZERO_CAUSES = \(([^)]+)\)/m)?.[1] ?? '';
  const words = new Set([
    ...[...paid.matchAll(/^([A-Z_]+) = "([a-z_]+)"$/gm)].filter(([, name]) => refused.has(name)).map(([, , word]) => word),
    ...all(readouts, /"([a-z_]+)"/g).filter((word) => !word.startsWith('grader_')),
    ...all(runners, /category"?\]?\s*[=:]\s*\(?\s*"([a-z_]+)"/g),
    ...all(runners.match(/def _turn_failure_category\([\s\S]+?\n\n\n/)?.[0] ?? '', /return "([a-z_]+)"/g),
    ...all(errorsOfPrograms, /^ +"[a-z]+": "([a-z_]+)",$/gm),
    ...all(errorsOfPrograms, /return "([a-z_]+)"/g),
    ...all(errorsOfPrograms, /\(\s*"([a-z_]+)",\s*\(/g),
    ...all(stops, /^(?:EXHAUSTED|ATTEMPTS_EXHAUSTED|STATE_REFUSED|TIMEOUT|CLEANUP_UNCONFIRMED|REFUSED|CHANGED) = "([a-z_]+)"$/gm),
  ]);
  for (const word of ['turn_failed', 'turn_start_failed', 'rate_limited', 'content_filtered', 'transport_error', 'no_code', 'schema_error', 'timeout', 'execution_environment_refused', 'task_attempt_budget_exhausted', 'usd_ceiling_reached', 'sol_batch_gate_unverified', 'unclassified_failure']) if (!words.has(word)) t.diagnostic(`"${word}" was not found: does the runner still write its words in this form?`);
  const known = new Map(REASONS.flatMap(({ id, words: own }) => Object.entries(own).map(([word, said]) => [word, { id, said }])));
  for (const word of words) if (!known.has(word)) t.diagnostic(`"${word}" has no plain name in src/lib/whyNotFinished.js, so the page would show it as "${placeOf(word).said}"`);
  for (const word of ['turn_failed', 'unclassified_failure']) assert.deepEqual(known.get(word), { id: 'other', said: 'the Codex tool stopped with an error' });
  for (const [word, id] of Object.entries({ rate_limited: 'requests', transport_error: 'connection', content_filtered: 'filter', timeout: 'limit', out_of_memory: 'limit', syntax_error: 'unreadable', schema_error: 'program', usd_ceiling_reached: 'other' })) assert.equal(known.get(word).id, id, word);
  // The causes that the first page knows for a run. The other three are about our grading, and "the program stopped" is sorted by the name of its error.
  for (const { id, causes } of CAUSES) if (!['type', 'format', 'grader', 'program'].includes(id)) for (const cause of Object.keys(causes)) assert.ok(known.has(cause), `"${cause}" of the first page has no place on this one`);
});

test('the index keeps the word that a run recorded for a failed task', () => {
  const failed = [{ task_id: 'a', error_type: 'TaskExecutionError' }, { task_id: 'b', error: 'KeyError: 1' }, { task_id: 'c' }];
  const kept = withRecordedReasons({ error_tasks: failed, task_results: [
    { task_id: 'a', observability: { error_category: ' rate_limit ' } }, { task_id: 'b', observability: { error_category: null } }, { task_id: 'd', observability: { error_category: 'timeout' } },
  ] });
  assert.deepEqual(kept, [{ ...failed[0], error_category: 'rate_limit' }, failed[1], failed[2]]);
  assert.deepEqual(withRecordedReasons({ error_tasks: failed }), failed, 'a report without rows stays as it is');
  assert.equal(withRecordedReasons({}), undefined);
});

// ── A made-up file ────────────────────────────────────────────────────────

const ID = (letter) => `${letter.repeat(8)}-1111-2222-3333-444444444444`;
const jobs = new Map([['a', 'Retail Trade'], ['b', 'Retail Trade'], ['c', 'Information'], ['d', 'Information']].map(([letter, sector]) => [ID(letter), { sector, job: letter, occupation: `Job ${letter}` }]));
const report = (short_id, date, rounds, failed, more = {}) => ({
  short_id,
  meta: { model: 'gpt-5.4', date, execution_mode: 'subprocess', experiment_name: short_id },
  summary: { total_tasks: 4, success_count: 4 - failed.length, error_count: failed.length, retried_count: Object.values(rounds ?? {}).reduce((sum, { attempted }) => sum + attempted, 0) },
  recovery_stats: rounds ? { resume_rounds: { per_round: rounds } } : undefined,
  error_tasks: failed.map(([letter, error]) => ({ task_id: ID(letter), error })),
  ...more,
});
const built = (reports, more = {}) => buildErrors({ reports, jobs, causes: {}, attempts: {}, list: [], ...more });

test('all rounds are counted, a run that counted none says so, and a sum that does not fit stops the build', () => {
  const twice = report('exp901', '2026-02-01', { 1: { attempted: 1, recovered: 1, still_failed: 0 }, 2: { attempted: 2, recovered: 1, still_failed: 1 } }, [['a', 'KeyError: 1']]);
  assert.deepEqual(triedAgain(twice), { tasks: 3, finished: 2 });
  // A 0 in the summary means none, but not of a Codex run: that repeats inside a task and does not count it.
  const none = report('exp902', '2026-02-01', null, []);
  assert.deepEqual(triedAgain(none), { tasks: 0, finished: 0 });
  assert.equal(triedAgain({ ...none, meta: { ...none.meta, execution_mode: 'codex_foundry' } }), null);
  for (const count of [undefined, null, 3]) assert.equal(triedAgain({ ...none, summary: { ...none.summary, retried_count: count } }), null, `${count} without its rounds`);
  assert.deepEqual(triedAgain(report('exp903', '2026-02-01', null, []), [{ attempts: 1, status: 'success' }, { attempts: 3, status: 'success' }, { attempts: 2, status: 'error' }]), { tasks: 2, finished: 1 });
  assert.deepEqual(triesIn({ task_results: [{ task_id: ID('a'), status: 'error', problem_solving_cost: { model_calls: 4 }, error: 'KeyError: 1' }] }), [{ task_id: ID('a'), status: 'error', attempts: 4 }]);
  assert.throws(() => triedAgain({ ...twice, summary: { ...twice.summary, retried_count: 2 } }), /the rounds count 3 tasks, the summary 2/);
  assert.throws(() => built([{ ...twice, error_tasks: [] }]), /exp901: 0 rows for 1 tasks/);
  assert.throws(() => built([{ ...twice, error_tasks: [{ task_id: ID('z'), error: 'KeyError: 1' }] }]), /no sector for zzzzzzzz/);
  assert.throws(() => built([{ ...twice, error_tasks: [...twice.error_tasks, ...twice.error_tasks], summary: { ...twice.summary, success_count: 2, error_count: 2 } }]), /stands there twice/);
});

test('the counts of the page on a made-up file', () => {
  const file = built([
    report('exp901', '2026-02-01', { 1: { attempted: 2, recovered: 1, still_failed: 1 } }, [['a', 'KeyError: 1']]),
    report('exp902', '2026-03-05', null, [['a', 'SyntaxError: no'], ['c', 'KeyError: 1']]),
    // Two finished, one left an answer that its own check refused, one failed for a cause that the first page also gives.
    report('exp903', '2026-12-24', { 1: { attempted: 2, recovered: 0, still_failed: 2 } }, [['d']], { summary: { total_tasks: 4, success_count: 2, error_count: 1, retried_count: 2 }, narrative: { failure_patterns: 'words' } }),
  ], { causes: { exp903: new Map([[ID('d'), 'turn_timeout']]) } });
  const errors = readErrors({ ...file, full: 4 });
  const { all, tests } = runsOf(errors);
  assert.deepEqual(all.map(({ run }) => run), ['exp903', 'exp902', 'exp901'], 'newest first');
  assert.equal(tests.length, 0);
  assert.deepEqual(all.map(({ analysis }) => analysis), [true, false, false]);
  assert.deepEqual(all.map(outcomeOf), [
    { atOnce: 2, after: 0, own: 1, lost: 1 },
    { atOnce: 2, after: 0, own: 0, lost: 2 },
    { atOnce: 2, after: 1, own: 0, lost: 1 },
  ]);
  assert.deepEqual(all[0].failed, [{ id: 'dddddddd', sector: 'Information', job: 'Job d', reason: 'limit', word: 'more than our 30 minutes' }]);
  assert.deepEqual(reasonsOf(all.flatMap(({ failed }) => failed), errors.reasons).map(({ id, tasks }) => [id, tasks]), [['limit', 1], ['unreadable', 1], ['program', 2]]);
  assert.deepEqual(all.map(({ read }) => read), [true, false, false], 'only the causes that were handed in were read by us');
  assert.equal(plain(mostFrequent(all[0].failed, errors.reasons)), 'Hit a limit of time, length or memory, 1 of 1');
  assert.equal(plain(mostFrequent(all[1].failed, errors.reasons)), 'Python could not read the program and the program stopped with an error, 1 each');
  assert.equal(plain(mostFrequent(all.flatMap(({ failed }) => failed), errors.reasons)), 'The program stopped with an error, 2 of 4');
  assert.equal(mostFrequent([], errors.reasons), null);
  assert.equal(plain(wordsOf(all[1].failed)), 'KeyError (1), SyntaxError (1)');
  assert.deepEqual(repeated([...all].reverse()).map(({ id, times, runs }) => [id, times, runs.map((one) => one?.word ?? null)]), [
    ['aaaaaaaa', 2, ['KeyError', 'SyntaxError', null]],
    ['cccccccc', 1, [null, 'KeyError', null]],
    ['dddddddd', 1, [null, null, 'more than our 30 minutes']],
  ]);
  const sectors = bySector(errors, all).filter(({ base }) => base > 0);
  assert.deepEqual(sectors.map(({ name, base, failed }) => [name, base, failed.length]), [['Information', 6, 2], ['Retail', 6, 2]]);
  assert.deepEqual(modelsOf(all), [{ model: 'gpt-5.4', runs: 3 }]);
  assert.equal(day('2026-03-05'), '5 Mar 2026');
  assert.throws(() => readErrors({ ...file, schema: 'errors-v2' }), /form/);
  assert.throws(() => readErrors({ ...file, tasks: undefined }), /missing/);
});

test('a new word and a failure without a reason are shown and reported, and do not stop the build', (t) => {
  const warned = [];
  t.mock.method(console, 'warn', (said) => warned.push(said));
  const rows = [{ task_id: ID('a'), error: 'it stopped', error_category: 'quota_frozen' }, { task_id: ID('b'), error_type: 'TaskExecutionError' }, { task_id: ID('c'), error: 'KeyError: 1' }];
  const errors = readErrors({ ...built([report('exp901', '2027-02-01', null, [['a'], ['b'], ['c']], { error_tasks: rows })]), full: 4 });
  assert.deepEqual(errors.runs[0].failed.map(({ id, reason, word }) => [id, reason, word]), [['cccccccc', 'program', 'KeyError'], ['aaaaaaaa', 'other', 'quota frozen'], ['bbbbbbbb', 'none', 'no reason recorded']]);
  assert.equal(warned.length, 2);
  assert.match(warned[0], /exp901: "quota_frozen" has no plain name in src\/lib\/whyNotFinished\.js, so the page shows it as "quota frozen"/);
  assert.match(warned[1], /exp901: bbbbbbbb has no recorded reason/);
});

test('the runs that this page cannot have are counted, and the sentence holds for one of them and for none', () => {
  const row = (tasks, finished, more) => ({ page: false, hidden: false, tasks, finished, ...more });
  assert.deepEqual(withoutReport([row(5, 4), row(6, 3), row(3, 3), row(9, 1, { hidden: true }), row(9, 1, { page: true })]), { runs: 3, lost: 2, tasks: 4 });
  assert.equal(notHere({ runs: 3, lost: 2, tasks: 4 }), '3 runs are not on this page, because this site has their scores but no report of them. 2 of them left 4 tasks without an answer.');
  assert.equal(notHere({ runs: 1, lost: 1, tasks: 1 }), '1 run is not on this page, because this site has its scores but no report of it. It left 1 task without an answer.');
  assert.equal(notHere({ runs: 2, lost: 0, tasks: 0 }), '2 runs are not on this page, because this site has their scores but no report of them. None of them left a task without an answer.');
  assert.equal(notHere({ runs: 0, lost: 0, tasks: 0 }), null);
});

test('a small share keeps a decimal, and squares fill the lines from the left', () => {
  assert.deepEqual([[1, 220], [21, 220], [70, 220], [0, 1], [22, 220]].map(([tasks, of]) => percent(tasks, of)), ['0.5%', '9.5%', '32%', '0%', '10%']);
  assert.deepEqual(squares(5, 25, 10), { lines: 3, cells: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 10 }, { x: 0, y: 20 }] });
  assert.equal(squares(0, 25, 10).lines, 1);
});

test('the sentences hold for one full run, for none, and for a task or two', () => {
  assert.equal(lostInFullRuns([]), '', 'without a full run there is nothing to say');
  assert.equal(lostInFullRuns([7]), 'In the one full run, 7 of them ended without an answer. ');
  assert.equal(lostInFullRuns([8, 70, 1]), 'In each of the 3 full runs, 1 to 70 of them ended without an answer. ');
  const of = (tasks, finished, before) => triedElsewhere({ run: 'exp901', again: { tasks, finished, before, where: ['exp902'] }, failed: Array(before - finished) });
  assert.equal(of(12, 12, 20), 'exp901: 20 tasks did not finish at first. 12 of them were tried again in another run, exp902, and all 12 finished. The other 8 were not tried again.');
  assert.equal(of(12, 9, 13), 'exp901: 13 tasks did not finish at first. 12 of them were tried again in another run, exp902, and 9 finished. The other one was not tried again.');
  assert.equal(of(12, 9, 12), 'exp901: 12 tasks did not finish at first. 12 of them were tried again in another run, exp902, and 9 finished.');
  assert.equal(triedElsewhere({ run: 'exp901', again: { tasks: 3, finished: 1 }, failed: [] }), null);
  const left = (tasks, finished, failed, more) => neverTriedAgain({ run: 'exp901', again: { tasks, finished, ...more }, own: 0, failed: Array(failed) });
  assert.equal(left(9, 3, 8), 'exp901: 2 of the 8 tasks that did not finish were not tried again.');
  assert.equal(left(9, 3, 7), 'exp901: 1 of the 7 tasks that did not finish was not tried again.');
  assert.equal(left(9, 3, 6), null);
  assert.equal(left(9, 3, 8, { where: ['exp902'] }), null, 'the other sentence tells it');
  assert.equal(neverTriedAgain({ run: 'exp901', again: null, own: 0, failed: Array(8) }), null);
});

test('one task in a bar can be seen, and the bar still ends where it should', () => {
  const long = (parts) => parts.map(({ from, to }) => Number((to - from).toFixed(2)));
  assert.deepEqual(long(sideBySide([110, 0, 55, 55], 220, 4)), [110, 0, 55, 55]);
  assert.deepEqual(long(sideBySide([199, 20, 0, 1], 220, 4)), [196, 20, 0, 4]);
  for (const counts of [[199, 20, 0, 1], [1, 1, 1, 217], [220, 0, 0, 0]]) {
    const parts = sideBySide(counts, 300, 4);
    assert.equal(parts[0].from, 0);
    assert.ok(Math.abs(parts.at(-1).to - 300) < 1e-9);
    parts.forEach(({ from, to }, index) => { if (index) assert.equal(from, parts[index - 1].to); assert.equal(to > from, counts[index] > 0); });
  }
});

// ── The published runs ────────────────────────────────────────────────────

const [file, { reports }, results, { runs: list }] = [await generated('errors.json'), await generated('reports-index.json'), await generated('results.json'), await generated('runs.json')];
const errors = readErrors(file);
const { seen: shown, all, tests } = runsOf(errors);
const run = (id) => errors.runs.find((one) => one.run === id);
/** The full runs that were there when the numbers below were counted by hand. A run that is published later does not change them. */
const TODAY = all.filter(({ date }) => date <= '2026-12-24');

test('every report is there with the tasks that its summary counts', () => {
  assert.deepEqual(errors.runs.map((one) => one.run).sort(), reports.map(({ short_id }) => short_id).sort());
  for (const { short_id, summary, error_tasks: rows, meta } of reports) {
    const one = run(short_id);
    assert.deepEqual([one.tasks, one.failed.length, one.model, one.date], [summary.total_tasks, summary.error_count, meta.model, meta.date], short_id);
    assert.deepEqual(one.failed.map(({ id }) => id).sort(), rows.map(({ task_id }) => task_id.slice(0, 8)).sort(), short_id);
    const outcome = outcomeOf(one);
    assert.ok(outcome.atOnce >= 0, short_id);
    assert.equal(outcome.atOnce + outcome.after + outcome.own, summary.total_tasks - summary.error_count, `${short_id}: finished`);
    // A task that did not finish at once was tried again, or stands among the tasks without an answer.
    if (one.again) assert.ok(summary.total_tasks - outcome.atOnce - one.again.tasks >= 0 && summary.total_tasks - outcome.atOnce - one.again.tasks <= one.failed.length, short_id);
  }
  assert.equal(TODAY.length, 24);
  assert.ok(all.every(({ tasks }) => tasks === 220) && tests.every(({ tasks }) => tasks < 220));
});

test('the page counts tries as the records do, over all rounds', async (t) => {
  const again = Object.fromEntries(all.map((one) => [one.run, one.again && `${one.again.finished} of ${one.again.tasks}`]));
  for (const [id, said] of Object.entries({ exp003: '28 of 37', exp004: '52 of 72', exp025: '27 of 66', exp026: '85 of 105', exp035: '37 of 93', exp042: '10 of 10', exp059: '12 of 12', exp065: '3 of 3' })) assert.equal(again[id], said, id);
  assert.ok(TODAY.every((one) => one.again), 'a full run without a count of its tries');
  for (const one of all) if (!one.again) t.diagnostic(`${one.run} has no count of its tries, so the page shows a dash`);
  // exp034 repeated tries inside a task: exp035's settings name the 14 and the 7 at their top, and the report holds the calls.
  assert.deepEqual(run('exp034').again, { tasks: 14, finished: 7 });
  assert.match(await text('batch-runner/experiments/exp035_codex_foundry_full220.yaml'), /Fourteen of the thirty were retried at least once, and seven of those\n# fourteen went on to succeed/);
  // The two runs whose own check could refuse an answer.
  assert.deepEqual(TODAY.filter(({ own }) => own > 0).map((one) => [one.run, one.own]), [['exp026', 14], ['exp025', 22]]);
  assert.deepEqual(TODAY.filter(({ read }) => read).map((one) => one.run), ['exp059', 'exp042', 'exp035'], 'the runs whose causes we read out of the record');
  // exp042 and exp059 were tried again in another run.
  assert.deepEqual(TODAY.flatMap(({ run: id, again: tries, failed }) => (tries?.where ? [[id, tries.where, tries.before, failed.length]] : [])), [['exp059', ['exp056'], 20, 8], ['exp042', ['exp041'], 15, 5]]);
  assert.deepEqual(TODAY.flatMap((one) => triedElsewhere(one) ?? []).map((said) => said.match(/The other \d+ were not tried again\.$/)?.[0]), ['The other 8 were not tried again.', 'The other 5 were not tried again.']);
  // exp035 left 14 tasks alone after the first try. The other full runs that tried again themselves left none.
  assert.deepEqual(TODAY.flatMap((one) => neverTriedAgain(one) ?? []), ['exp035: 14 of the 70 tasks that did not finish were not tried again.']);
  // Two small tests kept no rounds, but the costs of their five calls for five tasks.
  for (const id of ['exp030', 'exp031']) assert.deepEqual(run(id).again, { tasks: 0, finished: 0 }, id);
});

test('the page of a run can name the tasks that this page counts as tried again', async () => {
  const attempts = await triesByTask();
  assert.deepEqual(Object.keys(attempts), ['exp034', 'exp035']);
  for (const report of reports) {
    const [tries, ids] = [triedAgain(report, attempts[report.short_id]), tasksTriedAgain(report, attempts[report.short_id])];
    assert.deepEqual(tries, run(report.short_id).again, report.short_id);
    // Without ids the rows of the run's own report say `retried`.
    if (!ids) continue;
    assert.equal(new Set(ids).size, tries.tasks, report.short_id);
    // Those that then did not finish are among the failed ones of this page.
    const failed = new Set(report.error_tasks.map(({ task_id: id }) => id));
    assert.equal(ids.filter((id) => !failed.has(id)).length, tries.finished, report.short_id);
  }
  assert.deepEqual(['exp034', 'exp035', 'exp042', 'exp059'].map((id) => tasksTriedAgain(reports.find((report) => report.short_id === id), attempts[id]).length), [14, 93, 10, 12]);
});

test('the runs without a report are those that the list of runs has and this page has not', () => {
  const absent = list.filter(({ run: id, hidden }) => !hidden && !errors.runs.some((one) => one.run === id));
  const left = absent.map(({ tasks, finished }) => tasks - finished).filter(Boolean);
  assert.deepEqual(errors.withoutReport, { runs: absent.length, lost: left.length, tasks: left.reduce((sum, tasks) => sum + tasks, 0) });
  // Counted by hand on 30 December 2026: 10 of these 14 runs left 12 tasks without an answer. A run that becomes a part of a composed one leaves the page, and its number stays.
  const counted = { exp036: 1, exp043: 1, exp044: 1, exp045: 1, exp046: 1, exp047: 1, exp049: 0, exp051: 1, exp054: 0, exp057: 0, exp058: 0, exp060: 2, exp061: 2, exp063: 1 };
  for (const [id, lost] of Object.entries(counted)) {
    const { tasks, finished, hidden, page } = list.find((one) => one.run === id);
    assert.equal(tasks - finished, lost, id);
    assert.equal(absent.some((one) => one.run === id), !hidden && !page, id);
  }
});

test('the full runs that were judged give the same reasons here as on the first page', () => {
  const NOT_THE_RUN = new Set(['type', 'format', 'grader']);
  for (const judged of results.runs) {
    const one = run(judged.run);
    const there = judged.reasons.filter(({ id }) => !NOT_THE_RUN.has(id));
    assert.equal(there.reduce((sum, { tasks }) => sum + tasks, 0), one.failed.length, judged.run);
    assert.equal(judged.again ?? null, one.again?.tasks ?? null, judged.run);
    const here = Object.fromEntries(reasonsOf(one.failed, errors.reasons).map(({ id, tasks }) => [id, tasks]));
    for (const { id, tasks } of there) {
      if (id === 'service') assert.equal((here.requests ?? 0) + (here.connection ?? 0), tasks, judged.run);
      else assert.equal(here[id], tasks, `${judged.run}: ${id}`);
      if (id !== 'service') assert.equal(results.reasons.find((reason) => reason.id === id).name, REASONS.find((reason) => reason.id === id).name);
    }
  }
  const words = (id) => plain(wordsOf(run(id).failed));
  assert.equal(words('exp035'), "too many requests (41), the connection broke (15), the content filter (9), the model's own limit of length (3), invalid content (1), the server was busy (1)");
  assert.equal(words('exp042'), 'the content filter');
  assert.equal(words('exp059'), 'more than our 30 minutes (5), the content filter (2), no usable file (1)');
  assert.equal(words('exp065'), 'the content filter');
  assert.equal(words('exp003'), 'KeyError (6), SyntaxError (2), TypeError (1)');
  assert.equal(words('exp034'), 'too many requests (5), the content filter (3)');
});

test('a published failure without a reason, or with a word that has no plain name, is reported', (t) => {
  const known = new Set(REASONS.flatMap(({ words }) => Object.values(words)));
  const wanting = errors.runs.flatMap((one) => one.failed.flatMap(({ reason, word, id }) => {
    if (reason === 'none') return [{ ...one, said: `${id} has no recorded reason, and the page says so` }];
    return known.has(word) || /^[\w.]*(Error|Exception|\.error)$/.test(word) ? [] : [{ ...one, said: `${id}: "${word}" has no plain name in src/lib/whyNotFinished.js` }];
  }));
  for (const { run: id, said } of wanting) t.diagnostic(`${id}: ${said}`);
  assert.deepEqual(wanting.filter(({ date }) => date <= '2026-12-24'), [], 'the runs of 2026 have all their reasons');
});

test('the sentences and the drawings say what the runs hold', () => {
  const lost = TODAY.map(({ failed }) => failed.length);
  assert.deepEqual([Math.min(...lost), Math.max(...lost), lost.reduce((sum, count) => sum + count, 0)], [1, 70, 325]);
  assert.deepEqual(reasonsOf(TODAY.flatMap(({ failed }) => failed), errors.reasons).map(({ id, tasks }) => [id, tasks]), [['requests', 41], ['connection', 16], ['filter', 16], ['limit', 12], ['unreadable', 38], ['program', 197], ['other', 5]]);
  assert.deepEqual(TODAY.filter(usesCommands).map((one) => one.run), ['exp059', 'exp042', 'exp035']);

  const tasks = repeated([...TODAY].reverse());
  assert.deepEqual([tasks.length, tasks.filter(({ times }) => times === 1).length, tasks.filter(({ times }) => times >= 6).length], [127, 73, 14]);
  assert.deepEqual(tasks.slice(0, 4).map(({ id, times }) => [id, times]), [['854f3814', 17], ['a0552909', 16], ['11dcc268', 12], ['5f6c57dd', 11]]);
  assert.equal(tasks.reduce((sum, { times }) => sum + times, 0), 325);

  const sectors = bySector(errors, TODAY);
  assert.deepEqual(sectors.map(({ name, base, failed }) => `${name} ${failed.length} of ${base}`), ['Wholesale 54 of 600', 'Professional services 51 of 600', 'Finance 43 of 600', 'Manufacturing 39 of 600', 'Information 34 of 600', 'Health care 30 of 600', 'Retail 22 of 480', 'Government 27 of 600', 'Real estate 25 of 600']);
  assert.ok(errors.sectors.every(({ name, tasks: own }) => own === (name === 'Retail' ? 20 : 25)));
  assert.equal(modelsOf(all).reduce((sum, { runs }) => sum + runs, 0), all.length);
  for (const runs of [shown, all, tests]) assert.deepEqual(runs.map(({ date }) => date), runs.map(({ date }) => date).sort().reverse(), 'the order is the date, never the count');
});

test('the runs that the site leaves out are there with ?debug=1, and only then', () => {
  const debug = runsOf(errors, true);
  const extra = debug.seen.filter((one) => !shown.includes(one)).map((one) => one.run);
  assert.deepEqual(extra, errors.runs.filter(({ hidden }) => hidden).map((one) => one.run));
  assert.ok(extra.includes('exp027') && extra.includes('exp030'));
  assert.equal(debug.seen.length, errors.runs.length);
  assert.equal(debug.all.length + debug.tests.length, errors.runs.length);
});

test('the file holds names and counts, and no text of an error or of a checklist', () => {
  assert.deepEqual(Object.keys(file).sort(), ['full', 'reasons', 'runs', 'schema', 'sectors', 'tasks', 'withoutReport', 'words']);
  assert.deepEqual([...new Set(file.runs.flatMap(Object.keys))].sort(), ['again', 'analysis', 'date', 'failed', 'hidden', 'mode', 'model', 'own', 'read', 'run', 'tasks']);
  assert.ok(file.words.every(([said]) => said.length <= 40 || /^[\w.]+$/.test(said)), 'a word is a name, not a message');
  assert.ok(JSON.stringify(file).length < 40_000);
});
