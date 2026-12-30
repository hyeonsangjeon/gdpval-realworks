/**
 * The page "Grading": how its list is asked and put into words, checked on small made-up
 * gradings; then every number that it says today, counted again from the grade files and
 * not with the code of the build; and what the build does with a grading of another kind.
 */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { AGAIN, EXAMPLE, NOT_ALONE, buildJudging, readSources } from '../aggregate-judging.mjs';
import { answerKeyNote } from '../../src/lib/scoreBasis.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const text = (path) => readFile(join(ROOT, path), 'utf8');
const json = async (path) => JSON.parse(await text(path));
async function load(path) {
  const { build } = createRequire(join(ROOT, 'package.json'))('esbuild');
  const { outputFiles: [{ text: code }] } = await build({ entryPoints: [join(ROOT, path)], bundle: true, write: false, format: 'esm', logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}
const page = await load('src/components/gradings/readJudging.ts');
const words = await load('src/components/gradings/words.ts');

const file = await json('public/generated/judging.json');
const open = file.gradings.filter(({ why }) => !why);
const hidden = file.gradings.filter(({ why }) => why);
const rowOf = (run) => open.find((one) => one.run === run);
const gradeFile = (() => { const read = new Map(); return (id) => { if (!read.has(id)) read.set(id, json(`data/grades/${id}.json`)); return read.get(id); }; })();
const add = (list, of = (one) => one) => list.reduce((sum, one) => sum + of(one), 0);
const near = (one, other, within, message) => assert.ok(Math.abs(one - other) <= within, `${message ?? ''}: ${one} is not ${other}`);
const eight = (task) => task.task_id.slice(0, 8);
const hasMark = (line) => line.verdict !== 'judge_error' && !line.score_excluded;

const grading = (run, more = {}) => ({ grade: `${run}_x`, run, model: 'model-a', judge: 'judge-a', from: '2026-12-01', date: '2026-12-01', tasks: 5, read: 4, zero: 0, none: 1, average: 80, base: 4, different: 'Plain instructions.', marks: [], ...more });
const runs = (list) => list.map(({ run }) => run);

// ── What the page does with its file ──

test('the list is asked by model and by words, and the address keeps what is not its own', () => {
  const start = new URLSearchParams('tab=grading&debug=1');
  assert.deepEqual(page.choiceIn(start), { model: '', words: '' });
  const asked = page.addressOf(start, { model: 'gpt-5.4', words: 'sound files' });
  assert.equal(asked.toString(), 'tab=grading&debug=1&model=gpt-5.4&q=sound+files');
  assert.deepEqual(page.choiceIn(asked), { model: 'gpt-5.4', words: 'sound files' });
  assert.equal(page.addressOf(asked, { model: '', words: '' }).toString(), 'tab=grading&debug=1');
  const list = [grading('exp3'), grading('exp2', { model: 'model-b' }), grading('exp1', { why: 'smoke' })];
  const by = (choice) => runs(page.arrange(list, { model: '', words: '', ...choice }, (one) => `${one.run} ${one.model} Plain`));
  assert.deepEqual(by({}), ['exp3', 'exp2', 'exp1'], 'the order of the file stays');
  assert.deepEqual(by({ model: 'model-b' }), ['exp2']);
  assert.deepEqual(by({ words: '  PLAIN exp3 ' }), ['exp3']);
  assert.deepEqual(by({ words: 'exp3 model-b' }), []);
  assert.deepEqual([page.inList(list), page.inList(list, true)].map(runs), [['exp3', 'exp2'], ['exp3', 'exp2', 'exp1']]);
});

test('a file of another form is refused', () => {
  assert.equal(page.readJudging(file).gradings.length, file.gradings.length);
  assert.throws(() => page.readJudging({ ...file, schema: 'judging-v2' }), /a form that this page does not know/);
  for (const part of ['gradings', 'checklists', 'sectors', 'changes', 'again', 'experts']) assert.throws(() => page.readJudging({ ...file, [part]: undefined }), /a part of the gradings is missing/, part);
});

test('the marks of one checklist, the steps between averages and the numbers of a chart', () => {
  const groups = page.byMark([[1, 1], [5, 5], [2, 0], [2, 1.5], [3, 0.5]]);
  assert.deepEqual(groups.map(({ name, lines, worth, given }) => [name, lines, worth, given]), [['Met', [[5, 5], [1, 1]], 6, 6], ['Partly met', [[3, 0.5], [2, 1.5]], 5, 2], ['Not met', [[2, 0]], 2, 0]]);
  // Whole points, worked out before rounding: 52.07 and 62.15 are 10 apart, although 52.1 and 62.1 stand on the page.
  assert.deepEqual([page.stepOf(48.88, undefined), page.stepOf(62.15, 52.07), page.stepOf(60.75, 62.15), page.stepOf(63.97, 64.02)], ['on average', '10 more', '1 less', 'the same']);
  assert.deepEqual([47, 41.5, 13.42, 0].map(page.plain), ['47', '41.5', '13.4', '0']);
  assert.deepEqual(page.ends([5, 1, 9, 3]), { least: 1, middle: 4, most: 9 });
  assert.deepEqual(page.shareOfMarks({ met: 72, partly: 11, not: 17, open: 50, taking: 50 }), { met: 72, partly: 11 }, 'lines without a mark and lines that take points away are not in it');
  assert.deepEqual(page.wrapped('The same judge, after small repairs', 12), ['The same', 'judge, after', 'small', 'repairs']);
  assert.deepEqual(page.PAIRS.flatMap(({ pairs }) => pairs.map(({ pair }) => pair)).sort(), file.changes.map(({ pair }) => pair).sort(), 'every pair has a bar, and every bar a pair');
});

test('counts are put into words with one, with some and with none', () => {
  const part = (run, of) => grading(run, { why: 'composed_part', part: of });
  const several = [part('exp1', 'exp8'), part('exp2', 'exp9'), grading('exp3', { why: 'superseded' }), grading('exp4', { why: 'legacy' }), grading('exp5', { why: 'derived' }), grading('exp6', { why: 'partial', tasks: 1 }), grading('exp7', { why: 'smoke', tasks: 10 }), grading('exp0', { why: 'demo' })];
  assert.equal(words.hiddenWords(several), '2 parts of the two results that were put together from several runs, 2 earlier gradings of answers that were judged again, 1 recount of the same marks, 2 tests of our program on 1 to 10 tasks and 1 made-up example');
  assert.equal(words.hiddenWords([part('exp1', 'exp8')]), '1 part of the result that was put together from several runs');
  assert.equal(words.hiddenWords([grading('exp6', { why: 'partial', tasks: 1 }), grading('exp3', { why: 'superseded' })]), '1 earlier grading of answers that were judged again and 1 test of our program on 1 task');
  assert.equal(words.hiddenWords([grading('exp6', { why: 'a reason of tomorrow' })]), '1 other');
  assert.deepEqual([several[0], several[2], several[4], several[5], several[7], grading('exp6', { why: 'new' })].map(words.reasonWords), ['Part of exp8', 'Judged again later', 'The same marks, counted in another way', 'A test of our own program', 'A made-up example', 'Not in the public list']);

  const judges = (...list) => words.judgeWords(list.map(([judge, model]) => grading('exp1', { judge, model })));
  assert.equal(judges(['a', 'a'], ['a', 'b']), 'The judge of all 2 gradings is a. It is also one of the models that did the tasks, so in 1 of them it marked its own work.');
  assert.equal(judges(['a', 'b'], ['a', 'c']), 'The judge of all 2 gradings is a.');
  assert.equal(judges(['b', 'b'], ['a', 'a'], ['a', 'c'], ['b', 'c'], ['a', 'c']), '3 gradings have a as the judge and 2 have b. In 2 of them the judge marked the work of its own model.');
  assert.equal(judges(['a', 'c'], ['a', 'c'], ['b', 'c']), '2 gradings have a as the judge and 1 has b.');

  assert.deepEqual([['key', 1], ['key', 4], ['open', 27, 92], ['origin']].map(words.markWords), ['1 answer holds content of the answer key', '4 answers hold content of the answer key', '27 of 92 checklist lines have no mark', 'Origin of the answers not verified']);
  assert.equal(words.daysOf(grading('exp1', { from: '', date: '' })), '–');
  assert.equal(words.daysOf(grading('exp1', { from: '2026-12-19', date: '2026-12-24' })), '19 to 24 Dec');
  assert.equal(words.longDay('2026-08-31'), '31 August');
  assert.deepEqual(page.totalsOf([grading('exp1'), grading('exp2', { read: 3, zero: 1 })]), { tasks: 10, read: 7, zero: 1, none: 2, most: grading('exp2', { read: 3, zero: 1 }) });
  assert.equal(page.totalsOf([grading('exp1')]).most, null);
});

// ── The numbers of today, counted again ──

/** Every public grading with the tasks of its own file. A composed one has them in the files of its parts. */
async function publicTasks() {
  const index = await json('public/generated/grades-index.json');
  return Promise.all(open.map(async (row) => {
    const entry = index.find(({ id }) => id === row.grade);
    const files = new Map(await Promise.all((entry.composite?.parts ?? [{ grade_id: row.grade }]).map(async ({ experiment_id: run, grade_id: id }) => [run, await gradeFile(id)])));
    return { row, entry, tasks: entry.tasks.map((task) => ({ state: task.error ? 'none' : task.reached_judge === false ? 'zero' : 'read', full: files.get(entry.composite ? task.part : undefined).tasks.find(({ task_id: id }) => id === task.task_id) })) };
  }));
}
const every = await publicTasks();

test('the list has every public grading once, and each average stands on the tasks that it names', async () => {
  const index = await json('public/generated/grades-index.json');
  assert.deepEqual(file.gradings.map(({ grade }) => grade).sort(), index.map(({ id }) => id).sort());
  assert.equal(new Set(open.map(({ run }) => run)).size, open.length);
  for (const { row, tasks } of every) {
    for (const state of ['read', 'zero', 'none']) assert.equal(row[state], tasks.filter((task) => task.state === state).length, `${row.run}: ${state}`);
    assert.equal(row.tasks, tasks.length, row.run);
    assert.equal(row.base, row.read + row.zero, `${row.run}: the average covers the tasks with a score`);
    const scores = tasks.filter(({ state }) => state !== 'none').map(({ state, full }) => (state === 'zero' ? 0 : full.pct));
    // The grade files round each score to two digits.
    near(row.average, add(scores) / scores.length, 0.006, row.run);
  }
  for (const row of hidden) assert.ok(row.average === null || row.base > 0, `${row.run}: an average without its base`);
  assert.deepEqual(file.gradings.map(({ date }) => date), file.gradings.map(({ date }) => date).sort().reverse(), 'the newest first');
});

test('what stands beside an average is said by our own records', async () => {
  const named = (kind) => open.filter(({ marks }) => marks.some(([one]) => one === kind));
  // Only exp003 is older than the record of the routes. The GitHub Copilot runs never had such a route, so nothing is missing there.
  assert.deepEqual(runs(named('origin')), ['exp003']);
  assert.ok(['exp043', 'exp044', 'exp045', 'exp046'].every((run) => rowOf(run)));
  for (const row of open) {
    const key = answerKeyNote(row.grade.split('__')[0])?.tasks.length ?? 0;
    assert.deepEqual(row.marks.filter(([kind]) => kind === 'key'), key ? [['key', key]] : [], `${row.run}: answers with content of the answer key`);
  }
  assert.ok(named('key').length > 0);
  // Not on a replaced grading: the older one of exp036 has no score for the marked answer.
  for (const row of hidden) assert.ok(!('marks' in row) && !('different' in row), row.grade);
  // The two marks that are written by hand say what the note of the run says.
  const NOTES = { part: /By our rules nothing is concluded from the average of one run alone/, picked: /average says nothing about the model, because of how the tasks were picked/ };
  const ids = (await readdir(join(ROOT, 'batch-runner', 'experiments'))).map((name) => name.replace(/\.yaml$/, ''));
  for (const [run, kind] of Object.entries(NOT_ALONE)) {
    const id = ids.find((one) => one.startsWith(`${run}_`));
    assert.match(answerKeyNote(id)?.text ?? '', NOTES[kind], `${run}: its note does not say that it is "${kind}"`);
  }
  for (const id of ids) {
    const note = answerKeyNote(id)?.text ?? '';
    for (const [kind, says] of Object.entries(NOTES)) if (says.test(note)) assert.equal(NOT_ALONE[id.split('_')[0]], kind, `${id}: its note says that its average must not be read alone, and the list does not`);
  }
});

test('the marks of all lines, and the runs where a tenth or more have none', () => {
  const count = { lines: 0, met: 0, partly: 0, not: 0, open: 0, taking: 0 };
  for (const { row, tasks } of every) {
    const lines = tasks.filter(({ state }) => state === 'read').flatMap(({ full }) => full.items);
    const without = lines.filter((line) => !hasMark(line)).length;
    count.lines += lines.length;
    count.open += without;
    for (const line of lines.filter(hasMark)) count[line.max_score < 0 ? 'taking' : { pass: 'met', partial: 'partly', fail: 'not' }[line.verdict]] += 1;
    assert.deepEqual(row.marks.filter(([kind]) => kind === 'open'), without / lines.length >= 0.1 ? [['open', without, lines.length]] : [], row.run);
    if ('unmarkedAsZero' in row) {
      const whole = tasks.filter(({ state }) => state === 'read').map(({ full: { items } }) => (100 * Math.max(0, add(items.filter(hasMark), (line) => line.awarded_score))) / add(items, (line) => Math.max(0, line.max_score)));
      near(row.unmarkedAsZero, add(whole) / row.base, 0.02, `${row.run}: with every line without a mark as not met`);
    }
  }
  assert.deepEqual(file.marks, count);
});

test('the checklists are the same for every model, and their lengths are counted', async () => {
  assert.equal(file.checklists.length, 220);
  assert.equal(file.sectors.length, 9);
  assert.equal(file.oneChecklist, true);
  // From another run than the build takes them from.
  const lists = new Map((await gradeFile(AGAIN[3].grade)).tasks.map((task) => [eight(task), task]));
  for (const [id, sector, job, lines, points, taking] of file.checklists) {
    const { items, sector: name, occupation } = lists.get(id);
    assert.deepEqual([lines, points, taking, job], [items.length, add(items, (line) => Math.max(0, line.max_score)), items.filter((line) => line.max_score < 0).length, occupation], id);
    assert.ok(name.startsWith(file.sectors[sector].split(' ')[0]), `${id}: ${name} is not ${file.sectors[sector]}`);
  }
  const lines = file.checklists.map((one) => one[3]);
  assert.deepEqual([add(lines), page.ends(lines), add(file.checklists, (one) => one[5])], [10453, { least: 14, middle: 47, most: 137 }, 94]);
  const worth = [...lists.values()].flatMap(({ items }) => items).map((line) => line.max_score).filter((score) => score > 0);
  assert.ok(worth.filter((score) => score <= 2).length / worth.length > 0.9, 'a line is worth points, mostly 1 or 2');
});

test('the example is a real answer: its lines give the score that is published', async () => {
  const { row, tasks } = every.find(({ row: one }) => one.run === EXAMPLE.run);
  const { full } = tasks.find((task) => eight(task.full) === EXAMPLE.task);
  assert.deepEqual(file.example.lines, full.items.map((line) => [line.max_score, Number(line.awarded_score.toFixed(2))]));
  assert.ok(full.items.every(hasMark));
  assert.deepEqual([file.example.grade, file.example.model, file.example.job], [row.grade, row.model, full.occupation]);
  const [worth, given] = [0, 1].map((at) => add(file.example.lines, (line) => line[at]));
  near((100 * given) / worth, full.pct, 0.01, 'the points give the score');
  near(file.example.score, 80, 0.5, 'a score near 80');
  assert.deepEqual(page.byMark(file.example.lines).map(({ lines, worth: all }) => [lines.length, all]), [[18, 45], [13, 23], [3, 5]]);
});

/** The six gradings of the answers of exp003, by task and by line. */
const six = await Promise.all(AGAIN.map(async ({ grade }) => new Map((await gradeFile(grade)).tasks.map((task) => [eight(task), new Map(task.items.map((line) => [line.rubric_item_id, line]))]))));
const answers = new Map(file.again.answers.map(([id, ...scores]) => [id, scores]));

test('the same answers in six gradings, on the lines that a model marked every time', async () => {
  assert.equal(answers.size, 191);
  let used = 0;
  let all = 0;
  const sums = AGAIN.map(() => 0);
  for (const [id, scores] of answers) {
    const giving = [...six[0].get(id).values()].filter((line) => line.max_score > 0).map((line) => line.rubric_item_id);
    const lines = giving.filter((line) => six.every((one) => { const mark = one.get(id).get(line); return mark && mark.decided_by === 'judge' && hasMark(mark); }));
    used += lines.length;
    all += giving.length;
    six.forEach((one, at) => {
      const marks = lines.map((line) => one.get(id).get(line));
      const score = (100 * add(marks, (line) => line.awarded_score)) / add(marks, (line) => line.max_score);
      sums[at] += score;
      near(scores[at], score, 0.051, `${id}, ${file.again.gradings[at].day}`);
    });
  }
  assert.deepEqual(file.again.lines, [used, all]);
  file.again.gradings.forEach((one, at) => near(one.average, sums[at] / answers.size, 0.0001, one.day));
  assert.deepEqual(file.again.left, { noFile: 23, gap: 5, aside: 1 });
  assert.equal(answers.size + 23 + 5 + 1, file.all);
  assert.deepEqual(file.again.gradings.map(({ day, average, moved }) => [day, average.toFixed(1), moved]), [['2026-05-28', '48.9', null], ['2026-05-29', '52.1', 21], ['2026-06-04', '62.1', 99], ['2026-06-10', '60.7', 16], ['2026-08-19', '64.0', 13], ['2026-08-23', '64.0', 0]]);
  // The list gives the same answers another average. The tasks that count as 0 there explain it.
  const listed = rowOf('exp003');
  assert.equal(listed.zero, file.again.left.noFile);
  near((listed.average * listed.base) / listed.read, file.again.gradings.at(-1).average, 0.1, 'without its zeros exp003 has nearly the average of the last row');
});

test('what had changed between the six gradings is what the settings and the records say', async () => {
  const files = await Promise.all(AGAIN.map(({ grade }) => gradeFile(grade)));
  const settings = async (name) => { const { config_name: _, description, judge: { model, deployment, ...judge }, ...rest } = parse(await text(`batch-runner/grading_configs/${name}.yaml`)); return { ...rest, judge }; };
  assert.deepEqual(files.slice(2, 4).map(({ judge }) => judge.config_name), ['default_v2_mini', 'default_v2']);
  assert.deepEqual(await settings('default_v2_mini'), await settings('default_v2'), 'in June only the model of the judge changed');
  const picked = files.slice(2, 4).map(({ tasks }) => tasks.map((task) => [task.task_id, task.selected_deliverables]));
  assert.deepEqual(picked[0], picked[1], 'in June the judge got the same files both times');
  for (const { judge } of files.slice(0, 2)) assert.equal(parse(await text(`batch-runner/grading_configs/_archive_v1/${judge.config_name}.yaml`)).grader.deliverable_extract_max_chars, 1500, `${judge.config_name}: in May the judge got the first 1,500 characters`);
  assert.deepEqual(files.map(({ judge }) => judge.model), ['gpt-5.4', 'gpt-5.4-mini', 'gpt-5.4-mini', 'gpt-5.4', 'gpt-5.6-sol', 'gpt-5.6-sol']);
  file.again.gradings.forEach(({ judge, day }, at) => assert.ok(judge.startsWith(files[at].judge.model) && files[at].graded_at.startsWith(day), day));
});

test('four of the six pairs of gradings, counted again line by line', () => {
  const compare = (pair, [one, other]) => {
    let [lines, changed] = [0, 0];
    const moves = [];
    for (const id of answers.keys()) {
      const both = [...six[one].get(id).values()].filter((line) => line.max_score > 0).map((line) => [line, six[other].get(id).get(line.rubric_item_id)])
        .filter((marks) => marks.every((line) => line && line.decided_by === 'judge' && hasMark(line)));
      lines += both.length;
      changed += both.filter(([a, b]) => a.verdict !== b.verdict).length;
      const [a, b] = [0, 1].map((at) => (100 * add(both, (marks) => marks[at].awarded_score)) / add(both, (marks) => marks[at].max_score));
      moves.push(b - a);
    }
    const said = file.changes.find((change) => change.pair === pair);
    assert.deepEqual([said.answers, said.lines, said.changed], [answers.size, lines, changed], pair);
    near(said.average, add(moves) / moves.length, 0.02, `${pair}: how far the average went`);
    const sizes = moves.map(Math.abs).sort((a, b) => a - b);
    near(said.middle, sizes[95], 0.02, `${pair}: the middle move`);
    near(said.largest, sizes.at(-1), 0.02, `${pair}: the largest move`);
  };
  compare('excerpt-files', [1, 2]);
  compare('mini-larger', [2, 3]);
  compare('larger-sol', [3, 5]);
  compare('four-days', [4, 5]);
  assert.deepEqual(page.PAIRS.flatMap(({ pairs }) => pairs).map(({ pair, of }) => { const change = file.changes.find((one) => one.pair === pair); return [pair, page.ofHundred(change).toFixed(1), of(change.answers)]; }), [
    ['same-day', '4.5', '30 answers of experts'], ['four-days', '5.2', '191 answers of gpt-5.2-chat'], ['weeks', '5.3', '20 answers of gpt-5.6-sol'],
    ['mini-larger', '13.5', 'the same 191 answers'], ['larger-sol', '12.3', 'the same 191, and a changed program'], ['excerpt-files', '28.1', 'the same 191, and new instructions'],
  ]);
  // What the note under the bars says of the first three.
  const again = page.PAIRS[0].pairs.map(({ pair }) => file.changes.find((change) => change.pair === pair));
  assert.ok(again.every(({ average, middle }) => Math.abs(average) < 1 && middle >= 0.5 && middle < 1.5));
});

test('the facts that come from the note keep the form in which the page says them', () => {
  assert.equal(file.experts.scores.length, 185);
  assert.equal(file.experts.day, '2026-08-31');
  const scores = file.experts.scores.map(([, score]) => score);
  assert.deepEqual([page.mean(scores).toFixed(1), page.middle(scores).toFixed(1), scores.filter((score) => score === 0).length], ['79.5', '84.2', 1]);
  const known = new Set(file.checklists.map(([id]) => id));
  assert.ok(file.experts.scores.every(([id]) => known.has(id)));
  assert.deepEqual(file.second, { judge: 'gpt-6.3-astra', own: { answers: 12, less: 3.24 }, other: { answers: 11, less: 2.54 } });
  assert.deepEqual(file.setAside, [26, 804]);
});

// ── A grading of another kind ──

const sources = await readSources();
const LATER = 'exp906_a_model_full220';
/** Builds with some sources changed, and gives back what the console was told too. */
function build(change = {}) {
  const said = [];
  const { warn } = console;
  console.warn = (message) => said.push(message);
  try { return { file: buildJudging({ ...sources, ...change }), said: said.join('\n') }; } finally { console.warn = warn; }
}
/** exp059 once more under another name, as a composed result of next week: no single day, and no line of its own. */
function withFull(more = {}) {
  const old = sources.index.find(({ id }) => id === rowOf('exp059').grade);
  const next = { ...old, id: LATER, experiment_id: LATER, inference_model: 'gpt-6.2-astra', graded_at: null, composite: { ...old.composite, graded_at_range: null }, ...more };
  const run = sources.runs.find(({ run: id }) => id === 'exp059');
  return { index: [...sources.index, next], runs: [{ ...run, run: 'exp906', grade: LATER, model: 'gpt-6.2-astra', judge: next.judge_model, different: 'The Codex command-line tool.' }, ...sources.runs] };
}

test('the published file is what the sources give, and it says nothing new on the console', () => {
  const { file: again, said } = build();
  assert.deepEqual(JSON.parse(JSON.stringify(again)), file);
  assert.equal(said, '');
});

test('a grading that brings something new never stops the build', () => {
  const full = build(withFull());
  const row = full.file.gradings.find(({ run }) => run === 'exp906');
  assert.deepEqual([row.date, row.read, row.marks, words.daysOf(row)], ['', rowOf('exp059').read, [], '–']);
  assert.match(full.said, /exp906: no record says when it was judged/);
  assert.equal(full.file.gradings.filter(({ why, tasks }) => !why && tasks === 220).length, open.filter(({ tasks }) => tasks === 220).length + 1);

  const second = build(withFull({ judge_model: 'gpt-6.3-astra' }));
  assert.match(second.said, /more than one judge: .*gpt-6\.3-astra/);
  assert.match(words.judgeWords(page.inList(second.file.gradings)), new RegExp(`^${open.length} gradings have gpt-5\\.6-sol as the judge and 1 has gpt-6\\.3-astra\\.`));

  const other = build(withFull({ rubric: { ...sources.index[0].rubric, commit_sha: 'another' } }));
  assert.equal(other.file.oneChecklist, false);
  assert.match(other.said, /exp906: judged against another version of the checklists/);

  // A line of the example that loses its mark.
  const unmarked = (id) => new Map([...sources.fileOf(id)].map(([task, row]) => [task, task === EXAMPLE.task ? { ...row, items: row.items.map((line, at) => (at ? line : { ...line, verdict: 'judge_error' })) } : row]));
  const moved = build({ fileOf: unmarked });
  assert.equal(moved.file.example, null);
  assert.match(moved.said, /no longer a whole checklist with a score near 80/);

  const later = build({ index: sources.index.map((grade) => (grade.id === AGAIN[0].grade ? { ...grade, id: `${grade.id}-later`, graded_at: '2027-01-02T00:00:00Z' } : grade)).concat(sources.index.find(({ id }) => id === AGAIN[0].grade)) });
  assert.match(later.said, /the answers of exp003 were judged again/);
});

test('two of our own files that contradict each other stop the build', () => {
  const row = rowOf('exp049');
  const changed = (more) => ({ index: sources.index.map((grade) => (grade.id === row.grade ? { ...grade, ...more(grade) } : grade)) });
  assert.throws(() => build(changed((grade) => ({ summary: { ...grade.summary, avg_score_pct: grade.summary.avg_score_pct + 0.5 } }))), /exp049: its rows give an average of/);
  assert.throws(() => build(changed((grade) => ({ summary: { ...grade.summary, total_tasks: 21 } }))), /exp049: 20 read, 0 as 0 and 0 without a score are not its 21 tasks/);
  assert.throws(() => build({ index: [...sources.index, sources.index[0]] }), /stands in the index twice/);
  assert.throws(() => build({ index: sources.index.filter(({ id }) => id !== AGAIN[1].grade) }), /is missing, and the page compares it/);
  assert.throws(() => build({ runs: sources.runs.map((run) => (run.run === 'exp049' ? { ...run, score: 1 } : run)) }), /exp049: the list of runs has 1 over 20/);
  assert.throws(() => build({ runs: sources.runs.filter(({ run }) => run !== 'exp049') }), /exp049 is not in the list of runs/);
  const another = new Map([...sources.fileOf(row.grade)].map(([id, task], at) => [id, at ? task : { ...task, items: task.items.map((line, first) => (first ? line : { ...line, max_score: line.max_score + 1 })) }]));
  assert.throws(() => build({ fileOf: (id) => (id === row.grade ? another : sources.fileOf(id)) }), /exp049: another checklist for .+ although it names the same version of the data set/);
});

test('the build makes the file, the page loads it alone, and this test runs in the deploy gate', async () => {
  const { scripts } = await json('package.json');
  for (const name of ['aggregate', 'predev', 'prebuild']) {
    const steps = [...scripts[name].matchAll(/scripts\/(aggregate-[a-z-]+)\.mjs/g)].map(([, step]) => step);
    for (const before of ['aggregate-grades', 'aggregate-results', 'aggregate-runs']) assert.ok(steps.indexOf(before) >= 0 && steps.indexOf(before) < steps.indexOf('aggregate-judging'), `${name}: ${before} comes first`);
  }
  assert.match(scripts['test:aggregate:prepared'], /gradings-data\.test\.mjs/);
  assert.match(await text('.github/workflows/deploy.yml'), /test:gradings-page-browser:dist/);
  const parts = await Promise.all((await readdir(join(ROOT, 'src/components/gradings'))).map((name) => text(`src/components/gradings/${name}`)));
  assert.ok(parts.every((source) => !/useGrades|grades-index/.test(source)), 'the index of all gradings has 5 MB, and the page does not need it');
});
