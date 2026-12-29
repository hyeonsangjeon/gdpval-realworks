/**
 * A measurement made of four runs is not one run.
 *
 * GPT-5.6 Sol's 220 tasks were solved and graded in four stages:
 * exp037_sol_first25 + exp039_sol_next98 + exp040_sol_last97, then
 * exp041_sol_retry10 re-solved the ten tasks the first three lost to Azure.
 * The dashboard shows them as one entry, exp042_sol_full220, composed offline:
 *
 *   - the leaderboard row is `batch-runner/results/exp042_sol_full220/report/report_data.json`,
 *     rebuilt byte for byte by `scripts/compose_sol220_report.py` (held there by
 *     `scripts/__tests__/test_compose_sol220_report.py`);
 *   - the grade card is built by `aggregate-grades.mjs` from the parts file
 *     `data/grades/_composite/exp042_sol_full220.json` and the four stage grades.
 *
 * What this file holds the build to: every figure the entry shows is the
 * readout's figure (`batch-runner/docs/run_records/sol220_readout_20261128/`),
 * recomputed from the rows rather than copied; the card carries compact rows,
 * not the stages' item rows; the stage cards it hides are exactly its parts and
 * exp036's pilot is not one of them; each row says which run holds its files;
 * and no dollar figure crosses a booking basis.
 *
 * Reads committed files and the built `public/generated/` (written by
 * `pretest:aggregate`, or the deploy job's aggregate step). Nothing here
 * reaches the network.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { composeGrades, processGradesFile } from '../aggregate-grades.mjs';
import { validateComposedReport, withProjectedCost } from '../aggregate-reports.mjs';
import {
  COMPOSED_PART_GRADE_IDS,
  composedEntryOfGradeId,
} from '../../src/lib/officialExperimentScope.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const COMPOSED_ID = 'exp042_sol_full220';
const READOUT_DIR = join(ROOT, 'batch-runner', 'docs', 'run_records', 'sol220_readout_20261128');
const READOUT_MD = `${READOUT_DIR}.md`;
const SPEC_PATH = join(ROOT, 'data', 'grades', '_composite', `${COMPOSED_ID}.json`);
const PAYLOAD_PATH = join(ROOT, 'batch-runner', 'results', COMPOSED_ID, 'report', 'report_data.json');
const GENERATED = join(ROOT, 'public', 'generated');
const HF = 'https://huggingface.co/datasets';
const PRICE_TABLE = 'b01b384c532b1457804e3a77713d2b079b06b363a5ff3b8b939fe65a4cb30b4e';

/** The readout's 「재현 방법」 1 table: dataset revision per stage. */
const PINNED = {
  exp037_sol_first25: 'a996421bd618fbc3ccb200b9486423c6be91de4f',
  exp039_sol_next98: 'ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06',
  exp040_sol_last97: 'e8048ec75f0c582bce29c0f7263c76e6926bbbc9',
  exp041_sol_retry10: '08ac4b300b78c0c7f56a20a23d3e6746adacf377',
};

/** Keys that would carry booked USD. None may appear in what the page reads. */
const MONEY_KEYS = new Set([
  'usd', 'by_basis', 'committed_usd', 'solve_usd', 'grading_usd', 'ceiling_usd', 'booked_usd', 'known_booked_usd',
]);

/**
 * Dollar keys outside the places they may stand. A cost receipt (anything under
 * a `problem_solving_cost` or `grading_cost` key) is priced usage, not a
 * booking. `conservative_cost_usd` is each row's booked solve USD, copied
 * verbatim from its part, and may stand only at
 * task_results[*].observability.budget_metrics; anywhere else it would be a
 * figure built from bookings on two bases.
 */
const RECEIPT_KEYS = new Set(['problem_solving_cost', 'grading_cost']);
const ROW_BOOKING_PATH = 'task_results.*.observability.budget_metrics.conservative_cost_usd';
function dollarKeysOutOfPlace(node, path = []) {
  const out = [];
  if (Array.isArray(node)) {
    for (const v of node) out.push(...dollarKeysOutOfPlace(v, [...path, '*']));
  } else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      const here = [...path, k];
      if (k === 'usd' || k.endsWith('_usd')) {
        if (k === 'conservative_cost_usd') {
          if (here.join('.') !== ROW_BOOKING_PATH) out.push(here.join('.'));
        } else if (!path.some((p) => RECEIPT_KEYS.has(p))) {
          out.push(here.join('.'));
        }
      }
      out.push(...dollarKeysOutOfPlace(v, here));
    }
  }
  return out;
}

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const sha256 = (text) => createHash('sha256').update(text).digest('hex');

const withRetry = readJson(join(READOUT_DIR, 'with_retry.json'));
const firstAttempt = readJson(join(READOUT_DIR, 'first_attempt.json'));
const spec = readJson(SPEC_PATH);
const committedPayload = readJson(PAYLOAD_PATH);

function partEntries() {
  return spec.parts.map((part) => {
    const file = `${part.grade_id}.json`;
    return { file, content: readFileSync(join(ROOT, 'data', 'grades', file), 'utf8') };
  });
}

/** The composed card, built in this process from the four committed stage grades. */
function inProcessCard() {
  const entries = partEntries();
  const results = entries.map(({ file, content }) => processGradesFile(file, JSON.parse(content)));
  const [card] = composeGrades([{ file: `${COMPOSED_ID}.json`, spec }], entries, results);
  return { card, results };
}

function keysDeep(node, out = []) {
  if (Array.isArray(node)) node.forEach((v) => keysDeep(v, out));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      out.push(k);
      keysDeep(v, out);
    }
  }
  return out;
}

async function loadTs(relPath) {
  const require = createRequire(join(ROOT, 'package.json'));
  const esbuild = require('esbuild');
  const source = await readFile(join(ROOT, relPath), 'utf8');
  const { code } = await esbuild.transform(source, { loader: 'ts', format: 'esm', target: 'node18' });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

async function indexEntry() {
  const index = JSON.parse(await readFile(join(GENERATED, 'reports-index.json'), 'utf8'));
  const entry = index.reports.find((r) => r.short_id === 'exp042');
  assert.ok(entry, 'reports-index.json has no exp042 entry');
  return { index, entry };
}

// ── A. the composed card ──────────────────────────────────────────────────

test("the composed card is the readout's with-retry 220, recomputed from the stage grade rows", () => {
  const { card } = inProcessCard();
  const s = card.summary;
  assert.equal(s.total_tasks, 220);
  assert.equal(s.graded_tasks, 213);
  assert.equal(s.error_tasks, 7);
  assert.equal(s.avg_score_pct, 86.46);
  assert.equal(s.avg_score_pct, withRetry.summary.score_judged_only);
  assert.equal(s.graded_tasks, withRetry.tasks.filter((t) => t.cause === 'judged').length);
  assert.equal(
    s.error_tasks,
    Object.values(withRetry.summary.zeros_by_cause).reduce((a, b) => a + b, 0),
  );
  assert.equal(s.ci_pct, 1.93);
  assert.deepEqual([s.perfect_score, s.partial_score, s.zero_score], [16, 195, 2]);
  assert.equal(card.composite.with_retry.avg_score_pct_fixed_denominator, 83.71);
  assert.equal(
    card.composite.with_retry.avg_score_pct_fixed_denominator,
    withRetry.summary.score_fixed_denominator,
  );
  assert.equal(s.headline_support.supported, true);
});

test('the first attempt is on the same card', () => {
  const { card } = inProcessCard();
  const fa = card.composite.first_attempt;
  assert.deepEqual(
    [fa.total_tasks, fa.graded_tasks, fa.error_tasks, fa.avg_score_pct, fa.avg_score_pct_fixed_denominator],
    [220, 203, 17, 86.3, 79.63],
  );
  assert.equal(fa.avg_score_pct, firstAttempt.summary.score_judged_only);
  assert.equal(fa.avg_score_pct_fixed_denominator, firstAttempt.summary.score_fixed_denominator);
  assert.equal(fa.graded_tasks, firstAttempt.tasks.filter((t) => t.cause === 'judged').length);
});

test("the seven unscored rows are the readout's causes, and all seven are outside 86.46", () => {
  const { card } = inProcessCard();
  // The grade page names each unscored task's cause from its row and files a
  // row by its own error flag. These are the rows it reads.
  const outcomeOf = new Map(card.tasks.map((t) => [t.task_id, t]));
  const expected = { content_filter: 'no_deliverable', grader_other: 'grading_error', grader_refusal: 'not_selected' };
  const unjudged = withRetry.tasks.filter((t) => t.cause !== 'judged');
  assert.equal(unjudged.length, 7);
  for (const t of unjudged) {
    const row = outcomeOf.get(t.task_id);
    assert.equal(row.outcome, expected[t.cause], t.task_id);
    assert.equal(row.error, true, `${t.task_id} is counted in the judged-only average`);
  }
  // The only unjudged zero inside 86.46 is the format_unmet row.
  const unjudgedZeros = card.tasks.filter((t) => !t.error && ['format_unmet', 'inference_failed', 'no_deliverable'].includes(t.outcome));
  assert.deepEqual(unjudgedZeros.map((t) => t.task_id.slice(0, 8)), ['a95a5829']);
});

test('the card names no single grading config or time: four gradings over two weeks', () => {
  const { card } = inProcessCard();
  assert.equal(card.judge.config_name, null);
  assert.equal(card.judge.config_hash, null);
  assert.equal(card.judge.model, 'gpt-5.6-sol');
  assert.equal(card.graded_at, null);
  const times = partEntries().map((e) => JSON.parse(e.content).graded_at).sort();
  assert.deepEqual(card.composite.graded_at_range, { first: times[0], last: times.at(-1) });
});

test("every row is the readout's row from the part that holds it", () => {
  const { card } = inProcessCard();
  assert.deepEqual(card.tasks.map((t) => t.task_id), withRetry.tasks.map((t) => t.task_id));
  card.tasks.forEach((row, i) => {
    const readout = withRetry.tasks[i];
    assert.equal(row.part, readout.stage, row.task_id);
    assert.equal(Boolean(row.error), readout.cause !== 'judged', row.task_id);
    if (!row.error) {
      const pct = row.pct_exact ?? row.avg_score * 100;
      assert.ok(Math.abs(pct - readout.pct) < 1e-6, `${row.task_id}: ${pct} vs ${readout.pct}`);
    }
  });
});

test("the retry replaced exactly the readout's ten, and only rows nobody judged", () => {
  const { card } = inProcessCard();
  const listed = withRetry.summary.retried_after_infrastructure_or_unclassified_zero.map((e) => ({
    task_id: e.task_id, replaced_part: e.replaced_stage, replaced_cause: e.replaced_cause,
  }));
  assert.deepEqual(card.composite.retry_replaces, listed);
  assert.deepEqual(card.composite.superseded, {
    rows: 10,
    by_part: { exp039_sol_next98: 4, exp040_sol_last97: 6 },
  });
});

test("the card carries compact rows, not the stages' item rows", () => {
  const { card } = inProcessCard();
  assert.equal(card.tasks_v1, undefined);
  assert.equal(card.summary_v1, undefined);
  assert.equal(card.schema_version, null);
  assert.equal(card.tasks.length, 220);
  const size = JSON.stringify(card, null, 2).length;
  assert.ok(size < 1_000_000, `the composed card is ${size} bytes pretty`);
});

test('the grading cost counts all 230 graded rows', () => {
  const { card, results } = inProcessCard();
  const g = card.cost_summary.grading_cost;
  assert.equal(g.total_tasks, 230);
  assert.equal(g.failed_task_count, 17);
  assert.equal(g.status, 'partial');
  assert.equal(g.estimated_cost_usd, null);
  assert.equal(g.price_table_sha256, PRICE_TABLE);
  for (const key of ['total_tasks', 'receipt_tasks', 'measured_tasks', 'complete_tasks', 'partial_tasks',
    'unavailable_tasks', 'not_run_tasks', 'failed_task_count', 'failed_measured_tasks']) {
    const parts = results.reduce((n, r) => n + r.cost_summary.grading_cost[key], 0);
    assert.equal(g[key], parts, `grading_cost.${key}`);
  }
});

test('the parts are the sealed stage grades the readout names', () => {
  const md = readFileSync(READOUT_MD, 'utf8');
  const sealed = new Map(
    [...md.matchAll(/^([0-9a-f]{64}) {2}data\/grades\/(exp0\d\d_[a-z0-9_]+)__…__v2\.2\.json$/gm)]
      .map((m) => [m[2], m[1]]),
  );
  assert.equal(sealed.size, 4);
  for (const part of spec.parts) {
    assert.equal(part.grade_sha256, sealed.get(part.experiment_id), part.experiment_id);
    const content = readFileSync(join(ROOT, 'data', 'grades', `${part.grade_id}.json`), 'utf8');
    assert.equal(sha256(content), part.grade_sha256, part.grade_id);
  }
  assert.equal('tasks' in spec, false);
  assert.equal('summary' in spec, false);
  assert.equal(spec.schema_version, 'composite-grade-v1');
  assert.deepEqual(spec.parts.map((p) => p.role), ['first_attempt', 'first_attempt', 'first_attempt', 'retry']);
  assert.deepEqual(spec.retry_replaces, committedPayload.meta.composition.retry_replaces);
});

test('the build published the card', async () => {
  const { card } = inProcessCard();
  const published = JSON.parse(await readFile(join(GENERATED, 'grades', `${COMPOSED_ID}.json`), 'utf8'));
  // `run_short_id` is the link to the run's own page. The build adds it from the reports index.
  const { coverage, run_short_id: runPage, ...rest } = published;
  const { coverage: _inProcess, ...expected } = card;
  assert.deepEqual(rest, JSON.parse(JSON.stringify(expected)));
  assert.deepEqual(coverage, { grade_tasks: 220, corpus_tasks: 220, is_partial_corpus: false });
  assert.equal(runPage, 'exp042');
  const index = JSON.parse(await readFile(join(GENERATED, 'grades-index.json'), 'utf8'));
  assert.equal(index.filter((g) => g.id === COMPOSED_ID).length, 1);
});

// ── B. what the default grading view hides ────────────────────────────────

test("the hidden parts are exactly the composites' parts", () => {
  const folder = join(ROOT, 'data', 'grades', '_composite');
  const listed = readdirSync(folder).filter((file) => file.endsWith('.json'))
    .map((file) => readJson(join(folder, file)))
    .flatMap(({ id, parts }) => parts.map((part) => [part.grade_id, id]));
  assert.deepEqual([...COMPOSED_PART_GRADE_IDS].sort(), listed.sort());
  // exp042's are among them, in the order its parts file gives.
  assert.deepEqual(
    [...COMPOSED_PART_GRADE_IDS].filter(([, owner]) => owner === spec.id).map(([id]) => id),
    spec.parts.map((p) => p.grade_id),
  );
  for (const part of spec.parts) assert.equal(composedEntryOfGradeId(part.grade_id), spec.id);
});

test('exp036 is not a part', () => {
  for (const id of COMPOSED_PART_GRADE_IDS.keys()) assert.equal(id.startsWith('exp036'), false, id);
  for (const part of spec.parts) assert.equal(part.experiment_id.startsWith('exp036'), false);
});

// ── C. the leaderboard entry ──────────────────────────────────────────────

test('exp042 is one leaderboard row served from this build', async () => {
  const { index, entry } = await indexEntry();
  assert.equal(entry.served_locally, true);
  assert.equal(entry.meta.publication_plan, 'composed_from_parts');
  const s = entry.summary;
  assert.deepEqual(
    [s.total_tasks, s.success_count, s.error_count, s.success_rate_pct, s.retried_count],
    [220, 215, 5, 97.7, 0],
  );
  const rows = index.cross_experiment.experiments.filter((e) => e.short_id === 'exp042');
  assert.equal(rows.length, 1);
  const [row] = rows;
  assert.deepEqual(
    {
      success_rate_pct: row.success_rate_pct, total_tasks: row.total_tasks, success_count: row.success_count,
      retried_count: row.retried_count, report_scope: row.report_scope, date: row.date,
    },
    {
      success_rate_pct: 97.7, total_tasks: 220, success_count: 215,
      retried_count: 0, report_scope: 'self_assessed_pre_grading', date: '2026-11-27',
    },
  );
  // The Trends and Execution Errors tabs read these to label the date as a
  // range, the duration as a sum, and the retries as another run's.
  assert.deepEqual(row.composed, {
    parts: 4,
    first_date: '2026-11-10',
    last_date: '2026-11-27',
    duration_is_sum: true,
    retry_parts: ['exp041_sol_retry10'],
    retry_rows: 10,
    retry_recovered: 10,
    first_attempt_error_count: 15,
    error_count: 5,
  });
  // A row carries it exactly when its report was composed.
  const composed = new Set(index.reports
    .filter((r) => r.meta.publication_plan === 'composed_from_parts').map((r) => r.short_id));
  const others = index.cross_experiment.experiments.filter((e) => e.short_id !== 'exp042');
  assert.ok(others.some((other) => !composed.has(other.short_id)));
  for (const other of others) assert.equal('composed' in other, composed.has(other.short_id), other.short_id);
});

test('where one run\'s date, duration and retries would go, a composed row says what they are', async () => {
  const lib = await loadTs('src/lib/composedReport.ts');
  const { index } = await indexEntry();
  const [row] = index.cross_experiment.experiments.filter((e) => e.short_id === 'exp042');
  assert.equal(lib.composedDateLabel(row.composed, row.date), '2026-11-10 – 2026-11-27');
  assert.equal(lib.composedDurationLabel(row.composed, row.duration), 'Σ 4 runs 2100m 36s');
  const note = lib.crossRunRetryNote(row.composed);
  for (const piece of ['exp041', '10 first-attempt failures', '10/10', '15 → 5']) assert.ok(note.includes(piece), `${piece} not in: ${note}`);
  const labels = lib.composedRunLabels(committedPayload.meta);
  assert.deepEqual([labels.date, labels.duration], ['2026-11-10 – 2026-11-27', 'Σ 4 runs 2100m 36s']);
  assert.equal(lib.composedRunLabels({ experiment_id: 'exp027_x', date: '2026-01-01', duration: '1m' }), null);
});

test('its figures add up to its rows', async () => {
  const payload = JSON.parse(await readFile(join(GENERATED, 'reports', 'exp042.json'), 'utf8'));
  assert.equal(payload.sector_breakdown.reduce((n, s) => n + s.total, 0), 220);
  assert.equal(payload.sector_breakdown.reduce((n, s) => n + s.success, 0), 215);
  assert.deepEqual(
    payload.error_tasks.map((e) => e.task_id),
    payload.task_results.filter((r) => r.status === 'error').map((r) => r.task_id),
  );
  const { readFileGenerationRate } = await loadTs('src/components/dashboard/fileGenerationReading.ts');
  const reading = readFileGenerationRate(payload.file_generation, 'succeeded');
  assert.equal(reading.standing, 'measured');
  assert.equal(reading.value, '97.8%');
  assert.equal(
    payload.cost_summary.problem_solving_cost.total_tasks,
    payload.task_results.length + payload.superseded_attempts.length,
  );
});

test("it names its parts and each row's part", async () => {
  const { entry } = await indexEntry();
  assert.deepEqual(
    Object.fromEntries(entry.meta.parts.map((p) => [p.experiment_id, p.revision])),
    PINNED,
  );
  const ids = new Set(entry.meta.parts.map((p) => p.experiment_id));
  for (const row of committedPayload.task_results) assert.ok(ids.has(row.part), row.task_id);
});

test('no money crosses a basis', async () => {
  const { entry } = await indexEntry();
  const found = keysDeep(entry).filter((k) => MONEY_KEYS.has(k));
  assert.deepEqual(found, []);
  // The index entry carries no rows, so no booking may appear in it at all;
  // the committed payload carries them only where step 6 put them.
  assert.deepEqual(dollarKeysOutOfPlace(entry), []);
  assert.deepEqual(dollarKeysOutOfPlace(committedPayload), []);
  assert.equal(
    committedPayload.task_results.filter((r) => 'conservative_cost_usd' in r.observability.budget_metrics).length,
    220,
  );
  // NEGATIVE CONTROL: a total of the row bookings, wherever it is put, is caught.
  const planted = structuredClone(committedPayload);
  planted.summary.conservative_cost_usd = 1;
  planted.meta.composition.solve_total_usd = 1;
  planted.superseded_attempts[0].conservative_cost_usd = 1;
  assert.deepEqual(dollarKeysOutOfPlace(planted).sort(), [
    'meta.composition.solve_total_usd',
    'summary.conservative_cost_usd',
    'superseded_attempts.*.conservative_cost_usd',
  ]);
  const plantedEntry = structuredClone(entry);
  plantedEntry.cost_summary.conservative_cost_usd = 1;
  assert.deepEqual(dollarKeysOutOfPlace(plantedEntry), ['cost_summary.conservative_cost_usd']);
  assert.deepEqual(Object.keys(entry.cost_summary), ['problem_solving_cost']);
  for (const [basis, parts] of Object.entries(entry.meta.composition.booking_bases)) {
    assert.ok(parts.every((p) => typeof p === 'string'), basis);
  }
});

// ── D. links: each file into the run that holds it ────────────────────────

test("a composed row's files resolve into its part's dataset at the pinned revision", async () => {
  const lib = await loadTs('src/lib/composedReport.ts');
  const meta = committedPayload.meta;
  assert.equal(lib.isComposedReport(meta), true);
  assert.equal(
    lib.deliverableBase(HF, meta, { part: 'exp039_sol_next98' }),
    `${HF}/exp039_sol_next98/resolve/${PINNED.exp039_sol_next98}`,
  );
  // An ordinary report keeps the URL it always had.
  assert.equal(
    lib.deliverableBase(HF, { experiment_id: 'exp027_x', publication_plan: 'step7_upload_requested' }, {}),
    `${HF}/exp027_x/resolve/main`,
  );
  // A row whose part is not listed gets no link, never one into a dataset that does not exist.
  assert.equal(lib.deliverableBase(HF, meta, { part: 'exp999_unknown' }), null);
  assert.equal(lib.deliverableBase(HF, meta, {}), null);
});

test('the dataset buttons and the readout link', async () => {
  const lib = await loadTs('src/lib/composedReport.ts');
  const meta = committedPayload.meta;
  assert.deepEqual(
    lib.partDatasetLinks(HF, meta).map((l) => l.href),
    Object.entries(PINNED).map(([id, rev]) => `${HF}/${id}/tree/${rev}`),
  );
  assert.equal(
    lib.readoutUrl(meta),
    `${lib.REPO_BLOB_MAIN}/batch-runner/docs/run_records/sol220_readout_20261128.md`,
  );
  assert.equal(lib.shortPartId('exp039_sol_next98'), 'exp039');
  assert.equal(lib.roleLabel('retry'), 'Retry');
});

// ── E. the aggregator refuses a composed report it cannot link ────────────

test('validateComposedReport accepts the committed payload', () => {
  validateComposedReport(withProjectedCost(committedPayload), 'local');
});

test('validateComposedReport refuses what the page could not link', () => {
  const clone = () => JSON.parse(JSON.stringify(committedPayload));
  const cases = [
    ['composed without parts', (r) => { delete r.meta.parts; }, 'local', /meta\.parts must list/],
    ['a short revision', (r) => { r.meta.parts[0].revision = 'a996421'; }, 'local', /40-hex dataset revision/],
    ['a row with an unlisted part', (r) => { r.task_results[0].part = 'exp999_x'; }, 'local', /is not a listed part/],
    ['parts on a published report', (r) => { r.meta.publication_plan = 'step7_upload_requested'; }, 'local',
      /carries parts but does not declare composed_from_parts/],
    ['a composed report from the hub', () => {}, 'hf', /has no hub copy of its own/],
  ];
  for (const [name, mutate, source, message] of cases) {
    const report = clone();
    mutate(report);
    assert.throws(() => validateComposedReport(report, source), message, name);
  }
});
