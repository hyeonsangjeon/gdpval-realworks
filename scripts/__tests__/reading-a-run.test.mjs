/**
 * How the page of one run reads its report: what became of a task, why one did
 * not finish, how the table sorts, and which small file the page asks for. The
 * rules are checked on small made-up rows, and then on every published run.
 */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { REASONS, placeOf, reasonFor, recordedWord } from '../../src/lib/whyNotFinished.js';
import { TEMPLATES } from '../aggregate-experiments.mjs';
import { SECTORS } from '../aggregate-results.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const text = (...path) => readFile(join(ROOT, ...path), 'utf8');
const data = async (...path) => JSON.parse(await text('public', 'generated', ...path));
async function load(path) {
  const { transform } = createRequire(join(ROOT, 'package.json'))('esbuild');
  const { code } = await transform(await text(path), { loader: 'ts', format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}
const { NO_REASON, REFUSED, arrange, becauseOf, clock, closer, endOfScale, inSentence, inTime, middle, onDays, ownScoresOf, plainText, reasonAlone, reasonsOfRun, refusedByCheck, rowsOfRun, sectorsOfRun, thirds, timeSteps, viewsOf, withoutFolders } = await load('src/components/run/readRun.ts');
const { rowsOf } = await load('src/components/grade/readGrade.ts');
const { sectorOf } = await load('src/lib/sectorName.ts');

const { reports } = await data('reports-index.json');
const results = await data('results.json');
const errors = await data('errors.json');
/** The reason as the page finds it: ours where the small file of the run has one, else by the shared table. */
const reasonOf = ({ error, observability, error_category: category = observability?.error_category, error_type: type }) => { const left = { error, error_category: category, error_type: type }; return { ...reasonFor(left), recorded: recordedWord(left) }; };
/** The runs whose report lies in this repository. The others are on Hugging Face, and here only their failed tasks are known. */
const LOCAL = reports.filter((report) => report.served_locally).map(({ short_id: id }) => id);
const locals = new Map(await Promise.all(LOCAL.map(async (id) => [id, { whole: await data('reports', `${id}.json`), ...(await data('runs', `${id}.json`)) }])));
/** The rows as the page builds them. */
function rowsOfPage({ whole, report, grade, why }) {
  const place = grade ? results.runs.findIndex((run) => run.grade === grade.id) : -1;
  const judged = grade ? rowsOf(grade.tasks, results.tasks, place, null, new Set()) : null;
  const elsewhere = new Set(report.meta.composition?.retry_replaces.map(({ task_id: task }) => task));
  const types = new Map(report.error_tasks.map(({ task_id: task, error_type: type }) => [task, type]));
  return rowsOfRun(whole.task_results.map((task) => ({ ...task, error_type: types.get(task.task_id) })), judged, elsewhere, (task) => ({ ...reasonOf(task), ...why?.[task.task_id.slice(0, 8)] }), sectorOf);
}

const task = (id, more = {}) => ({ task_id: `${id}-1111-2222-3333-444444444444`, sector: 'Retail Trade', occupation: 'Pharmacists', status: 'success', files_count: 1, latency_ms: 60_000, ...more });
const all = { sort: 'job', down: false, sector: '', view: 'all', words: '' };

test('a reason is named as on the page of the errors, with the word that the run wrote down beside it', () => {
  assert.deepEqual(reasonOf({ observability: { error_category: 'content_filtered' } }), { name: 'Stopped by the content filter', said: 'the content filter', recorded: 'content_filtered' });
  assert.deepEqual(reasonOf({ error: 'Traceback (most recent call last):\n  File "/tmp/a.py", line 1\nKeyError: \'x\'\n\nDuring handling\n\npandas.errors.ParserError: no' }), { name: 'The program stopped with an error', said: 'ParserError', recorded: 'ParserError' });
  assert.deepEqual(reasonOf({ error: 'memory_error: killed' }), { name: 'Hit a limit of time, length or memory', said: 'not enough memory', recorded: 'memory_error' });
  assert.deepEqual(reasonOf({ error: 'TimeoutError: turn exceeded 900s', observability: { error_category: 'timeout' } }), { name: 'Hit a limit of time, length or memory', said: 'a time limit', recorded: 'timeout' });
  assert.deepEqual(reasonOf({ error_type: 'ValueError' }), { name: 'The program stopped with an error', said: 'ValueError', recorded: 'ValueError' });
  assert.deepEqual(reasonOf({ observability: { error_category: 'a_word_of_tomorrow' } }), { name: 'Something else', said: 'a word of tomorrow', recorded: 'a_word_of_tomorrow' });
  // The Codex runs put this type on every task that did not finish. It says nothing.
  assert.deepEqual(reasonOf({ error_type: 'TaskExecutionError' }), { name: NO_REASON, said: 'no reason recorded', recorded: null });
  assert.deepEqual(reasonOf({ error: null }), { name: NO_REASON, said: 'no reason recorded', recorded: null });
  assert.equal(NO_REASON, REASONS.at(-1).name);
});

test('a reason reads well where it stands alone and in a sentence', () => {
  const say = (word, recorded = word) => { const { reason, said } = placeOf(word); return { name: REASONS[reason].name, said, recorded }; };
  assert.deepEqual([say('no_file'), say('rate_limited'), say('KeyError')].map(reasonAlone), ['No usable file', 'Too many requests', 'The program stopped with an error']);
  assert.deepEqual([say('no_file'), say('syntax_error')].map((reason) => inSentence(reasonAlone(reason))), ['no usable file', 'Python could not read the program']);
  // The closer word stands there only where it says more than the name and than the word of the run.
  assert.deepEqual([say('rate_limited'), say('content_filtered'), say('KeyError'), say('turn_timeout', 'timeout'), say('server_503', null)].map(closer), [null, null, null, 'more than our 30 minutes', 'the server was busy'].map((word, index) => (index === 4 ? null : word)));
  const rows = [['connection', null], ['connection', null], ['server_503', null], ['content_filtered', 'content_filtered'], ['turn_timeout', 'timeout']].map(([word, recorded], index) => ({ id: String(index), reason: say(word, recorded) }));
  assert.deepEqual(reasonsOfRun(rows).map(({ name, said, recorded }) => [name, said.map(({ word, tasks }) => `${word} ${tasks}`), recorded.map(({ word }) => word)]), [
    ['The connection broke or the server was busy', ['the connection broke 2', 'the server was busy 1'], []],
    ['Hit a limit of time, length or memory', ['more than our 30 minutes 1'], ['timeout']],
    ['Stopped by the content filter', [], ['content_filtered']],
  ]);
});

test('the page of a run and the page of the errors give the same reason for every task', async () => {
  let read = 0;
  for (const { run, failed, read: ours } of errors.runs) {
    const file = await data('runs', `${run}.json`);
    assert.equal(file.why !== undefined, ours === true, run);
    const listed = new Map(failed.map(([task, word]) => [errors.tasks[task][0], { name: errors.reasons[errors.words[word][1]].name, said: errors.words[word][0] }]));
    if (ours) assert.deepEqual(new Map(Object.entries(file.why)), listed, run);
    const rows = locals.has(run) ? rowsOfPage(locals.get(run)).filter(({ outcome }) => outcome === 'lost') : file.report.error_tasks.map((task) => ({ id: task.task_id.slice(0, 8), reason: { ...reasonOf(task), ...file.why?.[task.task_id.slice(0, 8)] } }));
    assert.equal(rows.length, listed.size, run);
    for (const { id, reason } of rows) { assert.deepEqual({ name: reason.name, said: reason.said }, listed.get(id), `${run}, ${id}`); read += 1; }
  }
  assert.ok(read > 300, `only ${read} tasks read`);
});

test("an answer that the model's own check refused says so in its row, its choice and the sentence about the tries", async () => {
  let runs = 0;
  for (const { short_id: id, summary, meta } of reports) {
    const refused = refusedByCheck(summary);
    assert.ok(refused >= 0, id);
    if (!refused) continue;
    // The published report names these tasks, and every one of them was tried again: the page says that the run did this.
    const lines = (await text('batch-runner', 'results', meta.experiment_id, 'report', 'report.md')).split('\n').filter((line) => /^\| \d+ \|.*\bqa_failed \|/.test(line));
    assert.equal(lines.length, refused, id);
    assert.ok(lines.every((line) => /qa_failed \| Yes \|/.test(line)), id);
    runs += 1;
  }
  assert.ok(runs >= 4);
  const rows = rowsOfRun([task('aaaaaaaa', { status: 'qa_failed', retried: true }), task('bbbbbbbb', { retried: true }), task('cccccccc', { status: 'error', error: 'KeyError: 1' })], null, new Set(), reasonOf);
  assert.deepEqual(rows.map(({ outcome, unchecked, reason }) => [outcome, unchecked, reason?.name ?? null]), [['again', true, null], ['again', false, null], ['lost', false, 'The program stopped with an error']]);
  const [, { views }] = viewsOf(rows);
  assert.deepEqual(views.map(({ name, tasks }) => [name, tasks]), [['Finished after another try', 2], ['Not finished', 1], [REFUSED, 1]]);
  assert.deepEqual(arrange(rows, { ...all, view: 'unchecked' }).map(({ id }) => id), ['aaaaaaaa']);
});

test('every task that did not finish in every published run has a reason or says that it has none', () => {
  let read = 0;
  for (const { short_id: id, error_tasks: lost, summary } of reports) {
    assert.equal(lost.length, summary.error_count, id);
    for (const one of lost) {
      const { name, recorded } = reasonOf(one);
      assert.ok(name, id);
      if (name === NO_REASON) assert.ok(!one.error?.trim() && !one.error_category && (!one.error_type || one.error_type === 'TaskExecutionError'), `${id}, ${one.task_id}`);
      if (recorded) assert.ok(JSON.stringify(one).includes(recorded), `${id}: "${recorded}" is not in the record`);
      read += 1;
    }
  }
  assert.ok(read > 300, `only ${read} tasks read`);
});

test('no path of a build machine gets to the page', () => {
  assert.equal(withoutFolders('File "/tmp/run_1/solve.py", line 3'), 'File "solve.py", line 3');
  assert.equal(withoutFolders('File "/opt/venv/lib/python3.11/site-packages/pandas/io/common.py", line 3'), 'File "pandas/io/common.py", line 3');
  assert.equal(withoutFolders('Saved to /home/runner/work/out/My%20plan.docx.'), 'Saved to My plan.docx.');
  assert.equal(withoutFolders('See https://example.org/home/a/b and and/or /usr'), 'See https://example.org/home/a/b and and/or /usr');
  assert.equal(plainText('## Done\n- **Plan**: [plan.docx](/tmp/x/plan.docx) and `a_b`'), 'Done\n• Plan: plan.docx and a_b');
  const machine = /(?:^|[\s"'(`])\/(?:home|tmp|mnt|private|var|Users|workspace|root|opt|usr|work|io)\/[\w.-]/;
  for (const { error_tasks: lost } of reports) for (const { error } of lost) if (error) assert.doesNotMatch(withoutFolders(error), machine);
  for (const { whole } of locals.values()) for (const { deliverable_summary: words, error } of whole.task_results) {
    assert.doesNotMatch(plainText(words ?? ''), machine);
    assert.doesNotMatch(withoutFolders(error ?? ''), machine);
  }
});

test('the rows, the groups and the views of a page count the same tasks as the report', () => {
  assert.ok(LOCAL.length >= 3);
  for (const [id, run] of locals) {
    const { summary, meta } = run.report;
    const rows = rowsOfPage(run);
    const count = (outcome) => rows.filter((row) => row.outcome === outcome).length;
    assert.equal(rows.length, summary.total_tasks, id);
    assert.equal(new Set(rows.map((row) => row.id)).size, rows.length, id);
    assert.equal(count('lost'), summary.error_count, id);
    const second = meta.composition?.retry_replaces.length ?? 0;
    const unsaved = second - ((meta.composition?.with_retry.success_count ?? 0) - (meta.composition?.first_attempt.success_count ?? 0));
    if (meta.composition) assert.equal(count('again'), second - unsaved, id);

    const sectors = sectorsOfRun(rows);
    assert.equal(sectors.reduce((sum, sector) => sum + sector.once + sector.again + sector.lost, 0), rows.length, id);
    assert.equal(reasonsOfRun(rows).reduce((sum, reason) => sum + reason.rows.length, 0), summary.error_count, id);
    const steps = timeSteps(rows);
    assert.equal(steps.reduce((sum, step) => sum + step.tasks, 0), rows.filter(({ ms }) => ms !== null).length, id);
    assert.ok(steps.length <= 11, id);
    for (const { views } of viewsOf(rows)) for (const view of views) assert.equal(arrange(rows, { ...all, view: view.id }).length, view.tasks, `${id}: ${view.name}`);
  }
});

test('a full judged run says why each task has no score', () => {
  for (const [id, run] of locals) {
    const place = run.grade ? results.runs.findIndex(({ grade }) => grade === run.grade.id) : -1;
    if (place < 0) continue;
    const rows = rowsOfPage(run);
    const { all: zeros, counted } = results.runs[place];
    assert.equal(rows.filter(({ score }) => score !== null).length, counted, id);
    assert.ok(Math.abs(rows.reduce((sum, { score }) => sum + (score ?? 0), 0) / rows.length - zeros) < 0.005, id);
    for (const row of rows) assert.equal(row.state === 'judged', row.why === null, `${id}, ${row.id}: ${row.why}`);
    // "It did not finish" and "it has no score" are two things: a filter can stop a task, and a task that finished can leave a file that no judge read.
    assert.ok(rows.filter(({ outcome }) => outcome === 'lost').every(({ state }) => state !== 'judged'), id);
  }
});

test('the quickest and the slowest third hold only tasks that the judge read', () => {
  const id = (index) => `aaaaaa${String(index).padStart(2, '0')}`;
  const all = Array.from({ length: 22 }, (_, index) => index);
  const rows = rowsOfRun(all.map((index) => task(id(index), { latency_ms: (index + 1) * 1000 })), all.map((index) => ({ id: id(index), score: index * 4, state: index === 21 ? 'zero' : 'judged', why: null })), new Set(), reasonOf);
  assert.deepEqual(thirds(rows), [{ tasks: 7, from: 1000, to: 7000, average: 12 }, { tasks: 7, from: 15_000, to: 21_000, average: 68 }]);
  assert.equal(thirds(rows.slice(0, 19)), null, 'a few tasks make no comparison');
});

test('one time far longer than all others stands beside the scale, and the averages end inside it', () => {
  const close = Array.from({ length: 200 }, (_, index) => 10_000 + index * 100);
  assert.equal(endOfScale(close), 29_900);
  assert.equal(endOfScale([...close, 60_000]), 60_000, 'twice as long is not far');
  assert.equal(endOfScale([...close, 60_000, 357_000]), 60_000);
  assert.equal(endOfScale([5000]), 5000);
  for (const [id, run] of locals) {
    if (!run.grade) continue;
    const times = rowsOfPage(run).filter(({ state, ms }) => state === 'judged' && ms !== null).map(({ ms }) => ms).sort((a, b) => a - b);
    assert.ok(times.filter((time) => time > endOfScale(times)).length <= Math.ceil(times.length * 0.02), id);
  }
});

test('the table: a row without the value comes last both ways, and the search reads job, id and reason', () => {
  const rows = rowsOfRun([
    task('aaaaaaaa', { occupation: 'Lawyers', latency_ms: null }), task('bbbbbbbb', { retried: true, latency_ms: 5000 }), task('cccccccc', { occupation: 'Editors', sector: 'Information', status: 'error', error: 'ValueError: no', files_count: 0, latency_ms: 9000 }),
  ], null, new Set(), reasonOf, sectorOf);
  const ids = (choice) => arrange(rows, { ...all, ...choice }).map(({ id }) => id[0]).join('');
  assert.deepEqual(rows.map(({ outcome }) => outcome), ['once', 'again', 'lost']);
  assert.equal(rows[0].sector, 'Retail');
  assert.equal(ids({}), 'cab');
  assert.equal(ids({ sort: 'ms' }), 'bca');
  assert.equal(ids({ sort: 'ms', down: true }), 'cba');
  assert.equal(ids({ sort: 'outcome', down: true }), 'cba');
  assert.equal(ids({ words: ' VALUE  edit ' }), 'c');
  assert.equal(ids({ words: 'aaaa' }), 'a');
  // The page's own rows hold the task of the report, with its whole id and the whole name of its kind of work.
  const whole = rows.map((row, index) => ({ ...row, task: { task_id: `${row.id}-1111-2222-3333-444444444444`, sector: ['Retail Trade', 'Retail Trade', 'Information'][index] } }));
  assert.deepEqual(arrange(whole, { ...all, words: 'bbbbbbbb-1111-2222-3333-444444444444' }).map(({ id }) => id), ['bbbbbbbb']);
  assert.deepEqual(arrange(whole, { ...all, words: 'retail trade' }).map(({ id }) => id), ['aaaaaaaa', 'bbbbbbbb']);
  assert.equal(ids({ sector: 'Retail' }), 'ab');
  assert.equal(ids({ view: becauseOf('The program stopped with an error') }), 'c');
  // Nothing to choose that would leave an empty table, and nothing about a judge where none read the run.
  assert.deepEqual(viewsOf(rows).map(({ group }) => group), ['', 'What became of it', 'Not finished, why']);
});

test('a time and a date read as a person says them', (t) => {
  assert.deepEqual([850, 8200, 45_000, 482_000, 126_060_000, 3_600_000].map(inTime), ['0.8 s', '8.2 s', '45 s', '8 min 2 s', '35 h 1 min', '1 h']);
  assert.deepEqual(['2100m 36s', '12s', '5m', '', null, 'N/A'].map(clock), [126_036_000, 12_000, 300_000, null, null, null]);
  assert.deepEqual([onDays('2026-12-24'), onDays('2026-12-16', '2026-12-24'), onDays('2026-11-30', '2026-12-24'), onDays('2025-12-31', '2026-01-02')], ['24 Dec 2026', '16 to 24 Dec 2026', '30 Nov to 24 Dec 2026', '31 Dec 2025 to 2 Jan 2026']);
  assert.deepEqual([middle([9, null, 1, 2]), middle([4, 1, 2, 3]), middle([null])], [2, 2.5, null]);
  assert.deepEqual(ownScoresOf([{ own: 0 }, { own: 7.4 }, { own: 10 }, { own: null }]), [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1]);
  // A run may be published without a time, and the page then says that. It must not hold up the others, so this is only reported.
  for (const { short_id: id, meta } of reports) if (meta.duration && clock(meta.duration) === null) t.diagnostic(`${id}: the page cannot read the time "${meta.duration}"`);
});

test('a sector has one short name on every page', () => {
  for (const [name, short] of Object.entries(SECTORS)) assert.equal(sectorOf(name), short);
});

test('every run has one small file, and one without a report leads to its scores', async () => {
  const grades = await data('grades-index.json');
  const names = (await readdir(join(ROOT, 'public', 'generated', 'runs'))).map((name) => name.replace(/\.json$/, ''));
  for (const { short_id: id } of reports) assert.ok(names.includes(id), id);
  const only = names.filter((name) => !reports.some(({ short_id: id }) => id === name));
  assert.ok(only.includes('exp060'));
  for (const id of only) {
    const file = await data('runs', `${id}.json`);
    const grade = grades.find((row) => row.id === file.scores.grade);
    assert.ok(grade && grade.experiment_id.startsWith(`${id}_`), id);
    assert.deepEqual([file.report, file.grade, file.scores.tasks, file.scores.judged], [null, null, grade.summary.total_tasks, grade.summary.graded_tasks], id);
    if (file.part_of) {
      const whole = reports.find((report) => report.short_id === file.part_of);
      assert.ok(whole.meta.parts.some((part) => part.experiment_id === grade.experiment_id), `${id} is no part of ${file.part_of}`);
    }
  }
  // Every part of a composed run finds its way to the entry.
  for (const { short_id: whole, meta } of reports) for (const { experiment_id: part } of meta.parts ?? []) {
    const id = /^exp\d+/.exec(part)[0];
    if (names.includes(id)) assert.equal((await data('runs', `${id}.json`)).part_of, whole, id);
  }
  // The point of the file: the page no longer asks for the 5 MB of all gradings.
  for (const id of names) assert.ok((await text('public', 'generated', 'runs', `${id}.json`)).length < 600_000, id);
  for (const file of await readdir(join(ROOT, 'src', 'components', 'run'))) assert.doesNotMatch(await text('src', 'components', 'run', file), /useGrades\(|useReportsIndex\(/, file);
});

test('the instructions on the page are those that the way of running puts around a task', async () => {
  const runners = { subprocess: 'subprocess_runner.py', code_interpreter: 'code_interpreter.py', sandbox: 'sandbox_runner.py' };
  assert.deepEqual(Object.keys(TEMPLATES), Object.keys(runners));
  for (const [mode, file] of Object.entries(runners)) {
    const [, named] = (await text('batch-runner', 'core', file)).match(/DEFAULT_PROMPT = "([a-z_]+)"/);
    assert.equal(TEMPLATES[mode], `${named}.yaml`);
  }
  const { experiments } = await data('prompt-architecture.json');
  const said = ({ system, user_prompt: user, qa_prompt: check, execution_config: settings }) => JSON.stringify([system.content, user.prefix, user.body, user.codegen_core, user.suffix?.content, check, settings]);
  for (const { short_id: id, meta } of reports.filter(({ meta: { parts } }) => parts?.length)) {
    const parts = meta.parts.map(({ experiment_id: part }) => experiments.find((entry) => entry.exp_id === part));
    assert.ok(parts.every(Boolean), id);
    // The page shows the first one and says that all of them had the same instructions and limits.
    assert.equal(new Set(parts.map(({ prompt_architecture: one }) => said(one))).size, 1, id);
  }
  for (const { exp_id: id, prompt_architecture: { user_prompt: user, execution_config: { mode } } } of experiments) assert.equal(user.codegen_core !== null, mode in TEMPLATES, id);
});

test('the parts of the page take their colours by name and keep to what old browsers know', async () => {
  const folders = [['run'], ['common']];
  for (const folder of folders) for (const file of await readdir(join(ROOT, 'src', 'components', ...folder))) {
    const code = (await text('src', 'components', ...folder, file)).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.doesNotMatch(code, /\(\?<[=!]/, `${file}: a pattern that Safari before 16.4 refuses with the whole page`);
    if (folder[0] !== 'run') continue;
    assert.doesNotMatch(code, /\b(?:text|bg|border|fill|stroke)-(?:red|green|amber|yellow|blue|emerald|orange|gray|slate|zinc|sky|rose)-\d|#[0-9a-f]{6}\b/i, `${file}: a fixed colour`);
    assert.doesNotMatch(code, /text-\[(?:[0-9]|1[01])(?:\.\d+)?px\]/, `${file}: text under 12 px`);
    assert.doesNotMatch(code, /[\u{1F300}-\u{1FAFF}\u2014]/u, `${file}: an emoji or a long dash`);
  }
});
