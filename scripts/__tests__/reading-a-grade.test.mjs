/**
 * How the page of one grading reads its rows: which task counts as judged, what
 * may be compared, how the table sorts, and why a task has no score. The rules are
 * checked on small made-up rows, and then on the published full runs.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { SECTORS as NAMES } from '../aggregate-results.mjs';
import { countsEveryTask, scoreBasisNote } from '../../src/lib/scoreBasis.js';
import { REASONS } from '../../src/lib/whyNotFinished.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const text = (path) => readFile(join(ROOT, path), 'utf8');
async function load(path) {
  const { transform } = createRequire(join(ROOT, 'package.json'))('esbuild');
  const { code } = await transform(await text(path), { loader: 'ts', format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}
const { arrange, bandOf, chanceGap, exactScore, gapOf, headOf, heardBy, lost, lowest, median, ownScores, ranAs, rowsOf, sectorsOf, settle, steps, whole, whyNoScore } = await load('src/components/grade/readGrade.ts');
const { overJudged, routesOverJudged } = await load('src/components/wow/overJudged.ts');
const { readResults } = await load('src/components/results/readResults.ts');
const { modelColour } = await load('src/lib/modelColour.ts');
const { SECTORS } = await load('src/lib/sectorName.ts');

const task = (id, avg_score, more = {}) => ({ task_id: `${id}-1111-2222-3333-444444444444`, avg_score, error: false, reached_judge: true, scores: [avg_score], ...more });
const known = (id, sector, job, scores, states, why = scores.map(() => null)) => ({ id, sector, job, scores, states, why });
const all = { sort: 'score', down: false, sector: '', band: 'all', words: '' };

test('an exact score wins over the one that was snapped to 0 or 1, and an error has none', () => {
  assert.equal(exactScore(task('aaaaaaaa', 1, { pct_exact: 99.4 })), 99.4);
  assert.equal(exactScore(task('aaaaaaaa', 0.5)), 50);
  assert.equal(exactScore(task('aaaaaaaa', 0, { error: true })), null);
  assert.equal(exactScore(task('aaaaaaaa', null)), null);
});

test('a task is compared only where the judge read both answers and neither holds the key', () => {
  const tasks = [task('aaaaaaaa', 0.9), task('bbbbbbbb', 0, { reached_judge: false, outcome: 'format_unmet' }), task('cccccccc', 0.8), task('dddddddd', 0.7), task('eeeeeeee', null, { error: true, outcome: 'no_deliverable' })];
  const about = [
    known('aaaaaaaa', 'Retail', 'Pharmacists', [90, 60], ['judged', 'judged']),
    known('bbbbbbbb', 'Retail', 'Pharmacists', [0, 60], ['zero', 'judged']),
    known('cccccccc', 'Finance', 'Auditors', [80, 0], ['judged', 'zero']),
    known('dddddddd', 'Finance', 'Auditors', [70, 95], ['judged', 'judged']),
    known('eeeeeeee', 'Finance', 'Auditors', [null, 50], ['none', 'judged'], ['Stopped by the content filter', null]),
  ];
  const rows = rowsOf(tasks, about, 0, 1, new Set(['dddddddd']));
  assert.deepEqual(rows.map(({ state }) => state), ['judged', 'zero', 'judged', 'judged', 'none']);
  assert.deepEqual(rows.map(({ other }) => other), [60, null, null, null, null]);
  assert.deepEqual(rows.map(({ marked }) => marked), [false, false, false, true, false]);
  assert.deepEqual(rows.map(gapOf), [30, null, null, null, null]);
  // The record of a full run says more than the row of the grade.
  assert.deepEqual(rows.map(({ why }) => why), [null, 'Our grader found no file of the type that it looked for', null, null, 'Stopped by the content filter']);
  assert.deepEqual(sectorsOf(rows, true), [{ name: 'Retail', tasks: 1, own: 90, other: 60 }]);
  assert.deepEqual(sectorsOf(rows, false), [{ name: 'Retail', tasks: 1, own: 90, other: null }, { name: 'Finance', tasks: 2, own: 75, other: null }]);
  // A run that is not among the full ones: no comparison, and the reason of its own row.
  const alone = rowsOf(tasks, about, -1, null, new Set());
  assert.ok(alone.every(({ other, marked }) => other === null && !marked));
  assert.equal(alone[4].why, whyNoScore('no_deliverable'));
  // A task that the first page does not know keeps its row.
  assert.deepEqual(rowsOf([task('ffffffff', 0.4)], about, -1, null, new Set()).map(({ job, sector, score }) => [job, sector, score]), [[null, null, 40]]);
  // An old row that does not say what became of it is not a 0 without the judge, and an own score of 0 is a score.
  assert.deepEqual(rowsOf([task('gggggggg', 0, { reached_judge: false, outcome: 'unclassified', qa_score: 0 })], [], -1, null, new Set()).map(({ state, own }) => [state, own]), [['judged', 0]]);
});

const row = (id, score, more = {}) => ({ id, job: 'Editors', sector: 'Information', score, state: score === null ? 'none' : 'judged', why: score === null ? 'No file was left' : null, other: null, marked: false, own: null, ...more });

test('the steps, the middle and the reasons count every task once', () => {
  const rows = [row('a', 0), row('b', 9.99), row('c', 10), row('d', 100), row('e', 90), row('f', null), row('g', 0, { state: 'zero', why: "The model's program broke off" }), row('h', null), row('i', 0, { state: 'zero', why: 'No file was left' }), row('j', 50), row('k', null, { why: 'No score was recorded' })];
  assert.deepEqual(steps(rows), [2, 1, 0, 0, 0, 1, 0, 0, 0, 2]);
  assert.equal(median(rows), 30);
  assert.equal(median([row('a', 10), row('b', 20)]), 15);
  assert.equal(median([row('a', null)]), null);
  assert.deepEqual(lost(rows).map(({ why, zero, rows: some }) => [why, zero, some.length]), [['No file was left', false, 2], ['No score was recorded', false, 1], ['No file was left', true, 1], ["The model's program broke off", true, 1]]);
  assert.deepEqual(lowest(rows, 2).map(({ id }) => id), ['a', 'b']);
  assert.deepEqual(rows.map(bandOf), ['low', 'low', 'low', 'high', 'high', 'none', 'none', 'none', 'none', 'middle', 'none']);
  assert.deepEqual(ownScores([row('a', 40, { own: 9 }), row('b', 80, { own: 9 }), row('c', 20, { own: 3 }), row('d', null, { own: 5 })]), [{ own: 9, judged: [40, 80], average: 60 }, { own: 3, judged: [20], average: 20 }]);
});

test('a program that broke off is called the same here as on the errors page', () => {
  assert.equal(whyNoScore('inference_failed'), REASONS.find(({ id }) => id === 'program').name);
});

test('the head of a grading says which run it was, and how much of it finished', () => {
  assert.deepEqual([headOf('gpt-6-astra', 220, true), headOf('gpt-5.6-sol', 5, false), headOf('gpt-5.6-sol', 1, false)], ['How gpt-6-astra was judged', 'gpt-5.6-sol on 5 tasks', 'gpt-5.6-sol on 1 task']);
  const run = { tasks: 5, finished: 4 };
  assert.equal(ranAs(run, '14 Dec 2026', '1 h 3 min'), 'The run of 14 Dec 2026 finished 4 of 5 tasks in 1 h 3 min.');
  assert.equal(ranAs({ ...run, finished: 5 }, '14 Dec 2026', null), 'The run of 14 Dec 2026 finished all 5 tasks.');
  assert.equal(ranAs({ tasks: 1, finished: 1, dayOfJudging: true }, '3 Dec 2026', null), 'The run, judged on 3 Dec 2026, finished its one task.');
});

test('a whole number never says 0 or 100 for a score that is not', () => {
  assert.deepEqual([0, 0.3, 0.5, 47.5, 99.4, 99.6, 100].map(whole), ['0', '0.3', '1', '48', '99', '99.6', '100']);
});

test('the gap that chance allows grows with the spread and shrinks with the tasks', () => {
  const some = (sector, scores, others = []) => scores.map((score, index) => row(`${sector}${index}`, score, { sector, other: others[index] ?? null }));
  // Two sectors of two tasks each, both 10 around their average: a spread of 14.14, and 1.96 times that for the gap of two averages.
  assert.ok(Math.abs(chanceGap([...some('a', [40, 60]), ...some('b', [70, 90])], false) - 1.96 * Math.sqrt(200)) < 1e-9);
  // Between two models on the same tasks only the differences count.
  assert.ok(Math.abs(chanceGap([...some('a', [40, 60], [40, 50]), ...some('b', [70, 90], [70, 80])], true) - 1.96 * Math.sqrt(50 / 2)) < 1e-9);
  assert.equal(chanceGap([row('a', 50)], false), null);
});

test('the shares of the lines count only what the judge read', () => {
  const line = (max_score, model_did_right, more = {}) => ({ max_score, model_did_right, verdict: 'pass', decided_by: 'judge', ...more });
  const wow = { rubric_item_coverage_avg: 0.1, by_sector: { Retail: { n_tasks: 2 } }, rubric_severity_curve: [] };
  const read = { sector: 'Retail', error: null, reached_judge: true, items: [line(1, true), line(5, false), line(-2, true), line(1, null, { score_excluded: true, verdict: 'judge_error' })] };
  const unread = { sector: 'Retail', error: 'no file', reached_judge: false, items: [line(1, false), line(5, false)] };
  const now = overJudged(wow, [read, unread]);
  assert.equal(now.rubric_item_coverage_avg, 2 / 3);
  assert.equal(now.judge_error_rate, 1 / 4);
  assert.deepEqual(now.item_counts, { rubric_items: 3, critical_items: 1, precheck_items: 0, judge_items: 3 });
  assert.deepEqual([now.by_sector.Retail.n_tasks, now.by_sector.Retail.judge_pass_rate], [2, 2 / 3]);
  assert.deepEqual(now.rubric_severity_curve, [{ weight: -2, n_items: 1, pass_rate: 1 }, { weight: 1, n_items: 1, pass_rate: 1 }, { weight: 5, n_items: 1, pass_rate: 0 }]);
  // Worth 4 points or more: 4 itself, and lines that take points away.
  const edge = overJudged(wow, [{ ...read, items: [line(10, true), line(4, true), line(-4, true), line(3, true)] }]);
  assert.equal(edge.item_counts.critical_items, 3);
  assert.deepEqual(edge.rubric_severity_curve.map(({ weight }) => weight), [-4, 3, 4, 10]);
  // An old grading without a word on whether the line was met keeps its published figures.
  assert.equal(overJudged(wow, [{ ...read, items: [line(1, undefined)] }]), wow);
});

test('the table sorts both ways, keeps rows without a value last, and searches every word', () => {
  const rows = [row('c', null), row('b', 50, { job: 'Retail Buyers', sector: 'Retail' }), row('a', 50), row('d', 95, { other: 90 })];
  const ids = (change) => arrange(rows, { ...all, ...change }).map(({ id }) => id).join('');
  assert.equal(ids({}), 'abdc');
  assert.equal(ids({ down: true }), 'dabc');
  assert.equal(ids({ sort: 'gap', down: true }), 'dabc');
  assert.equal(ids({ sort: 'job' }), 'acdb');
  assert.equal(ids({ sector: 'Retail' }), 'b');
  assert.equal(ids({ band: 'none' }), 'c');
  assert.equal(ids({ words: ' BUYERS retail ' }), 'b');
  assert.equal(ids({ words: 'file left' }), 'c');
  assert.equal(ids({ words: 'nobody' }), '');
  assert.equal(ids({ words: 'c' }), 'c', 'the id of a task is searched too');
  assert.equal(arrange([row('0a1b2c3d', 50)], { ...all, words: '0A1B2C3D-1111-2222-3333-444455556666' }).length, 1, 'a whole id finds its task');
});

test('labels on a line never touch and never leave it', () => {
  const labels = [{ x: 98, width: 40 }, { x: 90, width: 40 }, { x: 5, width: 30 }, { x: 95, width: 40 }, { x: 40, width: 30 }];
  const places = settle(labels, 100);
  places.forEach(({ left }, index) => assert.ok(left >= 0 && left + labels[index].width <= 100));
  for (const [index, one] of places.entries()) {
    for (const [other, two] of places.entries()) if (other > index && one.row === two.row) assert.ok(one.left + labels[index].width <= two.left || two.left + labels[other].width <= one.left);
  }
  assert.equal(places[2].row, 0);
});

test('a task counts as heard only where its bill names the model that listens', async () => {
  const bill = (...names) => ({ grading_cost: { components: names.map((deployment) => ({ deployment })) } });
  assert.equal(heardBy([bill('judge', 'ear'), bill('judge'), bill('ear', 'ear'), {}, { grading_cost: null }, { grading_cost: { components: null } }], 'ear'), 2);
  // The record of the 220 tasks of gpt-6-astra names these five, and one more for gpt-5.6-sol.
  for (const [id, tasks] of [['exp042_sol_full220', 6], ['exp059_astra_full220', 5]]) {
    const grade = JSON.parse(await text(`public/generated/grades/${id}.json`));
    assert.equal(heardBy(grade.tasks, grade.judge.perception.audio.model), tasks, id);
  }
});

test('the sectors have the names of the first page', () => {
  for (const [long, short] of Object.entries(NAMES)) assert.equal(SECTORS[long] ?? long, short);
  for (const long of Object.keys(SECTORS)) assert.ok(long in NAMES, long);
});

test('how the lines were read is counted over the judged tasks, and adds up to the marked lines', async () => {
  const grades = JSON.parse(await text('public/generated/grades-index.json'));
  let seen = 0;
  for (const { id } of grades) {
    const grade = JSON.parse(await text(`public/generated/grades/${id}.json`));
    const published = grade.summary_v1?.route_composition;
    if (grade.summary_v1?.wow == null || published?.recorded !== true || !grade.tasks_v1?.length) continue;
    const now = routesOverJudged(published, grade.tasks_v1);
    const read = grade.tasks_v1.filter((task) => !task.error && task.reached_judge !== false);
    const marked = read.flatMap(({ items }) => items).filter((item) => !item.score_excluded && item.verdict !== 'judge_error');
    const sum = (counts) => Object.values(counts).reduce((all, some) => all + some, 0);
    assert.equal(sum(now.items) + now.unrecorded_items, now.total_items, id);
    assert.equal(sum(now.scored_items), marked.filter((item) => item.routing_modality).length, id);
    assert.ok(Object.values(now.tasks).every((tasks) => tasks <= read.length), id);
    seen += 1;
  }
  assert.ok(seen > 20, `${seen} gradings`);
});

test('four old gradings count a missing score as 0 in the published average, and say so', async () => {
  const grades = JSON.parse(await text('public/generated/grades-index.json'));
  const old = [];
  for (const { id } of grades) {
    const grade = JSON.parse(await text(`public/generated/grades/${id}.json`));
    if (!countsEveryTask(grade)) continue;
    old.push(grade.experiment_id);
    assert.match(scoreBasisNote(grade), /^Average over all 220 tasks\. The (one without a score counts|\d+ without a score count) as 0\./, id);
  }
  assert.equal(old.length, 4);
  assert.ok(old.every((name) => name.startsWith('exp003_')), old.join());
});

test('every graded model has a colour that a browser can read', async () => {
  const names = new Set(JSON.parse(await text('public/generated/grades-index.json')).map((grade) => grade.inference_model ?? ''));
  // One wrong letter in the name of the variable, and a bar has no colour at all.
  for (const name of names) assert.match(modelColour(name), /^var\(--model-[\w-]*, hsl\(var\(--dash-text-muted\)\)\)$/, name);
});

test('every full run is read to the figures that its grade states', async () => {
  const results = readResults(JSON.parse(await text('public/generated/results.json')));
  for (const [place, run] of results.runs.entries()) {
    const grade = JSON.parse(await text(`public/generated/grades/${run.grade}.json`));
    const rows = rowsOf(grade.tasks, results.tasks, place, null, new Set());
    assert.equal(rows.length, 220);
    assert.ok(rows.every(({ job, sector }) => job && sector), `${run.run}: a task without a job`);
    assert.deepEqual(['judged', 'zero', 'none'].map((state) => rows.filter((one) => one.state === state).length), [run.judged, run.zero, run.none], run.run);
    const scored = rows.filter(({ score }) => score !== null);
    assert.ok(Math.abs(scored.reduce((sum, { score }) => sum + score, 0) / scored.length - grade.summary.avg_score_pct) < 0.006, run.run);
    // No task is left without a reason, and none with the words for "nobody knows".
    for (const { id, state, why } of rows) assert.ok(state === 'judged' ? why === null : why && why !== whyNoScore(undefined), `${run.run} ${id}: ${why}`);
  }
});
