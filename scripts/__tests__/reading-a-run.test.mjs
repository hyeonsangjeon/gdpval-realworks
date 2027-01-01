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
import { EXP035_OUTCOMES, SECTORS } from '../aggregate-results.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const text = (...path) => readFile(join(ROOT, ...path), 'utf8');
const data = async (...path) => JSON.parse(await text('public', 'generated', ...path));
async function load(path) {
  const { transform } = createRequire(join(ROOT, 'package.json'))('esbuild');
  const { code } = await transform(await text(path), { loader: 'ts', format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}
const { KEPT, NO_REASON, REFUSED, arrange, becauseOf, beginning, clock, closer, deniesSecondTries, endOfScale, gapOfThirds, inSentence, inTime, middle, onDays, ownScoresOf, plainText, reasonAlone, reasonsOfRun, refusedByCheck, rowsOfRun, sectorsOfRun, thirds, timeSteps, viewsOf, withoutFolders } = await load('src/components/run/readRun.ts');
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
function rowsOfPage({ whole, report, grade, why, again }) {
  const place = grade ? results.runs.findIndex((run) => run.grade === grade.id) : -1;
  const judged = grade ? rowsOf(grade.tasks, results.tasks, place, null, new Set()) : null;
  const types = new Map(report.error_tasks.map(({ task_id: task, error_type: type }) => [task, type]));
  return rowsOfRun(whole.task_results.map((task) => ({ ...task, error_type: types.get(task.task_id) })), judged, new Set(again?.which), (task) => ({ ...reasonOf(task), ...why?.[task.task_id.slice(0, 8)] }), sectorOf);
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
  const unsure = 448 / 6 / 7;
  const close = thirds(rows);
  assert.deepEqual(close.map(({ unsure: _, ...third }) => third), [{ tasks: 7, from: 1000, to: 7000, average: 12 }, { tasks: 7, from: 15_000, to: 21_000, average: 68 }]);
  for (const third of close) assert.ok(Math.abs(third.unsure - unsure) < 1e-9);
  assert.equal(thirds(rows.slice(0, 19)), null, 'a few tasks make no comparison');
});

test('a gap between the two thirds is called chance as long as its 95% range holds zero', () => {
  const third = (average, unsure) => ({ tasks: 50, from: 0, to: 1, average, unsure });
  const near = (one, other) => one.forEach((value, index) => assert.ok(Math.abs(value - other[index]) < 1e-9, `${one} and ${other}`));
  const small = gapOfThirds([third(80, 9), third(78, 16)]);
  near([small.gap, ...small.range], [-2, -11.8, 7.8]);
  assert.equal(small.chance, true);
  const large = gapOfThirds([third(80, 9), third(65, 16)]);
  near([large.gap, ...large.range], [-15, -24.8, -5.2]);
  assert.equal(large.chance, false);
  // The same as the usual sum over the scores, for the runs whose times and scores lie here.
  let read = 0;
  for (const [id, run] of locals) {
    const rows = run.grade ? rowsOfPage(run).filter(({ state, ms }) => state === 'judged' && ms !== null).sort((a, b) => a.ms - b.ms) : [];
    if (rows.length < 20) continue;
    const size = Math.floor(rows.length / 3);
    const [quick, slow] = [rows.slice(0, size), rows.slice(-size)].map((some) => {
      const [sum, squares] = [some.reduce((all, { score }) => all + score, 0), some.reduce((all, { score }) => all + score * score, 0)];
      return { average: sum / size, unsure: (squares - sum ** 2 / size) / (size - 1) / size };
    });
    const { gap, range, chance } = gapOfThirds(thirds(rows));
    const reach = 1.96 * Math.sqrt(quick.unsure + slow.unsure);
    assert.ok(Math.abs(gap - (slow.average - quick.average)) < 1e-6 && Math.abs(range[1] - gap - reach) < 1e-6, id);
    assert.equal(chance, range[0] <= 0 && range[1] >= 0, id);
    read += 1;
  }
  assert.ok(read >= 2);
});

test('a text that the report cut says so and ends with a whole word', async () => {
  const code = await text('batch-runner', 'step6_report.py');
  for (const [field, kept] of [['deliverable_summary', KEPT.answer], ['instruction', KEPT.task]]) assert.match(code, new RegExp(`"${field}":[^\\n]*\\[:${kept}\\]`), field);
  const answer = 'I made a plan. '.repeat(30);
  assert.deepEqual(beginning('Short.', 300), { text: 'Short.', cut: false });
  assert.deepEqual(beginning(answer.slice(0, 300), 300), { text: `${'I made a plan. '.repeat(19)}I made a plan. ...`, cut: true });
  assert.deepEqual(beginning(answer.slice(0, 299), 300).cut, false);
  assert.deepEqual(beginning('One two thr', 11), { text: 'One two ...', cut: true });
  assert.deepEqual(beginning('See [the plan](/tmp/work/pl', 27), { text: 'See the plan ...', cut: true }, 'a link that was cut keeps its words');
  const cuts = { answer: [0, 0], task: [0, 0] };
  for (const [id, { whole }] of locals) for (const { deliverable_summary: words, instruction, task_id: task } of whole.task_results) {
    for (const [kind, said] of [['answer', words ?? ''], ['task', instruction ?? '']]) {
      const length = [...said].length;
      assert.ok(length <= KEPT[kind], `${id}, ${task}: longer than the report keeps`);
      const read = beginning(said, KEPT[kind]);
      assert.equal(read.cut, length === KEPT[kind], `${id}, ${task}`);
      if (read.cut) assert.match(read.text, /\S \.\.\.$/, `${id}, ${task}`);
      else assert.equal(read.text, said);
      cuts[kind][Number(read.cut)] += 1;
    }
  }
  for (const counts of Object.values(cuts)) assert.ok(counts.every((tasks) => tasks > 50), JSON.stringify(cuts));
});

/** What a published run left about every one of its tasks: whether it finished, and whether it was tried again where the record says it. */
async function tasksOf({ short_id: id, meta }) {
  if (locals.has(id)) return locals.get(id).whole.task_results;
  if (id === 'exp035') return JSON.parse(await text(EXP035_OUTCOMES));
  const lines = (await text('batch-runner', 'results', meta.experiment_id, 'report', 'report.md')).split('\n');
  return lines.map((line) => /^\| \d+ \| `([0-9a-f]{8})[^|]*\|.*\| \S+ (success|error|qa_failed) \| ([^|]+) \|/.exec(line)).filter(Boolean).map(([, task, status, retry]) => ({ task_id: task, status, retried: retry.trim() === 'Yes' }));
}

test('the page of a run and the page of the errors count the same tasks as tried again, finished then and not finished', async () => {
  assert.deepEqual(errors.runs.map(({ run }) => run).sort(), reports.map(({ short_id: id }) => id).sort());
  const denied = [];
  for (const { run: id, failed, own, again } of errors.runs) {
    const file = await data('runs', `${id}.json`);
    const { report } = file;
    // The figure at the top of the page.
    assert.deepEqual(file.again && [file.again.tasks, file.again.finished], again && [again.tasks, again.finished], id);
    // The squares and the list below it, which the page counts from the rows of the report.
    const tasks = await tasksOf(report);
    assert.equal(tasks.length, report.summary.total_tasks, id);
    const second = new Set(file.again?.which);
    const rows = rowsOfRun(tasks.map((row) => ({ occupation: 'a job', sector: 'a sector', files_count: 0, ...row })), null, second, reasonOf);
    const count = (outcome) => rows.filter((row) => row.outcome === outcome).length;
    assert.equal(count('lost'), failed.length, `${id}: not finished`);
    assert.equal(count('again'), (again?.finished ?? 0) + (again?.tasks ? own : 0), `${id}: finished after another try`);
    assert.equal(tasks.filter((row) => row.retried || second.has(row.task_id.slice(0, 8))).length, again?.tasks ?? 0, `${id}: tried again`);
    if (Object.values(report.narrative ?? {}).some((words) => typeof words === 'string' && deniesSecondTries(words)) && again?.tasks) denied.push(id);
  }
  // The AI that wrote about this run did not see its second tries. The page corrects it in one line.
  assert.deepEqual(denied, ['exp034']);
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
  // With no-break spaces, so that no line ends between "3 min 15" and "s".
  assert.deepEqual([850, 8200, 45_000, 482_000, 126_060_000, 3_600_000].map(inTime), ['0.8 s', '8.2 s', '45 s', '8 min 2 s', '35 h 1 min', '1 h'].map((time) => time.replaceAll(' ', '\u00a0')));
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
  const { runs: list } = await data('runs.json');
  const settings = new Map((await data('prompt-architecture.json')).experiments.map(({ exp_id: experiment, description }) => [experiment, description?.trim() || null]));
  const names = (await readdir(join(ROOT, 'public', 'generated', 'runs'))).map((name) => name.replace(/\.json$/, ''));
  for (const { short_id: id, meta } of reports) {
    assert.ok(names.includes(id), id);
    assert.equal((await data('runs', `${id}.json`)).about, settings.get(meta.experiment_id) ?? null, `${id}: the words of its own settings file`);
  }
  const only = names.filter((name) => !reports.some(({ short_id: id }) => id === name));
  assert.ok(only.includes('exp060'));
  for (const id of only) {
    const file = await data('runs', `${id}.json`);
    const grade = grades.find((row) => row.id === file.scores.grade);
    assert.ok(grade && grade.experiment_id.startsWith(`${id}_`), id);
    assert.deepEqual([file.report, file.grade, file.scores.tasks, file.scores.judged], [null, null, grade.summary.total_tasks, grade.summary.graded_tasks], id);
    const line = list.find(({ run }) => run === id);
    assert.deepEqual(file.went, Object.fromEntries(Object.keys(file.went).map((field) => [field, line[field]])), `${id}: the page says the same as the list`);
    assert.ok(file.went.finished >= file.scores.judged && file.went.finished <= file.scores.tasks, id);
    assert.equal(file.about, settings.get(grade.experiment_id) ?? null, id);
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
