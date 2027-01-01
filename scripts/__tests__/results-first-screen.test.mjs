/**
 * The first screen says how every full run was judged. Its numbers are worked out
 * from the rows of the published grades, so they are checked here against the
 * figures that the run records state in words.
 */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { REASONS, SECTORS, buildResults, causeInOutcomes, causeOfProgram, gap, range95, readSources, scoreOf, stateOf, thinkingIn } from '../aggregate-results.mjs';
import { OFFICIAL_GRADE_IDS } from '../../src/lib/officialExperimentScope.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const text = (path) => readFile(join(ROOT, path), 'utf8');
async function load(path) {
  const { transform } = createRequire(join(ROOT, 'package.json'))('esbuild');
  const { code } = await transform(await text(path), { loader: 'ts', format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}
const { better, inWords, listed, monthOf, points, readResults, shade, span, swarm, unreadInPair, way } = await load('src/components/results/readResults.ts');

const { chanceGaps } = await load('src/components/grade/readGrade.ts');
const file = JSON.parse(await text('public/generated/results.json'));
const results = readResults(file);
const run = (name) => results.runs.find((one) => one.run === name);
/** The runs that the records named here are about. The next full run joins the page without a change to this file. */
const NAMED = ['exp003', 'exp035', 'exp042', 'exp059', 'exp065'];
const placeOf = (name) => results.runs.findIndex((one) => one.run === name);
const near = (value, stated, by, what) => assert.ok(Math.abs(value - stated) <= by + 1e-9, `${what}: ${value}, the record says ${stated}`);

test('the page shows every official grade once, in order of the dates', () => {
  assert.deepEqual(new Set(results.runs.map(({ grade }) => grade)), OFFICIAL_GRADE_IDS);
  const dates = results.runs.map(({ date }) => date);
  assert.deepEqual(dates, [...dates].sort());
});

test('both averages are the ones that the run records state', async () => {
  const stated = { exp003: ['57.30', '57.30'], exp035: ['81.07', '52.32'], exp042: ['86.46', '83.71'], exp059: ['84.49', '78.73'], exp065: ['83.44', '81.55'] };
  for (const [name, both] of Object.entries(stated)) assert.deepEqual([run(name).average, run(name).all].map((value) => value.toFixed(2)), both, name);
  assert.match(await text('batch-runner/docs/run_records/exp035_grading_coverage_220.md'), /52\.32/);
  const readout = await text('batch-runner/docs/run_records/astra220_readout_20261224.md');
  for (const figure of ['84.49', '78.73', '83.71', '86.46']) assert.ok(readout.includes(figure), figure);
  const newer = await text('batch-runner/docs/run_records/astra62_220_readout_20270102.md');
  for (const figure of ['83.44 (215) | 84.49 (205) | 86.46 (213)', '81.55 | 78.73 | 83.71']) assert.ok(newer.includes(figure), figure);
});

test('an average is rounded once, from the rows, as on the page of its grading', async () => {
  const sources = await readSources();
  const [first, ...rest] = sources.grades;
  const scores = first.tasks.map(scoreOf).filter((score) => score !== null);
  // 57.2464 is 57.2, and by way of the published 57.25 it would be 57.3.
  const less = scores.reduce((sum, score) => sum + score, 0) - 57.2464 * scores.length;
  const at = first.tasks.findIndex((task) => scoreOf(task) > 50 && scoreOf(task) < 90);
  const tasks = first.tasks.map((task, index) => (index === at ? { ...task, pct_exact: scoreOf(task) - less } : task));
  const { runs } = buildResults({ ...sources, grades: [{ ...first, tasks, summary: { ...first.summary, avg_score_pct: 57.25 } }, ...rest] });
  const { average, all } = runs.find(({ run: name }) => name === first.run_short_id);
  assert.deepEqual([average, all].map((value) => value.toFixed(1)), ['57.2', '57.2']);
});

test('the gap between gpt-5.6-sol and gpt-6-astra is the one in the readout', async () => {
  // Worked out here for these two runs, whichever two are the newest on the page.
  const index = ['exp042', 'exp059'].map(placeOf);
  const found = gap(results.tasks, ...index, new Set(run('exp042').marked));
  assert.deepEqual([found.tasks, found.mean, found.higher, found.lower], [202, -2.04, 87, 103]);
  assert.deepEqual([found.without.tasks, found.without.mean], [198, -1.31]);
  // The readout drew its samples with another program: the ends may differ by a few hundredths.
  for (const [value, stated] of [[found.range[0], -3.67], [found.range[1], -0.59], [found.without.range[0], -2.67], [found.without.range[1], -0.09]]) near(value, stated, 0.05, 'an end of the range');
  const readout = await text('batch-runner/docs/run_records/astra220_readout_20261224.md');
  assert.match(readout, /from -3\.67 to -0\.59/);
  assert.match(readout, /-2\.67 to -0\.09/);
  // The bars leave out the four answers that hold content of the answer key.
  assert.equal(found.spread.reduce((sum, { tasks }) => sum + tasks, 0), found.without.tasks);
});

test('the gap between gpt-6-astra and gpt-6.2-astra is the one in the record', async () => {
  const found = gap(results.tasks, ...['exp059', 'exp065'].map(placeOf), new Set());
  assert.deepEqual([found.tasks, found.mean, found.higher, found.lower], [203, -0.84, 75, 114]);
  for (const [value, stated] of [[found.range[0], -2.5], [found.range[1], 0.74]]) near(value, stated, 0.05, 'an end of the range');
  const record = await text('batch-runner/docs/run_records/astra62_220_readout_20270102.md');
  assert.ok(record.includes('| **a** | the tasks with a score for both | -0.84 (-2.50 to +0.74), 203 tasks |'));
  // The sentence of our rules stands below it, as in the record.
  assert.match(record.replace(/\s+/g, ' '), /do not show a gap between gpt-6\.2-astra and gpt-6-astra\. That does not prove that there is none/);
  assert.match(await text('src/components/results/GapBars.tsx'), /'exp059 exp065': \{\n {4}said: 'By our rules these tasks do not show a gap between the two, and that does not prove that there is none\./);
  // Our rules want the closed key in the same sentence as the gap, and a word on the judge where it is under 1 point.
  const card = await text('src/components/results/GapBars.tsx');
  assert.match(card, /tasks`?\{marked\.length > 0 && [^}]+\}[^}]*\}\{beside && `\$\{Math\.abs\(without\.mean\) < 1 \? ', a gap that a change of the judge can make too' : ''\}, and \$\{beside\}`\}\. The 95% range/);
  assert.match(card, /answerKeyNote\(runs\[pair\.runs\[1\]\]\.grade\.split\('__'\)\[0\]\)\?\.gap/);
});

test('the two newest runs stand beside each other', () => {
  assert.deepEqual(results.pair.runs, [results.runs.length - 2, results.runs.length - 1]);
  const both = results.tasks.filter(({ scores }) => results.pair.runs.every((index) => scores[index] !== null));
  assert.equal(both.length, results.pair.tasks);
  // What the bars call "within 5 points" is what the dots draw in grey.
  const grey = both.filter(({ id, scores }) => !results.pair.marked.includes(id) && better(...results.pair.runs.map((index) => scores[index])) === 'same').length;
  near(grey, results.pair.spread.find(({ from }) => from === -5).tasks, 1, 'grey dots and the middle bar');
});

test('every task of every run is counted once, and every one without a score has a reason', () => {
  assert.equal(results.tasks.length, 220);
  assert.equal(new Set(results.tasks.map(({ sector }) => sector)).size, Object.keys(SECTORS).length);
  for (const [index, one] of results.runs.entries()) {
    const count = (state) => results.tasks.filter(({ states }) => states[index] === state).length;
    assert.deepEqual([count('judged'), count('zero'), count('none')], [one.judged, one.zero, one.none], one.run);
    assert.equal(one.judged + one.zero + one.none, 220, one.run);
    assert.equal(one.counted, one.judged + one.zero, one.run);
    assert.equal(one.reasons.reduce((sum, { tasks }) => sum + tasks, 0), one.zero + one.none, one.run);
    for (const reason of one.reasons) assert.equal(reason.what.reduce((sum, { tasks }) => sum + tasks, 0), reason.tasks, `${one.run}: ${reason.id}`);
  }
});

test('what the page says below the reasons holds: the ones that count as 0 stand last, and one of them is the mistake of our grader', () => {
  const last = results.reasons.filter(({ zero }) => zero).map(({ id }) => id);
  assert.deepEqual(last, ['program', 'unreadable', 'type', 'format']);
  assert.deepEqual(results.reasons.slice(-last.length).map(({ id }) => id), last);
  const tasksOf = (one, id) => one.reasons.find((reason) => reason.id === id)?.tasks ?? 0;
  for (const one of results.runs) assert.equal(one.zero, last.reduce((sum, id) => sum + tasksOf(one, id), 0), one.run);
  // Of the 18 answers that our grader set aside for their type, only six of the oldest model lacked the type that the task asks for.
  assert.deepEqual(NAMED.map((name) => [tasksOf(run(name), 'type'), tasksOf(run(name), 'format')]), [[8, 6], [0, 0], [1, 0], [1, 0], [2, 0]]);
});

test('the reasons, the second tries and the sectors are those of the records', () => {
  const reasons = (name) => Object.fromEntries(run(name).reasons.map(({ id, tasks }) => [id, tasks]));
  assert.deepEqual(reasons('exp003'), { program: 7, unreadable: 2, type: 8, format: 6 });
  // exp035_grading_coverage_220.md: 41 + 14 + 9 + 6 without a file, and 8 that the grader could not choose.
  assert.deepEqual(reasons('exp035'), { service: 57, filter: 9, limit: 3, grader: 8, other: 1 });
  assert.deepEqual(run('exp035').reasons[0].what[0], { name: 'too many requests', tasks: 41 });
  // The readouts of 28 November and 24 December, after the second tries.
  assert.deepEqual(reasons('exp042'), { filter: 5, grader: 2, type: 1 });
  assert.deepEqual(reasons('exp059'), { filter: 2, limit: 5, grader: 7, other: 1, type: 1 });
  assert.deepEqual(reasons('exp065'), { filter: 4, grader: 1, type: 2 });
  assert.deepEqual(NAMED.map((name) => run(name).again), [37, 93, 10, 12, 3]);
  assert.equal(results.pair.neverSearched.length, 1);
  for (const [job, sector] of [['Registered Nurses', 'Health care'], ['Recreation Workers', 'Government']]) assert.deepEqual([...new Set(results.tasks.filter((task) => task.job === job).map((task) => task.sector))], [sector], job);
});

test('a model without a judged run over all tasks is named, and not among those that have one', async () => {
  const listed = JSON.parse(await text('public/generated/runs.json')).runs.filter(({ grade }) => grade);
  const full = new Set(results.runs.map(({ model }) => model));
  assert.deepEqual(results.waiting, [...new Set(listed.map(({ model }) => model))].filter((model) => !full.has(model)).sort());
  assert.ok(results.runs.every(({ judged, zero, none }) => judged + zero + none === 220));
  // The page speaks of its smaller runs. A full one belongs into OFFICIAL_GRADE_IDS, and then the model leaves the sentence.
  for (const { run, model, tasks } of listed) if (results.waiting.includes(model)) assert.ok(tasks < 220, `${run} has all tasks`);
  // The words come from the grades: a model whose full run is judged leaves the sentence by itself.
  const sources = await readSources();
  assert.deepEqual(buildResults({ ...sources, judged: ['gpt-5.4', 'new-model', 'new-model', null] }).waiting, ['new-model']);
});

test('the page says how far apart two averages of so few tasks can lie by chance', () => {
  const places = NAMED.slice(0, 4).map(placeOf);
  const found = chanceGaps(results.tasks.map((task) => ({ ...task, scores: places.map((place) => task.scores[place]), states: places.map((place) => task.states[place]) })), places.length);
  const rounded = (ends) => ends.map((end) => Number(end.toFixed(0)));
  assert.deepEqual([rounded(found.sectors), rounded(found.models)], [[8, 15], [3, 11]]);
  assert.equal(chanceGaps([], 2), null);
  assert.equal(chanceGaps(results.tasks.slice(0, 1), 2), null);
});

test('a task that the judge read for neither run is in the gap, and the page says how many', () => {
  const [one, other] = ['exp042', 'exp059'].map(placeOf);
  assert.deepEqual(unreadInPair({ tasks: results.tasks, pair: { runs: [one, other], marked: run('exp042').marked } }), { both: 1, one: 0 });
  const zeros = results.tasks.filter(({ states }) => states[one] === 'zero' && states[other] === 'zero');
  assert.deepEqual(zeros.map(({ scores }) => [scores[one], scores[other]]), [[0, 0]]);
  const task = (id, scores, states) => ({ id, scores, states });
  const made = { tasks: [task('a', [0, 60], ['zero', 'judged']), task('b', [0, null], ['zero', 'none']), task('c', [0, 0], ['zero', 'zero']), task('d', [0, 0], ['zero', 'zero'])], pair: { runs: [0, 1], marked: ['d'] } };
  assert.deepEqual(unreadInPair(made), { both: 1, one: 1 });
});

test('models stand side by side only on tasks that the judge read for all of them', async () => {
  const shared = results.tasks.filter(({ states }) => states.every((state) => state === 'judged'));
  assert.equal(shared.length, results.shared.tasks);
  assert.equal(results.shared.sectors.reduce((sum, { tasks }) => sum + tasks, 0), shared.length);
  results.shared.averages.forEach((average, index) => near(shared.reduce((sum, { scores }) => sum + scores[index], 0) / shared.length, average, 0.01, results.runs[index].run));
  // Rounded once, from the rows: the 82.1496 of gpt-5.4 is 82.1, and by way of 82.15 it would be 82.2.
  const ids = new Set(shared.map(({ id }) => id));
  for (const { run_short_id: name, tasks } of (await readSources()).grades) {
    const exact = tasks.filter(({ task_id }) => ids.has(task_id.slice(0, 8))).map(scoreOf);
    assert.equal(results.shared.averages[placeOf(name)].toFixed(1), (exact.reduce((sum, score) => sum + score, 0) / exact.length).toFixed(1), name);
  }
});

test('a cause that has no words, a row that is missing and an average that does not fit stop the build', async () => {
  const sources = await readSources();
  assert.deepEqual(JSON.parse(JSON.stringify(buildResults(sources))), file, 'the file is not the one that these sources give');
  const [first] = sources.grades;
  const changed = (tasks, summary = first.summary) => ({ ...sources, grades: [{ ...first, tasks, summary }, ...sources.grades.slice(1)] });
  assert.throws(() => buildResults(changed(first.tasks.slice(1))), /same 220 tasks/);
  assert.throws(() => buildResults(changed(first.tasks, { ...first.summary, avg_score_pct: 99 })), /the grade says 99/);
  const lost = first.tasks.findIndex((task) => stateOf(task) !== 'judged');
  const odd = first.tasks.map((task, index) => (index === lost ? { ...task, outcome: 'something_new' } : task));
  assert.throws(() => buildResults({ ...changed(odd), causes: {} }), /no words for the cause "something_new"/);
  // A program can only end with an error of its own, or not be read at all.
  assert.deepEqual([{ error: 'KeyError: 1' }, { error: 'SyntaxError: x' }].map(causeOfProgram), ['inference_failed', 'SyntaxError']);
  assert.throws(() => causeOfProgram({ task_id: 'aaaaaaaa', error_category: 'rate_limit' }), /not an error of the program/);
  assert.match(causeInOutcomes({ reason: 'new', message: null }), /^unknown:/);
  assert.equal(new Set(REASONS.flatMap(({ causes }) => Object.keys(causes))).size, REASONS.flatMap(({ causes }) => Object.keys(causes)).length);
});

test('a score near 0 or 100 is the exact one, and an error is no score', () => {
  assert.equal(scoreOf({ avg_score: 1, pct_exact: 99.2 }), 99.2);
  assert.equal(scoreOf({ avg_score: 0.5 }), 50);
  assert.equal(scoreOf({ avg_score: 0, error: true }), null);
  assert.equal(stateOf({ avg_score: 0, reached_judge: false }), 'zero');
});

test('the page says how each run was solved, from its report and its own files', () => {
  assert.deepEqual(NAMED.map(run).map((one) => [one.run, one.thinking, one.again]), [['exp003', null, 37], ['exp035', null, 93], ['exp042', 'max', 10], ['exp059', 'max', 12], ['exp065', 'max', 3]]);
  assert.equal(thinkingIn(['a:\n  reasoning_effort: null\n', 'reasoning_effort: null']), null);
  assert.equal(thinkingIn(['reasoning_effort: "max"', '  reasoning_effort: null\n  reasoning_effort: max']), 'max');
  assert.throws(() => thinkingIn(['reasoning_effort: "max"', 'reasoning_effort: "high"']), /different levels/);
});

test('a gap and its range are said in words that keep the side', () => {
  assert.deepEqual([way(-1.31), way(0.64)], ['1.3 points lower', '0.6 points higher']);
  assert.equal(span([-2.66, -0.09]), '0.1 to 2.7 points lower');
  assert.equal(span([0.4, 1.6]), '0.4 to 1.6 points higher');
  assert.equal(span([-0.34, 1.64]), 'between 0.3 points lower and 1.6 points higher');
});

test('a range of an average of the same number has no width, and the same start gives the same range', () => {
  assert.deepEqual(range95([3, 3, 3], { draws: 100 }), [3, 3]);
  assert.deepEqual(range95([1, 5, 9, 2], { draws: 500 }), range95([1, 5, 9, 2], { draws: 500 }));
});

test('every dot of a swarm lies at its score, inside the drawing, and on no other dot', () => {
  for (const [index, one] of results.runs.entries()) for (const width of [280, 330, 530]) {
    const scores = results.tasks.filter(({ states }) => states[index] === 'judged').map((task) => task.scores[index]);
    const { radius, dots } = swarm(scores, width, 78);
    assert.equal(dots.length, scores.length);
    // The next run may need smaller dots than these four, whose smallest have a radius of 1.7. Two pixels across can still be seen.
    assert.ok(radius > 1, `${one.run} at ${width}: a dot of ${radius}`);
    for (const { index: at, x, y } of dots) {
      near(x, radius + (scores[at] / 100) * (width - 2 * radius), radius + 0.3, 'a dot and its score');
      assert.ok(x >= 0 && x <= width + 0.5 && y - radius >= -0.5 && y + radius <= 78.5, `${one.run} at ${width}: ${x}, ${y}`);
    }
    const places = new Set(dots.map(({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`));
    assert.equal(places.size, dots.length, `${one.run} at ${width}: two dots on one place`);
  }
});

test('numbers, months and lists are written the same everywhere', () => {
  assert.deepEqual([points(-2.04), points(2.04, 1, true), points(-0.01), points(-85, 0)], ['−2.0', '+2.0', '0.0', '−85']);
  assert.equal(monthOf('2026-12-24'), 'Dec 2026');
  assert.deepEqual([listed(['a']), listed(['a', 'b']), listed(['a', 'b', 'c'])], ['a', 'a and b', 'a, b and c']);
  assert.equal(inWords(4), 'Four');
  assert.deepEqual([0, 49.9, 50, 57.5, 87.4, 87.5, 100].map(shade), [0, 0, 0, 1, 4, 5, 5]);
  assert.throws(() => readResults({ schema: 'results-v2' }), /does not know/);
});

test('no search pattern looks behind itself: Safari before 16.4 would not open the page', async () => {
  const files = (await readdir(join(ROOT, 'src'), { recursive: true })).filter((path) => /\.(tsx?|js)$/.test(path));
  assert.ok(files.length > 100);
  for (const path of files) assert.doesNotMatch(await text(join('src', path)), /\(\?<[=!]/, path);
});
