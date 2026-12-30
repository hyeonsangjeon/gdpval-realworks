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
import { buildRuns, differenceOf, readSources, readStageReport, secondsOf } from '../aggregate-runs.mjs';
import { SECTORS } from '../aggregate-results.mjs';
import { loadOfficialFilter } from '../load-official-filter.mjs';
import { composedEntryOfGradeId, filterDashboardExperiments } from '../../src/lib/officialExperimentScope.js';
import { answerKeyNote } from '../../src/lib/scoreBasis.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const text = (path) => readFile(join(ROOT, path), 'utf8');
const json = async (path) => JSON.parse(await text(path));
async function load(path) {
  const { transform } = createRequire(join(ROOT, 'package.json'))('esbuild');
  const { code } = await transform(await text(path), { loader: 'ts', format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}
const { START, addressOf, apart, arrange, averages, bases, besideDots, choiceIn, dayNumber, days, dotDay, ends, failedAtFirst, firstDown, later, modelsOf, monthEnd, monthsIn, mostUnread, panels, placeOf, readRuns, sameBase, shadeMissing, shadeOwn, sideBySide, widest, withoutAnswers } = await load('src/components/runs/readRuns.ts');
const { isHiddenGrade } = await loadOfficialFilter();

const run = (id, more = {}) => ({ run: id, model: 'model-a', from: '2026-03-01', date: '2026-03-01', seconds: 60, runs: null, again: null, tasks: 220, finished: 200, own: 6, sectors: [], page: true, hidden: false, grade: null, judge: null, score: null, counted: null, read: null, different: 'Plain instructions.', ...more });
const ids = (runs) => runs.map(({ run: id }) => id);

test('Node 20 can run every script and every test of the site', async () => {
  // It cannot import a TypeScript file. This check alone may: its workflow has Node 24 and no installed package.
  const alone = ['check-grading-analysis.mjs', '__tests__/grading-analysis-check.test.mjs'];
  const files = (await readdir(join(ROOT, 'scripts'), { recursive: true })).filter((name) => /\.m?js$/.test(name) && !alone.includes(name));
  assert.ok(files.length > 40);
  // esbuild says what a file really imports. Some tests hold the text of a page for the browser, and that one may import what it likes.
  const imports = [];
  const listen = { name: 'listen', setup: (one) => one.onResolve({ filter: /.*/ }, ({ kind, path, importer }) => { if (kind === 'entry-point') return null; imports.push([importer, path]); return { path, external: true }; }) };
  await createRequire(join(ROOT, 'package.json'))('esbuild').build({ entryPoints: files.map((name) => join(ROOT, 'scripts', name)), bundle: true, write: false, outdir: ROOT, format: 'esm', platform: 'node', logLevel: 'silent', plugins: [listen] });
  assert.ok(imports.some(([from, path]) => from.endsWith('aggregate-runs.mjs') && path === './load-official-filter.mjs'));
  assert.deepEqual(imports.filter(([, path]) => /\.tsx?$/.test(path)), [], 'scripts/load-official-filter.mjs shows how to read a TypeScript file');
});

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
  assert.equal(days({ from: '2026-12-24', date: '2027-01-04' }), '24 Dec 2026 to 4 Jan 2027');
  assert.equal(dotDay({ date: '2026-12-07' }), '7\u00a0Dec\u00a02026');
  assert.throws(() => readRuns({ schema: 'other' }), /form/);
  assert.throws(() => readRuns({ schema: 'runs-v1', all: 220, sectors: ['a'], runs: [] }), /missing/);
  assert.equal(secondsOf('2100m 36s'), 126036);
  assert.deepEqual([secondsOf('N/A'), secondsOf(null)], [null, null], 'a run without a time has none');
  const report = '| Date | 2026-01-01 |\n| Duration | 2m 5s |\n| Total Tasks | 3 |\n| Errors | 1 |\n| 1 | `0353ee0c…` | Information | A job | ❌ error | - | 0 | - | 5ms |\n| 2 | `02aa1805…` | Information | A job | ✅ success | - | 1 | - | 9ms |';
  assert.deepEqual(readStageReport(report), { date: '2026-01-01', seconds: 125, tasks: 3, failed: ['0353ee0c'] });
  assert.equal(readStageReport(report.replace('Errors | 1', 'Errors | 2')).failed, null, 'its listing does not fit its count');
  assert.equal(readStageReport('| Date | 2026-01-01 |'), null);
});

test('inside a stretch of the axis every day is as wide as the next one', () => {
  const axis = panels([['2026-02-24', '2026-04-10'], ['2026-04-21', '2026-12-31']], [0.4, 0.6], 30, 530, 10, 6);
  assert.deepEqual([axis[0].x, axis[0].width, axis[1].x], [30, 196, 236]);
  assert.equal(axis[1].x + axis[1].width, 530);
  const day = (date) => placeOf(date, axis);
  assert.ok(Math.abs((day('2026-03-02') - day('2026-03-01')) - (day('2026-04-02') - day('2026-04-01'))) < 1e-9);
  assert.deepEqual([day('2026-02-24'), day('2026-04-10'), day('2026-12-31')], [36, 220, 524], 'with room for a dot at both ends');
  assert.deepEqual(['2026-01-01', '2026-04-12', '2026-04-19', '2027-02-01'].map(day), [36, 220, 242, 524], 'a day outside stands at the nearest end');
  assert.deepEqual([later('2026-12-30', 3), later('2026-03-01', -1)], ['2027-01-02', '2026-02-28']);
  assert.deepEqual(['2026-12-24', '2027-02-01'].map(monthEnd), ['2026-12-31', '2027-02-28']);
  assert.deepEqual(monthsIn(axis[0]), ['2026-03-01', '2026-04-01']);
  assert.deepEqual(monthsIn({ from: dayNumber('2026-11-15'), to: dayNumber('2027-01-03') }), ['2026-12-01', '2027-01-01']);
});

test('dots do not cover each other and keep their value', () => {
  const clear = (moved) => { for (const [at, one] of moved.entries()) for (const two of moved.slice(at + 1)) assert.ok(Math.hypot(one.x - two.x, one.y - two.y) >= one.r + two.r); };
  const row = [{ x: 10, y: 50, r: 5 }, { x: 11, y: 50, r: 5 }, { x: 12, y: 52, r: 9 }, { x: 80, y: 50, r: 5 }];
  const upright = apart(row);
  clear(upright);
  assert.deepEqual(upright.map(({ x }) => x), [10, 11, 12, 80]);
  assert.deepEqual([upright[0], upright[3]], [row[0], row[3]], 'the first and the one alone stay');

  const axis = panels([['2026-01-01', '2026-01-31'], ['2026-02-01', '2026-02-28']], [0.5, 0.5], 0, 210, 10);
  const places = (dots) => { const moved = sideBySide(dots, axis); clear(moved); assert.deepEqual(moved.map(({ y, r }) => [y, r]), dots.map(({ y, r }) => [y, r])); return moved.map(({ x }) => Number(x.toFixed(1))); };
  assert.deepEqual(places([{ x: 20, y: 50, r: 5 }, { x: 50, y: 50, r: 5 }, { x: 50, y: 50, r: 5 }]), [20, 44.5, 55.5], 'two of the same day move the same way to both sides, and one alone stays');
  assert.deepEqual(places([{ x: 99, y: 50, r: 5 }, { x: 99, y: 50, r: 5 }, { x: 111, y: 50, r: 5 }]), [84, 95, 115], 'inside the frame of its stretch');
  // The second stands on a third one of the same day, and must not push it past the first.
  const crowd = Array.from({ length: 12 }, (_, at) => ({ x: 40 + at * 2, y: 40 + (at * 7) % 13, r: 4 + (at % 3) }));
  const order = places(crowd);
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'no run stands left of an earlier one');
});

test('the words of a dot keep off other dots and other words, and the latest run always has its words', () => {
  const size = { width: 40, height: 20 };
  const frame = { left: 0, top: 0, width: 200, height: 100 };
  const dot = { x: 100, y: 50, r: 5 };
  const words = (one, more = {}) => ({ dot: one, ...size, frame, ...more });
  assert.deepEqual(besideDots([words(dot)], [dot]), [{ left: 80, top: 58, ...size }]);
  assert.equal(besideDots([words(dot, { above: true })], [dot])[0].top, 22);
  assert.equal(besideDots([words(dot)], [dot, { x: 100, y: 66, r: 5 }])[0].top, 22, 'above, where another dot lies below');
  assert.equal(besideDots([words({ ...dot, x: 5 })], [])[0].left, 0, 'inside the frame');
  const twin = { x: 111, y: 50, r: 5 };
  assert.deepEqual(besideDots([words(dot), words(twin)], [dot, twin]).map(({ left, top }) => [left, top]), [[80, 58], [91, 22]], 'above, where the words of an earlier dot stand below');
  // Later lists put more and more runs close together. The browser test wants no words on other words, so a list must not be able to bring them there.
  let seed = 3;
  const next = (below) => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed / 2147483648) * below; };
  let without = 0;
  for (let list = 0; list < 400; list += 1) {
    const dots = Array.from({ length: 2 + Math.floor(next(9)) }, () => ({ x: 8 + next(184), y: 8 + next(84), r: 3 + next(6) })).sort((a, b) => a.x - b.x);
    const places = besideDots(dots.map((one, at) => words(one, { above: at % 3 === 0 })), dots);
    assert.ok(places.at(-1), 'the latest run has its words');
    without += places.filter((place) => !place).length;
    const drawn = places.filter(Boolean);
    for (const [at, one] of drawn.entries()) {
      assert.ok(one.left >= 0 && one.top >= 0 && one.left + one.width <= 200 && one.top + one.height <= 100);
      for (const two of drawn.slice(at + 1)) assert.ok(one.left + one.width <= two.left || two.left + two.width <= one.left || one.top + one.height <= two.top || two.top + two.height <= one.top, `list ${list}: words on other words`);
    }
  }
  assert.ok(without > 0, 'some of these lists have no room for all words');
});

test('averages leave out a missing score, and a shade stands for the number that is printed', () => {
  const repeat = { runs: ['exp1', 'exp2'], noFile: true, tasks: [{ id: 'a', job: 'A', scores: [90, 100] }, { id: 'b', job: 'B', scores: [10, null] }, { id: 'c', job: 'C', scores: [95, 80] }] };
  assert.deepEqual(averages(repeat), [65, 90]);
  assert.deepEqual(averages(repeat, 'b'), [92.5, 90]);
  assert.equal(widest(repeat).id, 'c');
  assert.deepEqual([bases(repeat), bases(repeat, 'b'), sameBase(repeat)], [[3, 2], [2, 2], false]);
  // An answer that nobody should compare counts in no average, and the scores that are published stay as they are.
  const fair = withoutAnswers(repeat, (id, task) => id === 'exp1' && task === 'a');
  assert.deepEqual([averages(fair), bases(fair), sameBase(fair)], [[52.5, 90], [2, 2], false]);
  assert.equal(repeat.tasks[0].scores[0], 90);
  assert.equal(sameBase({ ...repeat, tasks: [{ scores: [null, null] }, { scores: [1, 2] }] }), true);
  assert.deepEqual([0, 0.04, 0.05, 0.08, 0.12, 0.16, 0.2, 0.3, 0.4, 0.5, 1].map(shadeMissing), [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  assert.deepEqual([3, 4.9, 5, 5.4, 5.5, 6, 6.4, 6.5, 6.9, 7, 9].map(shadeOwn), [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5]);
  const [low, high] = ends([run('b', { finished: 5 }), run('a', { finished: 5 }), run('c', { finished: 9 })], (one) => one.finished);
  assert.deepEqual([low.run, high.run], ['a', 'c']);
  assert.equal(ends([], (one) => one.finished), null);
  assert.equal(failedAtFirst({ tasks: 220, finished: 212, again: ['exp1', 12, 12] }), 20);
  const zeros = (...counts) => mostUnread(counts.map((count, at) => run(`exp${at}`, { score: 50, counted: 100, read: 100 - count })))?.run ?? null;
  assert.deepEqual([zeros(1, 23, 1), zeros(2, 2), zeros(0, 0), zeros()], ['exp1', null, null, null], 'a run is named only where it has more of the zeros than all others together');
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

test('finished is counted from the errors, and exp025 and exp026 stored another number', (t) => {
  const others = [];
  for (const { short_id: id, summary, error_tasks: errors, meta } of index.reports) {
    const row = find(id);
    assert.deepEqual([row.tasks, row.finished, row.own, row.model], [summary.total_tasks, summary.total_tasks - errors.length, summary.avg_qa_score, meta.model], id);
    if (!row.hidden && summary.success_count !== row.finished) others.push(id);
  }
  assert.deepEqual(others.filter((id) => id <= 'exp063').sort(), ['exp025', 'exp026'], 'the page names the runs that stored another count');
  for (const id of others.filter((one) => one > 'exp063')) t.diagnostic(`${id} stored another count of finished tasks than its errors give, and RunList.tsx names only exp025 and exp026`);
});

test('a new run with gaps in its records does not stop the build, and two sources that contradict each other do', async (t) => {
  const warned = [];
  t.mock.method(console, 'warn', (text) => warned.push(text));
  const said = (part) => warned.some((text) => text.includes(part));
  const real = await readSources();
  const pattern = real.grades.find(({ id }) => id === find('exp063').grade);
  const id = 'exp9001_made_up';
  const judged = (change = {}) => ({ ...structuredClone(pattern), id, experiment_id: id, ...change });
  const build = (change) => { warned.length = 0; return buildRuns({ ...real, ...change }).runs.find((one) => one.run === 'exp9001'); };
  const withGrade = (grade, more) => build({ grades: [...real.grades, grade], ...more });
  const record = real.records[pattern.experiment_id];
  const withRecord = (change, grade = judged()) => withGrade(grade, { records: { ...real.records, [id]: { ...record, ...change } }, lines: { ...real.lines, exp9001: { different: 'A line.' } } });

  // Judged on the day it was published, with no record of its own and no line.
  const bare = withGrade(judged({ graded_at: '2027-01-05T10:00:00Z' }), { setups: { exp9001: 'Command-line tool \u2014 a new trial' } });
  assert.deepEqual([bare.from, bare.date, bare.dayOfJudging, bare.seconds, bare.finished, bare.score.toFixed(2)], ['2027-01-05', '2027-01-05', true, null, find('exp063').finished, pattern.summary.avg_score_pct.toFixed(2)]);
  assert.equal(bare.different, 'Recorded set-up: Command-line tool, a new trial.');
  assert.ok(said('exp9001: no record says when it ran') && said('exp9001 has no line'));
  assert.equal(withGrade(judged()).different, '6 tasks with gpt-5.6-sol.');
  const stated = withRecord({ seconds: null });
  assert.deepEqual([stated.date, 'dayOfJudging' in stated, stated.seconds, stated.different], [find('exp063').date, false, null, 'A line.']);
  // A finished task can leave its answer without a file. The record says which tasks failed, and only without its listing the files do.
  const bareAnswers = judged({ tasks: pattern.tasks.map((task) => ({ ...task, outcome: 'no_deliverable', reached_judge: false })) });
  assert.equal(withRecord({}, bareAnswers).finished, 6 - record.failed.length);
  assert.equal(withRecord({ failed: null }, bareAnswers).finished, 0);
  assert.ok(said('exp9001: its record does not list as many errors as it counts'));
  // Judged without any score.
  const empty = withGrade(judged({ tasks: pattern.tasks.map((task) => ({ ...task, avg_score: null, pct_exact: null })), summary: { ...pattern.summary, avg_score_pct: null, graded_tasks: 0 } }));
  assert.deepEqual([empty.score, empty.counted, empty.read, empty.grade], [null, null, null, id]);
  // Judged twice: the first grade stays, as on the page of a run.
  const second = { ...judged({ experiment_id: pattern.experiment_id }), judge_model: 'another-judge' };
  assert.equal(buildRuns({ ...real, grades: [...real.grades, second] }).runs.find((one) => one.run === 'exp063').grade, pattern.id);
  // A page without a time.
  const reports = real.index.reports.map((report) => (report.short_id === 'exp035' ? { ...report, meta: { ...report.meta, duration: 'N/A' } } : report));
  assert.equal(buildRuns({ ...real, index: { ...real.index, reports } }).runs.find((one) => one.run === 'exp035').seconds, null);

  assert.throws(() => withGrade(judged({ summary: { ...pattern.summary, avg_score_pct: 12 } })), /the rows give .* the grade says 12/);
  assert.throws(() => withRecord({ tasks: 7 }), /6 tasks in its grade, and its record says 7/);
  assert.throws(() => withRecord({ failed: pattern.tasks.map(({ task_id: task }) => task.slice(0, 8)) }), /with an error, and the judge read an answer to it/);
  assert.throws(() => buildRuns({ ...real, index: { ...real.index, reports: real.index.reports.map((report) => ({ ...report, summary: { ...report.summary, error_count: 219 } })) } }), /the report says 219/);
});

test('a run without a line gets one sentence, for its row and for its page', (t) => {
  const warned = [];
  t.mock.method(console, 'warn', (said) => warned.push(said));
  const of = (from, { tasks = 25, id = 'exp901' } = {}) => differenceOf({ run: id, tasks, model: 'model-a' }, from);
  assert.equal(of({ line: { different: 'A line.' }, owner: 'exp042_sol_full220', setup: 'Sound first' }), 'A line.');
  assert.equal(of({ owner: 'exp042_sol_full220', setup: 'Sound first' }), 'One of the runs that exp042 was put together from.');
  assert.equal(warned.length, 0, 'a part needs no line');
  assert.equal(of({ setup: 'Command-line tool \u2014 network on' }), 'Recorded set-up: Command-line tool, network on.');
  // What the rules of the site do not allow is not shown: the record was not written for a reader.
  for (const setup of [undefined, '  ', 'Best run yet!', '\uC124\uC815']) assert.equal(of({ setup }), '25 tasks with model-a.');
  assert.equal(of({}, { tasks: 1 }), '1 task with model-a.');
  assert.equal(warned.length, 6);
  assert.match(warned[0], /exp901 has no line in src\/data\/runDifferences\.json, so the site says: Recorded set-up/);
});

test('the average of a sector is worked out from its tasks, so the page does not round it twice', async () => {
  const sectorOf = new Map((await readSources()).tasks.map(({ id, sector }) => [id, sector]));
  let twice = 0;
  for (const { short_id: id, task_qa: own, sector_breakdown: sectors } of index.reports) {
    const row = find(id);
    if (!own || !Object.keys(own).length || !row.sectors.length) continue;
    for (const { sector, avg_qa_score: rounded } of sectors) {
      const scores = Object.entries(own).filter(([task]) => sectorOf.get(task.slice(0, 8)) === SECTORS[sector]).map(([, score]) => score);
      if (!scores.length) continue;
      const exact = scores.reduce((sum, score) => sum + score, 0) / scores.length;
      const shown = row.sectors[file.sectors.indexOf(SECTORS[sector])][2];
      assert.ok(Math.abs(shown - exact) < 1e-9, `${id}, ${sector}: the list has ${shown}, and the average of its tasks is ${exact}`);
      assert.ok(Math.abs(exact - rounded) < 0.0051, `${id}, ${sector}: the report says ${rounded}`);
      if (exact.toFixed(1) !== rounded.toFixed(1)) twice += 1;
    }
  }
  assert.ok(twice > 0, 'at least one average was wrong when it was rounded twice');
});

test('a judged run shows the published average and its base', () => {
  const judged = open.filter(({ score }) => score !== null);
  const twice = [];
  for (const one of file.runs.filter(({ score }) => score !== null)) {
    const grade = grades.find(({ id }) => id === one.grade);
    assert.deepEqual([one.counted, one.tasks, one.judge, one.model], [grade.summary.graded_tasks, grade.tasks.length, grade.judge_model, grade.inference_model], one.run);
    // The average before it was rounded to two digits, so that one digit of it is the same here and on the page of the grading.
    const scores = grade.tasks.filter((task) => !task.error && typeof task.avg_score === 'number').map((task) => task.pct_exact ?? task.avg_score * 100);
    const exact = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    assert.ok(Math.abs(one.score - exact) < 0.0001, `${one.run}: the list has ${one.score}, and the average of its tasks is ${exact}`);
    assert.ok(Math.abs(one.score - grade.summary.avg_score_pct) < 0.011, `${one.run}: the grade says ${grade.summary.avg_score_pct}`);
    if (one.score.toFixed(1) !== grade.summary.avg_score_pct.toFixed(1)) twice.push(one.run);
    assert.ok(one.read <= one.counted, one.run);
  }
  assert.ok(twice.length > 0, 'at least one average was wrong when it was rounded twice');
  const zeros = judged.map((one) => [one.run, one.counted - one.read]).sort((a, b) => b[1] - a[1]);
  assert.equal(zeros[0][0], 'exp003');
  assert.ok(judged.some(({ judge, model }) => judge === model), 'the page says that the judge marked its own runs');
});

test('what was different is said in plain words, and it names runs that exist', (t) => {
  // A new run comes before somebody has written its line. It must not hold up the page, so this is only said.
  for (const one of open) if (!lines[one.run]) t.diagnostic(`${one.run} has no line in src/data/runDifferences.json, so the page says: ${one.different}`);
  for (const [id, { different }] of Object.entries(lines)) {
    assert.ok(yamls.has(id) || find(id), id);
    assert.match(different, /^.{20,190}\.$/, id);
    assert.doesNotMatch(different, /[\u2013\u2014!\uAC00-\uD7AF\u3130-\u318F]|\+|pass rate|denominator|self-qa/i, id);
    for (const [other] of different.matchAll(/exp\d+[a-z]*/g)) assert.ok(yamls.has(other) || find(other), `${id} names ${other}`);
  }
});

test('every run that the list names has a page, because its name is a link', async () => {
  const pages = new Set((await readdir(join(ROOT, 'public/generated/runs'))).map((name) => name.replace('.json', '')));
  for (const { run: id, different, again, page } of file.runs) {
    const named = [...`${different} ${again?.[0] ?? ''}`.matchAll(/exp\d+[a-z]*/g)].map(([one]) => one);
    for (const one of page ? [id, ...named] : named) assert.ok(pages.has(one), `${id} names ${one}, which has no page`);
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
    if (lines[id]) assert.ok(lines[id].different.includes(`${counts.slice(0, -1).join(', ')} and ${counts.at(-1)} tasks`), id);
    const again = meta.parts.filter(({ role }) => role === 'retry').map((part) => [shortId(part.experiment_id), part.task_count, part.success_count]);
    // The list has room for one such run, and names none where there are more.
    assert.deepEqual(find(id).again, again.length === 1 ? again[0] : null, id);
    if (again.length > 1) continue;
    const failed = meta.parts.filter(({ role }) => role === 'first_attempt').reduce((sum, part) => sum + part.task_count - part.success_count, 0);
    assert.equal(failedAtFirst(find(id)), failed, `${id}: how many tasks had failed at first`);
  }
});

test('the sentences say what the settings of the runs say', async () => {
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
  // The question for a confidence number stood in the settings until exp007 and since exp008 in the instructions that every such run gets.
  const { experiments } = await json('public/generated/prompt-architecture.json');
  const asked = (id) => /confidence/i.test(yamls.get(id)) || experiments.some((one) => one.short_id === id && JSON.stringify(one.prompt_architecture).includes('CONFIDENCE'));
  assert.deepEqual(['exp004', 'exp007', 'exp008', 'exp009', 'exp010', 'exp011'].map(asked), [true, true, true, true, false, true]);
  const said = Object.keys(lines).filter((id) => /not asked for a confidence number/.test(lines[id].different));
  assert.deepEqual(said, ['exp010']);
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

test('until July the models wrote programs, and since September they work with the command-line tool', (t) => {
  for (const { run: id, date } of full) {
    // The page was written on 30 December 2026. A later run with another tool is a reason to write its sentence again, not to stop it.
    if (date > '2026-12-30') { if (!/^\s*mode: "codex_foundry"/m.test(yamls.get(id) ?? '')) t.diagnostic(`${id}: is it a run with the command-line tool, as FinishedByDate.tsx says of every full run since September?`); continue; }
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
  for (const [at, id] of runs.entries()) {
    const grade = grades.find((one) => one.id === find(id).grade);
    for (const task of tasks) {
      const row = grade.tasks.find((one) => one.task_id.startsWith(task.id));
      const score = row.error || row.avg_score === null ? null : row.pct_exact ?? row.avg_score * 100;
      assert.equal(task.scores[at], score === null ? null : Number(score.toFixed(2)), `${id}: ${task.id}`);
      if (score === null && file.repeat.noFile) assert.equal(row.outcome, 'no_deliverable', 'the card says that such a run left no file');
    }
    assert.ok(Math.abs(averages(file.repeat)[at] - find(id).score) < 0.02, id);
  }
  // The card leaves out the one answer that holds content of the answer key, and the record of the search gives the same average.
  const marked = new Map(runs.map((id) => [id, answerKeyNote(find(id).grade.split('__')[0])?.tasks ?? []]));
  const fair = withoutAnswers(file.repeat, (id, task) => marked.get(id).includes(task));
  const jumpy = widest(fair);
  const at036 = runs.indexOf('exp036');
  assert.deepEqual([averages(file.repeat)[at036].toFixed(2), bases(file.repeat)[at036], averages(fair)[at036].toFixed(2), bases(fair)[at036]], ['90.83', 4, '89.73', 3]);
  assert.match(answerKeyNote(find('exp036').grade.split('__')[0]).text, /89\.73/);
  // The numbers of the card as they were on 30 December 2026. More runs over these tasks change them, and the card with them.
  const known = runs.map((id, at) => [id, at]).filter(([id]) => ['exp036', 'exp043', 'exp044', 'exp045', 'exp046'].includes(id)).map(([, at]) => at);
  const range = (values) => { const some = known.map((at) => values[at]); return [Math.min(...some), Math.max(...some)].map((value) => value.toFixed(1)); };
  if (runs.length === 6) assert.deepEqual([range(averages(fair)), range(averages(fair, jumpy.id)), bases(fair)], [['70.8', '92.3'], ['89.7', '91.8'], runs.map((id) => (id === 'exp036' ? 3 : 4))]);
});
