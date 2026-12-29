/**
 * The page with every run: how the list is asked, sorted and drawn, checked on small
 * made-up runs, and then what it says about the real runs, checked against the
 * reports, the published grades and the files that describe each run.
 */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildRuns, readSources, readStageReport, secondsOf } from '../aggregate-runs.mjs';
import { composedEntryOfGradeId, filterDashboardExperiments } from '../../src/lib/officialExperimentScope.js';
import { isHiddenGrade } from '../../src/lib/officialFilter.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const text = (path) => readFile(join(ROOT, path), 'utf8');
const json = async (path) => JSON.parse(await text(path));
async function load(path) {
  const { transform } = createRequire(join(ROOT, 'package.json'))('esbuild');
  const { code } = await transform(await text(path), { loader: 'ts', format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}
const { START, addressOf, apart, arrange, averages, besideDot, choiceIn, dayNumber, days, ends, firstDown, lastDay, modelsOf, monthEnd, monthsIn, panels, placeOf, readRuns, shadeMissing, shadeOwn, widest } = await load('src/components/runs/readRuns.ts');

const run = (id, more = {}) => ({ run: id, model: 'model-a', from: '2026-03-01', date: '2026-03-01', seconds: 60, runs: null, again: null, tasks: 220, finished: 200, own: 6, sectors: [], page: true, hidden: false, grade: null, judge: null, score: null, counted: null, read: null, different: 'Plain instructions.', ...more });
const ids = (runs) => runs.map(({ run: id }) => id);

test('what a reader asks for stands in the address, and only what is not the default', () => {
  const start = new URLSearchParams('tab=runs&debug=1');
  assert.deepEqual(choiceIn(start), START);
  assert.equal(addressOf(start, START).toString(), 'tab=runs&debug=1');
  const asked = { sort: 'score', down: true, model: 'gpt-5.4', judged: true, full: true, words: 'sound files' };
  const address = addressOf(start, asked);
  assert.equal(address.toString(), 'tab=runs&debug=1&model=gpt-5.4&judged=1&full=1&sort=-score&q=sound+files');
  assert.deepEqual(choiceIn(address), asked);
  assert.equal(addressOf(address, START).toString(), 'tab=runs&debug=1');
  assert.deepEqual(choiceIn(new URLSearchParams('sort=date')), { ...START, down: false });
  assert.deepEqual(choiceIn(new URLSearchParams('sort=nonsense')), START);
  assert.deepEqual(['model', 'date', 'score'].map(firstDown), [false, true, true]);
});

test('the list sorts both ways, and a run without the value is last both ways', () => {
  const runs = [
    run('exp1', { score: 50, seconds: null, date: '2026-03-01' }),
    run('exp2', { score: null, date: '2026-05-01', model: 'model-b' }),
    run('exp3', { score: 80, tasks: 5, finished: 5, date: '2026-04-01' }),
    run('exp4', { score: null, date: '2026-06-01', own: null, different: 'It heard the sound files.' }),
  ];
  const by = (choice) => ids(arrange(runs, { ...START, ...choice }, 220));
  assert.deepEqual(by({}), ['exp4', 'exp2', 'exp3', 'exp1']);
  assert.deepEqual(by({ down: false }), ['exp1', 'exp3', 'exp2', 'exp4']);
  assert.deepEqual(by({ sort: 'score', down: true }), ['exp3', 'exp1', 'exp4', 'exp2']);
  assert.deepEqual(by({ sort: 'score', down: false }), ['exp1', 'exp3', 'exp4', 'exp2']);
  assert.deepEqual(by({ sort: 'time', down: true }).at(-1), 'exp1');
  assert.deepEqual(by({ sort: 'time', down: false }).at(-1), 'exp1');
  assert.deepEqual(by({ sort: 'finished', down: true })[0], 'exp3', 'by the part of its own tasks, not by the count');
  assert.deepEqual(by({ sort: 'model', down: false }), ['exp4', 'exp3', 'exp1', 'exp2']);
  assert.deepEqual(by({ judged: true }), ['exp3', 'exp1']);
  assert.deepEqual(by({ full: true }), ['exp4', 'exp2', 'exp1']);
  assert.deepEqual(by({ model: 'model-b' }), ['exp2']);
  assert.deepEqual(by({ words: ' SOUND  exp4 ' }), ['exp4']);
  assert.deepEqual(by({ words: '1 may' }), ['exp2']);
});

test('dates are said once, and a file of another form is refused', () => {
  assert.equal(days({ from: '2026-02-26', date: '2026-02-26' }), '26 Feb 2026');
  assert.equal(days({ from: '2026-12-05', date: '2026-12-07' }), '5 to 7 Dec 2026');
  assert.equal(days({ from: '2026-11-30', date: '2026-12-02' }), '30 Nov to 2 Dec 2026');
  assert.equal(lastDay({ date: '2026-12-07' }), '7\u00a0Dec\u00a02026');
  assert.throws(() => readRuns({ schema: 'other' }), /form/);
  assert.throws(() => readRuns({ schema: 'runs-v1', all: 220, sectors: ['a'], runs: [] }), /missing/);
  assert.equal(secondsOf('2100m 36s'), 126036);
  assert.throws(() => secondsOf('soon'));
  assert.throws(() => readStageReport('| Date | 2026-01-01 |'));
});

test('inside a stretch of the axis every day is as wide as the next one', () => {
  const axis = panels([['2026-02-24', '2026-04-10'], ['2026-05-01', '2026-12-31']], [0.4, 0.6], 30, 530, 10);
  assert.deepEqual([axis[0].x, axis[0].width, axis[1].x], [30, 196, 236]);
  assert.equal(axis[1].x + axis[1].width, 530);
  const day = (date) => placeOf(date, axis);
  assert.ok(Math.abs((day('2026-03-02') - day('2026-03-01')) - (day('2026-04-02') - day('2026-04-01'))) < 1e-9);
  assert.equal(day('2026-02-24'), 30);
  assert.throws(() => day('2026-04-20'), /no place/);
  assert.deepEqual(['2026-12-24', '2027-02-01'].map(monthEnd), ['2026-12-31', '2027-02-28']);
  assert.deepEqual(monthsIn(axis[0]), ['2026-03-01', '2026-04-01']);
  assert.deepEqual(monthsIn({ from: dayNumber('2026-11-15'), to: dayNumber('2027-01-03') }), ['2026-12-01', '2027-01-01']);
});

test('dots do not cover each other and keep their value, and words keep off dots and other words', () => {
  const dots = [{ x: 10, y: 50, r: 5 }, { x: 11, y: 50, r: 5 }, { x: 12, y: 52, r: 9 }, { x: 80, y: 50, r: 5 }];
  for (const upright of [false, true]) {
    const moved = apart(dots, upright);
    moved.forEach((dot, index) => assert.equal(upright ? dot.x : dot.y, upright ? dots[index].x : dots[index].y));
    for (const [at, one] of moved.entries()) for (const two of moved.slice(at + 1)) assert.ok(Math.hypot(one.x - two.x, one.y - two.y) >= one.r + two.r);
    assert.deepEqual([moved[2], moved[3]], [dots[2], dots[3]], 'the largest and the one alone stay');
  }
  const frame = { left: 0, top: 0, width: 200, height: 100 };
  const dot = { x: 100, y: 50, r: 5 };
  const size = { width: 40, height: 20 };
  assert.deepEqual(besideDot(dot, size, [dot], [], frame), { left: 80, top: 58, ...size });
  assert.equal(besideDot(dot, size, [dot, { x: 100, y: 66, r: 5 }], [], frame).top, 22, 'above, where another dot lies below');
  assert.equal(besideDot(dot, size, [dot, { x: 100, y: 66, r: 5 }], [{ left: 70, top: 20, width: 60, height: 20 }], frame).left, 108, 'right of it, where words stand above');
  assert.equal(besideDot({ ...dot, x: 5 }, size, [], [], frame).left, 0, 'inside the frame');
});

test('averages leave out a missing score, and a shade stands for the number that is printed', () => {
  const repeat = { runs: ['exp1', 'exp2'], tasks: [{ id: 'a', job: 'A', scores: [90, 100] }, { id: 'b', job: 'B', scores: [10, null] }, { id: 'c', job: 'C', scores: [95, 80] }] };
  assert.deepEqual(averages(repeat), [65, 90]);
  assert.deepEqual(averages(repeat, 'b'), [92.5, 90]);
  assert.equal(widest(repeat).id, 'c');
  assert.deepEqual([0, 0.04, 0.05, 0.08, 0.12, 0.16, 0.2, 0.3, 0.4, 0.5, 1].map(shadeMissing), [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  assert.deepEqual([3, 4.9, 5, 5.4, 5.5, 6, 6.4, 6.5, 6.9, 7, 9].map(shadeOwn), [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5]);
  const [low, high] = ends([run('b', { finished: 5 }), run('a', { finished: 5 }), run('c', { finished: 9 })], (one) => one.finished);
  assert.deepEqual([low.run, high.run], ['a', 'c']);
  assert.deepEqual(modelsOf([run('x', { from: '2026-05-01', model: 'late' }), run('y', { model: 'early' })]), ['early', 'late']);
});

// From here on: the real runs.
const file = await json('public/generated/runs.json');
const index = await json('public/generated/reports-index.json');
const grades = await json('public/generated/grades-index.json');
const lines = await json('src/data/runDifferences.json');
const open = file.runs.filter(({ hidden }) => !hidden);
const full = open.filter(({ tasks }) => tasks === file.all);
const find = (id) => file.runs.find((one) => one.run === id);
const shortId = (id) => /^exp\d+[a-z]*/.exec(id)[0];
const EXPERIMENTS = 'batch-runner/experiments';
const yamls = new Map();
for (const name of (await readdir(join(ROOT, EXPERIMENTS))).filter((one) => /^exp\d+[a-z]*_.*\.yaml$/.test(one))) yamls.set(shortId(name), await text(`${EXPERIMENTS}/${name}`));

test('the built file is what the sources give, and names every public run once', async () => {
  assert.deepEqual(file, JSON.parse(JSON.stringify(buildRuns(await readSources()))));
  assert.equal(file.generated, index._generated);
  const reports = filterDashboardExperiments(index.cross_experiment.experiments).map(({ short_id: id }) => id);
  const judged = grades.filter((grade) => !isHiddenGrade(grade)).map((grade) => shortId(grade.experiment_id));
  assert.deepEqual(ids(open).sort(), [...new Set([...reports, ...judged])].sort());
  // Only `?debug=1` lists the others: hidden reports, and the runs that a composed one was put together from.
  for (const one of file.runs.filter(({ hidden }) => hidden)) assert.ok(one.page ? !reports.includes(one.run) : composedEntryOfGradeId(one.grade), one.run);
});

test('finished is counted from the errors, and only exp025 and exp026 stored another number', () => {
  const others = [];
  for (const { short_id: id, summary, error_tasks: errors, meta } of index.reports) {
    const row = find(id);
    assert.deepEqual([row.tasks, row.finished, row.own, row.model], [summary.total_tasks, summary.total_tasks - errors.length, summary.avg_qa_score, meta.model], id);
    if (!row.hidden && summary.success_count !== row.finished) others.push(id);
  }
  assert.deepEqual(others.sort(), ['exp025', 'exp026'], 'the page names the runs that stored another count');
});

test('a judged run shows the published average and its base', () => {
  const judged = open.filter(({ score }) => score !== null);
  for (const one of judged) {
    const grade = grades.find(({ id }) => id === one.grade);
    assert.deepEqual([one.score, one.counted, one.tasks, one.judge, one.model], [grade.summary.avg_score_pct, grade.summary.graded_tasks, grade.tasks.length, grade.judge_model, grade.inference_model], one.run);
    assert.ok(one.read <= one.counted, one.run);
  }
  const zeros = judged.map((one) => [one.run, one.counted - one.read]).sort((a, b) => b[1] - a[1]);
  assert.equal(zeros[0][0], 'exp003');
  assert.ok(zeros[0][1] > zeros.slice(1).reduce((sum, [, count]) => sum + count, 0), 'most of the zeros of tasks that the judge did not read stand in exp003');
  assert.ok(judged.some(({ judge, model }) => judge === model), 'the page says that the judge marked its own runs');
  assert.deepEqual([...new Set(judged.map(({ judge }) => judge))], ['gpt-5.6-sol'], 'the page names one judge');
});

test('the model gave itself no score in the runs since September', () => {
  for (const one of file.runs) if (one.date >= '2026-09-01') assert.equal(one.own, null, one.run);
  for (const one of full) if (one.date < '2026-09-01') assert.notEqual(one.own, null, one.run);
});

test('what was different is said in plain words, and it names runs that exist', () => {
  for (const one of open) assert.ok(lines[one.run], `${one.run} has no line of its own in src/data/runDifferences.json, so the page shows its recorded condition`);
  for (const [id, { different }] of Object.entries(lines)) {
    assert.ok(yamls.has(id) || find(id), id);
    assert.match(different, /^.{20,190}\.$/, id);
    assert.doesNotMatch(different, /[\u2013\u2014!\uAC00-\uD7AF\u3130-\u318F]|\+|pass rate|denominator|self-qa/i, id);
    for (const [other] of different.matchAll(/exp\d+[a-z]*/g)) assert.ok(yamls.has(other) || find(other), `${id} names ${other}`);
  }
});

test('the counts in the sentences are those of the runs', () => {
  const words = { Three: 3, Four: 4, Five: 5, Six: 6, five: 5, three: 3 };
  let checked = 0;
  for (const [id, { different }] of Object.entries(lines)) {
    const row = find(id);
    const said = /^(?:The )?(?:first |last )?(\w+)(?: other)? tasks?\b/.exec(different)?.[1] ?? /on (\d+) tasks/.exec(different)?.[1];
    if (!row || !said || !(words[said] ?? Number(said))) continue;
    checked += 1;
    assert.equal(row.tasks, words[said] ?? Number(said), `${id}: ${different}`);
  }
  assert.ok(checked >= 12, `${checked} sentences checked`);
  for (const { short_id: id, meta } of index.reports.filter((report) => report.meta.publication_plan === 'composed_from_parts')) {
    const counts = meta.parts.filter(({ role }) => role === 'first_attempt').map(({ task_count: count }) => count);
    assert.ok(lines[id].different.includes(`${counts.slice(0, -1).join(', ')} and ${counts.at(-1)} tasks`), id);
    const again = meta.parts.filter(({ role }) => role === 'retry').map((part) => [shortId(part.experiment_id), part.task_count, part.success_count]);
    assert.deepEqual([find(id).again], again, id);
  }
});

test('the sentences say what the settings of the runs say', () => {
  const setting = (id, name) => new RegExp(`^\\s*${name}:\\s*"?([\\w.-]+)"?`, 'm').exec(yamls.get(id))?.[1];
  // One more round for failed tasks, or two, or a longer time for each program.
  assert.deepEqual(['exp004', 'exp005', 'exp006', 'exp007', 'exp008'].map((id) => setting(id, 'resume_max_rounds')), ['2', '1', '1', '1', '2']);
  assert.match(lines.exp005.different, /one more round, not two/);
  assert.match(lines.exp008.different, /two more rounds, not one/);
  assert.equal(setting('exp007', 'timeout'), '720');
  assert.match(yamls.get('exp007'), /timeout: 720.*570/);
  assert.equal(setting('exp010', 'mode'), 'code_interpreter');
  assert.equal(setting('exp012', 'sector'), 'Information');
  assert.equal(setting('exp026', 'mode'), 'sandbox');
  assert.equal(setting('exp035', 'timeout'), '1800', 'up to 30 minutes at a time');
  assert.deepEqual(['exp004', 'exp007', 'exp008'].map((id) => /^\s*.*CONFIDENCE\[/m.test(yamls.get(id)) || /confidence/i.test(yamls.get(id))), [true, true, false]);
  for (const id of ['exp036', 'exp047', 'exp049', 'exp051', 'exp060', 'exp061']) assert.match(yamls.get(id), /reasoning_effort: "max"/, `${id}: told to think as much as it can`);
  for (const id of ['exp054']) assert.match(yamls.get(id), /gpt-audio-1\.5/);
});

test('three groups of runs differ only in a reasoning setting that never reached the model', async () => {
  // Left out: the names of the runs, the setting itself, and over how many jobs on GitHub a run may be spread.
  const bare = (id) => yamls.get(id).split('\n').filter((line) => line.trim() && !/reasoning|ablation|exp0\d\d|baseline|benchmark|relay_max_runs/i.test(line)).map((line) => line.trim()).join('\n');
  for (const [first, ...rest] of [['exp013', 'exp014'], ['exp017', 'exp018', 'exp019', 'exp020'], ['exp021', 'exp022', 'exp023', 'exp024']]) {
    for (const id of rest) {
      assert.ok(bare(id) === bare(first), `${id} and ${first} differ in more than the reasoning setting`);
      assert.ok(lines[id].different.startsWith(`In effect the same as ${first}:`), id);
    }
  }
  assert.match(await text('CHANGELOG.md'), /reasoning setting written into exp013 to exp026 never\s+reached a model/);
});

test('until July the models wrote programs, and since September they work with the command-line tool', () => {
  for (const { run: id, date } of full) {
    const parts = index.reports.find((report) => report.short_id === id).meta.parts?.map((part) => shortId(part.experiment_id)) ?? [id];
    for (const part of parts) assert.equal(/^\s*mode: "codex_foundry"/m.test(yamls.get(part)), date >= '2026-09-10', `${id}: ${part}`);
    assert.ok(date < '2026-08-01' || date >= '2026-09-10', id);
  }
  // "19 runs in six weeks": the first stretch of the chart.
  const spring = full.filter(({ date }) => date <= '2026-04-10');
  const [first, last] = [spring.map(({ date }) => date).sort()[0], spring.map(({ date }) => date).sort().at(-1)];
  assert.ok(dayNumber(last) - dayNumber(first) <= 42);
});

test('the four runs whose own record has no date ran when GitHub kept their files', async () => {
  // GitHub kept each file for 30 days, so the day it was made is 30 days before the day it goes.
  const made = (artifact) => new Date(Date.parse(artifact.expires_at) - 30 * 86_400_000).toISOString().slice(0, 10);
  const { capture_extracts: extracts, evidence, runs } = await json('batch-runner/docs/ghcp_live_records_20261222/manifest.json');
  const { artifacts } = await json('batch-runner/docs/ghcp_live_capture_extracts_20261204/exp043/artifact_digests.json');
  const of = { exp043: artifacts.map(made) };
  for (const one of [...extracts, ...evidence]) if (one.expires_at && runs[one.run_id]?.label.startsWith('exp')) (of[runs[one.run_id].label] ??= []).push(made(one));
  for (const id of ['exp043', 'exp044', 'exp045', 'exp046']) {
    const known = of[id].sort();
    assert.deepEqual([lines[id].from, lines[id].to], [known[0], known.at(-1)], id);
    assert.deepEqual([find(id).from, find(id).date, find(id).seconds], [lines[id].from, lines[id].to, null], id);
  }
});

test('one task moves the average of a small test, and the numbers of the chart say how far', () => {
  const { runs, tasks } = file.repeat;
  const jumpy = widest(file.repeat);
  assert.equal(tasks.length, 5);
  for (const [at, id] of runs.entries()) {
    const grade = grades.find((one) => one.id === find(id).grade);
    for (const task of tasks) {
      const row = grade.tasks.find((one) => one.task_id.startsWith(task.id));
      const score = row.error || row.avg_score === null ? null : row.pct_exact ?? row.avg_score * 100;
      assert.equal(task.scores[at], score === null ? null : Number(score.toFixed(2)), `${id}: ${task.id}`);
      if (score === null) assert.equal(row.outcome, 'no_deliverable', 'the chart says that such a run left no file');
    }
    assert.ok(Math.abs(averages(file.repeat)[at] - find(id).score) < 0.02, id);
  }
  const same = (values) => values.filter((_, at) => find(runs[at]).model === 'gpt-5.6-sol');
  const width = (values) => Math.max(...values) - Math.min(...values);
  assert.ok(width(same(averages(file.repeat))) > 5 * width(same(averages(file.repeat, jumpy.id))), 'one task makes most of the difference');
});
