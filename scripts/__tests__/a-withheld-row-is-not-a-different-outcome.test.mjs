/**
 * A withheld row is the same outcome with its names taken out.
 *
 * batch-runner/scripts/withheld_tasks.py replaces every content-derived string
 * of an owner-withheld task (exp044's 0818571f) before the grade is committed:
 * file names become withheld-file-NN, target ids withheld-target-NN, evidence
 * "withheld". The dashboard must still say what happened to the task. Its
 * outcome is read from those very fields (selection-outcome.mjs): the number of
 * candidate files, the failed_to_generate placeholder stem, the selector's
 * wrong-format message. A redaction that moved any of them would publish a
 * different outcome under the same score.
 *
 * The fixture pair is synthetic. withheld-row.redacted.json is exactly what
 * the Python redaction writes for withheld-row.normal.json; the Python side
 * (tests/test_withheld_tasks.py) fails if the two drift apart.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { processGradesFile } from '../aggregate-grades.mjs';

const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const load = (name) => JSON.parse(readFileSync(join(FIXTURES, `withheld-row.${name}.json`), 'utf8'));

const normal = processGradesFile('withheld-row.json', load('normal'));
const redacted = processGradesFile('withheld-row.json', load('redacted'));
const rows = (record) => new Map(record.tasks_v1.map((t) => [t.task_id, t]));

test('every row keeps its outcome, its score and its file count', () => {
  const before = rows(normal);
  const after = rows(redacted);
  assert.equal(after.size, before.size);
  for (const [taskId, row] of before) {
    const other = after.get(taskId);
    for (const key of ['outcome', 'reached_judge', 'required_formats', 'format_demand', 'pct', 'error',
      'selection_status']) {
      assert.deepEqual(other[key], row[key], `${taskId}: ${key}`);
    }
    assert.equal(other.candidate_files.length, row.candidate_files.length, `${taskId}: candidate_files`);
  }
  // The four branches the fixture exists for.
  assert.deepEqual([...after.values()].map((t) => t.outcome),
    [...before.values()].map((t) => t.outcome));
  assert.equal(new Set([...after.values()].map((t) => t.outcome)).size, 4);
});

test('the headline and the outcome summary do not move', () => {
  assert.deepEqual(redacted.summary, normal.summary);
  for (const key of Object.keys(normal)) {
    if (key === 'tasks_v1' || key === 'tasks') continue;
    assert.deepEqual(redacted[key], normal[key], key);
  }
});

test('no name from the original row reaches the dashboard', () => {
  const published = JSON.stringify(redacted.tasks_v1);
  for (const name of ['Listing Summary', 'photo_3', 'map export', 'Example Street', 'listing_photo_3',
    'listing_summary', 'open_listing_page', 'storefront', 'brief.pdf', 'two workbooks']) {
    assert.ok(!published.includes(name), name);
  }
  for (const row of redacted.tasks_v1) {
    assert.equal(row.public_redaction.schema, 'withheld-task-content-v1');
    for (const file of row.candidate_files) {
      assert.match(file, /^(?:failed_to_generate-)?withheld-file-\d{2}$/);
    }
  }
});

test('the aggregate contract run includes this file', () => {
  const pkg = JSON.parse(readFileSync(join(FIXTURES, '..', '..', '..', 'package.json'), 'utf8'));
  assert.match(pkg.scripts['test:aggregate:prepared'], /a-withheld-row-is-not-a-different-outcome\.test\.mjs/);
});
