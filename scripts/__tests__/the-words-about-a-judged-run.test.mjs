/**
 * What the page of a grading says about its run comes from two small files that the
 * build writes: gradings.json, and the grading's own file, which says where the
 * answers lie. Both are checked here against the sources that they were made from.
 */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { answersUrl } from '../aggregate-grades.mjs';
import { buildGradings } from '../aggregate-gradings.mjs';
import { loadOfficialFilter } from '../load-official-filter.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { hiddenGradeReason, isHiddenGrade } = await loadOfficialFilter();
const read = async (path) => JSON.parse(await readFile(join(ROOT, path), 'utf8'));
const [file, { runs }, grades, sentences] = await Promise.all(['public/generated/gradings.json', 'public/generated/runs.json', 'public/generated/grades-index.json', 'src/data/runDifferences.json'].map(read));

test('the file is the one that these sources give', () => {
  assert.deepEqual(buildGradings({ runs, grades }), file);
});

test('Node 20 can build the data of Results and of the gradings', async () => {
  // It cannot import a TypeScript file, so scripts/load-official-filter.mjs reads one for them.
  for (const script of ['aggregate-results', 'aggregate-gradings']) assert.doesNotMatch(await readFile(join(ROOT, 'scripts', `${script}.mjs`), 'utf8'), /\b(?:from|import)\s*\(?\s*['"][^'"\n]+\.tsx?['"]/, script);
});

test('the short name of every judged run leads to its one listed grading', () => {
  assert.ok(file.runs.length > 20);
  assert.equal(new Set(file.runs.map(({ run }) => run)).size, file.runs.length);
  const byId = new Map(grades.map((grade) => [grade.id, grade]));
  for (const { run, grade } of file.runs) {
    assert.equal(byId.get(grade)?.experiment_id.split('_')[0], run);
    // A run that a full one was put together from keeps the page of its own grading.
    assert.ok([null, undefined, 'composed_part'].includes(hiddenGradeReason(byId.get(grade))), run);
  }
  assert.ok(file.runs.find(({ run }) => run === 'exp059').grade.startsWith('exp059_'));
  // No listed grading is without its run.
  const found = new Set(file.runs.map(({ grade }) => grade));
  const names = new Set(file.runs.map(({ run }) => run));
  for (const grade of grades.filter((one) => !isHiddenGrade(one))) assert.ok(found.has(grade.id) || names.has(grade.experiment_id.split('_')[0]), grade.id);
});

test('a judged run brings its sentence, its days and what it finished', () => {
  const said = JSON.stringify(sentences);
  for (const { run, different, from, date, tasks, finished } of file.runs) {
    assert.ok(said.includes(JSON.stringify(different)) || /^One of the runs that exp\d+ was put together from\.$/.test(different), `${run}: ${different}`);
    assert.match(`${from} ${date}`, /^\d{4}-\d\d-\d\d \d{4}-\d\d-\d\d$/, run);
    assert.ok(finished > 0 && finished <= tasks, run);
  }
  // Two gradings of the same model on five tasks were told apart by nothing but a number.
  const five = file.runs.filter(({ tasks }) => tasks === 5);
  assert.ok(five.length > 3);
  assert.equal(new Set(five.map(({ different }) => different)).size, five.length);
});

test('a grading that was replaced or recomputed leads to the other one', () => {
  for (const grade of grades) {
    const other = file.links[grade.id];
    if (!other) continue;
    assert.ok(['superseded', 'derived'].includes(hiddenGradeReason(grade)), grade.id);
    assert.ok(grades.some(({ id }) => id === other) && other !== grade.id, grade.id);
  }
  assert.ok(Object.keys(file.links).length > 0);
});

test('the link to the answers leads to the published ones of the run', () => {
  const at = (repo, revision = 'abc') => answersUrl('exp900_some_run', { source_inference_repo_id: repo, source_inference_revision: revision });
  assert.equal(at('HyeonSang/exp900_some_run'), 'https://huggingface.co/datasets/HyeonSang/exp900_some_run/tree/abc');
  assert.equal(at('HyeonSang/exp900_some_run', null), 'https://huggingface.co/datasets/HyeonSang/exp900_some_run');
  // The name of a copy that is not public never reaches the page, and neither does its version.
  assert.equal(at('HyeonSang/exp900_some_run_private'), 'https://huggingface.co/datasets/HyeonSang/exp900_some_run');
  assert.equal(at('somebody/else'), null);
  assert.equal(at('HyeonSang/exp900_some_run_2'), null);
  assert.equal(at(null), null);
});

test('every listed grading says where its answers lie, and no built file names a copy that is not public', async () => {
  // The others have a page of their run, which leads there.
  for (const { id, experiment_id: run, dataset_url: url } of grades.filter((grade) => !isHiddenGrade(grade) && !grade.run_short_id)) assert.ok(url?.startsWith(`https://huggingface.co/datasets/HyeonSang/${run}`), `${id}: ${url}`);
  const folder = join(ROOT, 'public', 'generated');
  for (const path of (await readdir(folder, { recursive: true })).filter((name) => name.endsWith('.json'))) assert.doesNotMatch(await readFile(join(folder, path), 'utf8'), /HyeonSang\/\w*_private/, path);
});
