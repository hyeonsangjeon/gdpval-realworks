// C9 (2026-12-15): `grades-index.json` was 157 MB, 97% of it `tasks_v1` — one
// row per rubric item — which only a grade's own page reads. Every tab,
// experiment page and grade page fetched the whole file uncached to read
// summary fields. The index row now leaves `tasks_v1` out; the build still
// writes each grade's whole record to `generated/grades/<id>.json`, and
// `/grades/:gradeId` reads that file.
//
// These tests hold the two files to each other: a row is its record without
// DETAIL_ONLY_FIELDS, field for field and in the same order, so the tab, the
// experiment page and the grade page cannot show different numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DETAIL_ONLY_FIELDS, indexRowOf } from '../aggregate-grades.mjs';
import {
  OFFICIAL_GRADE_IDS,
  OFFICIAL_TASK_COUNT,
  isComposedPartGradeId,
  isHiddenDiagnosticExperimentId,
  isPartialCorpusGrade,
  isSmokeExperimentId,
  isSupersededGradeId,
} from '../../src/lib/officialExperimentScope.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const GENERATED = join(ROOT, 'public', 'generated');
const INDEX = join(GENERATED, 'grades-index.json');
// 157 MB before C9, about 3 MB after. A grade on 220 tasks adds well under
// 1 MB to the index; a jump past this means item rows came back.
const INDEX_LIMIT_BYTES = 16 * 1024 * 1024;

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));

test('indexRowOf drops only the detail fields, in order, and leaves its input alone', () => {
  assert.deepEqual([...DETAIL_ONLY_FIELDS], ['tasks_v1']);
  const record = { id: 'g', label: 'L', tasks: [{ task_id: 't' }], tasks_v1: [{ item: 1 }], summary: { a: 1 } };
  const before = JSON.stringify(record);
  const row = indexRowOf(record);
  assert.deepEqual(Object.keys(row), ['id', 'label', 'tasks', 'summary']);
  assert.equal(row.tasks, record.tasks);
  assert.equal(JSON.stringify(record), before);
  assert.deepEqual(indexRowOf({ id: 'composite', tasks: [] }), { id: 'composite', tasks: [] });
});

test('each index row is its grade file without tasks_v1', async () => {
  const index = await readJson(INDEX);
  assert.ok(index.length >= 31, `the index lists ${index.length} grades`);
  let withItems = 0;
  for (const row of index) {
    assert.equal('tasks_v1' in row, false, `${row.id}: the index row carries tasks_v1`);
    assert.ok(Array.isArray(row.tasks), `${row.id}: the index row has no tasks array`);
    const detail = await readJson(join(GENERATED, 'grades', `${row.id}.json`));
    assert.equal(detail.id, row.id);
    if (Array.isArray(detail.tasks_v1) && detail.tasks_v1.length > 0) withItems += 1;
    const expected = indexRowOf(detail);
    assert.deepEqual(Object.keys(row), Object.keys(expected), `${row.id}: field order differs`);
    assert.deepEqual(row, expected, `${row.id}: the index row and the grade file disagree`);
  }
  // Teeth: the grade files still carry the item rows the index left out.
  assert.ok(withItems >= 20, `only ${withItems} grade files carry tasks_v1`);
});

test('the index stays small (C9)', async () => {
  const { size } = await stat(INDEX);
  assert.ok(
    size < INDEX_LIMIT_BYTES,
    `grades-index.json is ${size} bytes. C9 took item rows out of it (157 MB -> 3 MB); a field only a grade page reads belongs in DETAIL_ONLY_FIELDS in scripts/aggregate-grades.mjs.`,
  );
});

test('the grade page reads its own file, and waits for no index', async () => {
  const page = await readFile(join(ROOT, 'src', 'pages', 'GradeDetail.tsx'), 'utf8');
  assert.match(page, /useGradeDetail\(/);
  assert.doesNotMatch(page, /grades\.find\(\(g\) => g\.id === gradeId\)/);
  // The index has 5 MB. A phone that opens a grading waited for it, and the page showed nothing until then.
  assert.doesNotMatch(page, /useGrades\(|grades-index/);
  assert.match(page, /data-testid="grade-load-error"/);

  const hook = await readFile(join(ROOT, 'src', 'hooks', 'useGradeDetail.ts'), 'utf8');
  for (const needle of ['generated/grades/', 'encodeURIComponent(', 'content-type', '!== gradeId', 'controller.abort()']) {
    assert.ok(hook.includes(needle), `useGradeDetail.ts lost ${needle}`);
  }

  const grades = await readFile(join(ROOT, 'src', 'hooks', 'useGrades.ts'), 'utf8');
  assert.match(grades, /export type GradeIndexRow = Omit<GradeResult, 'tasks_v1'>/);
  // No page of the dashboard loads the index any more. Each has a small file of its own.
  assert.doesNotMatch(grades, /fetch\(|useState/);

  const aggregator = await readFile(join(ROOT, 'scripts', 'aggregate-grades.mjs'), 'utf8');
  assert.match(aggregator, /JSON\.stringify\(index\.map\(indexRowOf\), null, 2\)/);
});

test('every OFFICIAL grade is a visible grade of all 220 tasks', async () => {
  const index = await readJson(INDEX);
  const byId = new Map(index.map((g) => [g.id, g]));
  assert.equal(OFFICIAL_GRADE_IDS.size, 4);
  for (const id of OFFICIAL_GRADE_IDS) {
    const g = byId.get(id);
    assert.ok(g, `${id} is official but not in the index`);
    assert.equal(g.summary.total_tasks, OFFICIAL_TASK_COUNT, `${id} is not a 220-task grade`);
    assert.equal(isPartialCorpusGrade(g), false, `${id} is a partial run`);
    assert.equal(isSupersededGradeId(id), false, `${id} is retired`);
    assert.equal(isComposedPartGradeId(id), false, `${id} is a part of a composed card`);
    assert.equal(isSmokeExperimentId(g.experiment_id) || isSmokeExperimentId(id), false, `${id} is a smoke run`);
    assert.equal(isHiddenDiagnosticExperimentId(g.experiment_id), false, `${id} is a diagnostic run`);
    assert.notEqual(g.grade_status, 'legacy_dummy', `${id} is demo data`);
  }
});
