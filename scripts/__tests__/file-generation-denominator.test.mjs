// A file-generation rate divided by nothing must not be shown as a rate of
// nothing.
//
// `step5_validate` counts the tasks a run owed a file for and writes the count
// to `validate_stats.json`; `step6_report` copies it into `file_generation`,
// and the dashboard divides by it. Every reader wrote the division the same
// way —
//
//   needs_files_total > 0 ? ((files_succeeded / needs_files_total) * 100) : 0
//
// — and that `: 0` is the same glyph, on the same axis, as the value a run
// earns by failing every file it was asked for.
//
// Measured against this repository's published reports, all 26 of them:
//
//   * **4 runs publish `needs_files_total: 0`** — `exp013`, `exp014`, `exp025`
//     and `exp026`. Every one is a **full 220-task run**, and every one is
//     rendered today as a **0.0% file generation rate**. Their committed
//     `report.md` files carry the row verbatim: `| Successfully generated | 0
//     (0.0%) |`. Not one of them generated a file badly; none was asked for a
//     file at all.
//   * **1 run publishes `needs_files_total: null`** — `exp026c`, a 1-task
//     smoke whose `validate_stats.json` was never written, because the
//     workflow skips step 5 for any run with `sample_size <= 3`. It looks like
//     a counterexample and is not one: its report is served from the Hub
//     rather than committed here, so step 7 ran and it was no dry run — a
//     second, independent gate fired. It carries no record of a denominator,
//     which is not the same as recording that there was none, and
//     `src/types/report.ts` declared the field non-null so no reader had to
//     consider it.
//   * **21 runs publish a positive denominator**, from `exp003`'s 185 down to
//     `exp030`'s 4. Those rates are measurements and must keep printing —
//     including any genuine `0.0%`.
//
// `src/components/dashboard/fileGenerationReading.ts` is where the reading now
// happens, and it is import-free so esbuild — already installed, as vite
// depends on it — can hand the real decision to node. This file holds eight
// things in place:
//
//   A. the producer's field names and the reader's lookups are the same names,
//      so a rename cannot silently return every rate to "not recorded";
//   B. the four standings a published figure can be in, run for real, plus the
//      two that must still print: a true 0% over a real denominator, and 100%;
//   C. the published corpus read through both the old rule and the new one, so
//      the four affected runs are named by the test rather than by a comment;
//   D. a figure that stands on nothing is not comparable to one that does;
//   E. no surface under `src/` divides by `needs_files_total` itself;
//   F. the TypeScript contract admits the `null` `exp026c` actually contains;
//   G. the workflow conditions that skip step 5 are all named and counted,
//      since they alone decide which runs carry a roll-up at all;
//   H. a run the workflow skipped can still have its count rebuilt from its
//      own artifact, and the rebuilt figure must not pass for a measured one.
//
// (E) is the guard that fails on the code this replaces.
//
// Run:
//   node --test scripts/__tests__/file-generation-denominator.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC_DIR = join(ROOT, 'src');
const READING_FILE = join(SRC_DIR, 'components', 'dashboard', 'fileGenerationReading.ts');
const REPORT_TYPES = join(SRC_DIR, 'types', 'report.ts');
const STEP5_PY = join(ROOT, 'batch-runner', 'step5_validate.py');
const BATCH_RUN_WORKFLOW = join(ROOT, '.github', 'workflows', 'batch-run.yml');
const REPORTS_INDEX = join(ROOT, 'public', 'generated', 'reports-index.json');

/** Everything `step5_validate` writes into `validate_stats.json`. */
const PRODUCER_KEYS = [
  'absent_task_ids',
  'dummy_files_created',
  'dummy_task_ids',
  'files_absent',
  'files_failed',
  'files_succeeded',
  'needs_files_total',
  // Not a count: the name of a non-baseline `active_policy`, or null. It is
  // here so a rename of it is caught by the same guard as the counts.
  'policy_caveat',
];

/** The subset `src/types/report.ts` declares and the dashboard reads. */
const CONTRACT_KEYS = [
  'absent_task_ids',
  'dummy_files_created',
  'dummy_task_ids',
  'files_absent',
  'files_failed',
  'files_succeeded',
  'needs_files_total',
];

// ── Loading the decision under test ───────────────────────────────────────

/**
 * The reading rule, type annotations stripped and nothing else touched.
 *
 * A failure to load is a real failure and is left to throw. Skipping would
 * leave the suite green while every executable assertion below quietly stopped
 * running — the same shape of mistake as the bug itself.
 */
async function loadReading() {
  const require = createRequire(join(ROOT, 'package.json'));
  const esbuild = require('esbuild');
  const source = await readFile(READING_FILE, 'utf8');
  const { code } = await esbuild.transform(source, {
    loader: 'ts',
    format: 'esm',
    target: 'node18',
  });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

/** Every source file under src/, so a new surface cannot dodge the scan. */
async function sourceFiles(dir = SRC_DIR, acc = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await sourceFiles(full, acc);
    else if (['.ts', '.tsx', '.js', '.jsx'].includes(extname(entry.name))) acc.push(full);
  }
  return acc;
}

/**
 * A file with its comments gone: what the code actually does.
 *
 * Scanning raw text would count the division named in a comment explaining why
 * it was removed — the documentation that keeps this from being undone — as a
 * use of it. esbuild drops comments and leaves the property accesses, which is
 * exactly the difference that matters here.
 */
async function renderedText(file) {
  const raw = await readFile(file, 'utf8');
  if (file.endsWith('.d.ts')) return raw;
  const require = createRequire(join(ROOT, 'package.json'));
  const ext = extname(file);
  const { code } = await require('esbuild').transform(raw, {
    loader: { '.tsx': 'tsx', '.ts': 'ts', '.jsx': 'jsx', '.js': 'js' }[ext],
    format: 'esm',
    target: 'node18',
  });
  return code;
}

/** The published reports, exactly as the dashboard fetches them. */
async function publishedReports() {
  const index = JSON.parse(await readFile(REPORTS_INDEX, 'utf8'));
  assert.ok(Array.isArray(index.reports), 'reports-index.json carries no reports array');
  return index.reports;
}

/**
 * The rule this replaces, kept runnable so the corpus comparison below is a
 * real comparison and not a remembered one.
 */
const oldRule = (fg) =>
  `${fg.needs_files_total > 0
    ? ((fg.files_succeeded / fg.needs_files_total) * 100).toFixed(1)
    : 0}%`;

// ── A. Producer and reader name the same fields ───────────────────────────

test('the reader looks up the keys step5_validate actually writes', async () => {
  // A rename on either side would fail nothing else: every lookup would come
  // back undefined, every figure would read `not-recorded`, and the dashboard
  // would stop showing rates it can stand behind — quietly, everywhere at once.
  const py = await readFile(STEP5_PY, 'utf8');
  const at = py.indexOf('file_gen_stats = {');
  assert.ok(at >= 0, 'file_gen_stats is gone from step5_validate.py');
  const literal = py.slice(at, py.indexOf('\n    }', at));
  const declared = [...literal.matchAll(/"([a-z_]+)":/g)].map((m) => m[1]);
  // Assignments after the literal count too -- `files_absent` is set there.
  const assigned = [...py.matchAll(/file_gen_stats\["([a-z_]+)"\]/g)].map((m) => m[1]);
  const published = [...new Set([...declared, ...assigned])].sort();
  assert.deepEqual(published, PRODUCER_KEYS, 'the fields step5_validate writes have changed');

  // The TypeScript shape the cards read them through.
  const ts = await readFile(REPORT_TYPES, 'utf8');
  const start = ts.indexOf('export interface FileGeneration {');
  assert.ok(start >= 0, 'FileGeneration is gone from src/types/report.ts');
  const iface = ts.slice(start, ts.indexOf('\n}', start));
  for (const key of CONTRACT_KEYS) {
    assert.ok(iface.includes(`${key}`), `FileGeneration no longer declares ${key}`);
  }

  // And the reader's own field map, so the three names it divides with are the
  // producer's names and not a drifted copy.
  const reading = await readFile(READING_FILE, 'utf8');
  for (const key of ['needs_files_total', 'files_succeeded', 'files_failed']) {
    assert.ok(reading.includes(key), `the reading rule no longer mentions ${key}`);
  }
});

// ── B. The standings, run for real ────────────────────────────────────────

test('0 file-required tasks reads as "none required", not as 0%', async () => {
  // THE DEFECT, in one assertion. This is `exp013`, `exp014`, `exp025` and
  // `exp026` — four full 220-task runs.
  const { readFileGenerationRate } = await loadReading();
  const fg = { needs_files_total: 0, files_succeeded: 0, files_failed: 0 };

  for (const outcome of ['succeeded', 'failed']) {
    const r = readFileGenerationRate(fg, outcome);
    assert.equal(r.standing, 'none-required');
    assert.equal(r.value, 'n/a');
    assert.equal(r.fraction, null, 'a zero-length bar reads as the worst result on the chart');
    assert.equal(r.comparable, false);
    // exp025 and exp026 did make files, so the caveat speaks of the record, not of the run.
    assert.match(r.caveat, /counts no task that needed a file, so there is no rate/);
    assert.match(r.caveat, /does not mean that no file was made/);
    // The sentence must deny the reading the old code produced, in words.
    assert.match(r.caveat, /not a 0%/);
    assert.notEqual(r.value, '0.0%');
  }

  // And the old rule, run, to show what the four runs publish today. The two
  // producers spelled the same mistake differently -- the dashboard's ternary
  // fell through to a bare `0`, while step6's markdown used `0.0`, so the same
  // payload reads `0 (0%)` on the page and `0 (0.0%)` in the report file. Both
  // are a rate; neither was measured.
  assert.equal(oldRule(fg), '0%');
  assert.equal(`${(0.0).toFixed(1)}%`, '0.0%');
});

test('a null denominator reads as "not recorded", not as 0% and not as none required', async () => {
  // This is `exp026c`: `step6_report` writes the all-null block when
  // `validate_stats.json` could not be read. Not knowing the denominator is a
  // third state, distinct from knowing it was zero.
  const { readFileGenerationRate } = await loadReading();
  const fg = {
    needs_files_total: null,
    files_succeeded: null,
    files_failed: null,
    files_absent: null,
  };

  const r = readFileGenerationRate(fg, 'succeeded');
  assert.equal(r.standing, 'not-recorded');
  assert.equal(r.value, 'not recorded');
  assert.equal(r.fraction, null);
  assert.equal(r.comparable, false);
  assert.notEqual(r.standing, 'none-required', 'no record is not a recorded zero');
  // The sentence stands on the page of a run, for readers who divide nothing.
  assert.match(r.caveat, /did not record how many tasks needed a file/);
  assert.doesNotMatch(r.caveat, /denominator/);

  // The old rule turned this one into a rate as well: `null > 0` is false.
  assert.equal(oldRule(fg), '0%');
});

test('a missing field and a missing block are both "not recorded", never 0', async () => {
  const { readFileGenerationRate, readFileGenerationCount } = await loadReading();

  // `undefined === null` is false, so a field that is simply gone slips past a
  // null check and reaches every reader that treats the two alike.
  for (const fg of [{}, { files_succeeded: 3 }]) {
    const r = readFileGenerationRate(fg, 'succeeded');
    assert.equal(r.standing, 'not-recorded', JSON.stringify(fg));
    assert.equal(r.fraction, null);
  }

  // A denominator with no outcome beside it is not zero successes.
  const halfRecorded = readFileGenerationRate({ needs_files_total: 185 }, 'succeeded');
  assert.equal(halfRecorded.standing, 'not-recorded');
  assert.match(halfRecorded.caveat, /185 tasks/);

  // No block at all.
  for (const missing of [null, undefined]) {
    const r = readFileGenerationRate(missing, 'succeeded');
    assert.equal(r.standing, 'absent');
    assert.equal(r.fraction, null);
    assert.equal(r.comparable, false);
  }

  // The counts beside the rate must not become zeros either: `{fg.files_failed}`
  // on a null renders as an empty cell that reads as one more 0.
  assert.equal(readFileGenerationCount(null), 'not recorded');
  assert.equal(readFileGenerationCount(undefined), 'not recorded');
  assert.equal(readFileGenerationCount(0), '0');
});

test('a real 0% over a real denominator still prints as 0.0%', async () => {
  // The negative control, and the reason this rule could not be "hide every
  // zero". A run that was asked for 185 files and produced none has failed
  // exactly as badly as 0.0% suggests, and must keep saying so.
  const { readFileGenerationRate } = await loadReading();
  const fg = { needs_files_total: 185, files_succeeded: 0, files_failed: 185 };

  const succeeded = readFileGenerationRate(fg, 'succeeded');
  assert.equal(succeeded.standing, 'measured');
  assert.equal(succeeded.value, '0.0%');
  assert.equal(succeeded.fraction, 0);
  assert.equal(succeeded.comparable, true);
  assert.equal(succeeded.caveat, undefined);

  // The same payload from the other side is a total failure, and reads as one.
  const failed = readFileGenerationRate(fg, 'failed');
  assert.equal(failed.standing, 'measured');
  assert.equal(failed.value, '100.0%');
  assert.equal(failed.fraction, 1);

  // The glyph the zero-denominator case must never produce is the one this
  // case does produce, which is the whole reason the two are told apart.
  const empty = readFileGenerationRate({ needs_files_total: 0, files_succeeded: 0 }, 'succeeded');
  assert.notEqual(empty.value, succeeded.value);
});

test('a real 100% prints as 100.0%', async () => {
  const { readFileGenerationRate } = await loadReading();
  const fg = { needs_files_total: 4, files_succeeded: 4, files_failed: 0 };

  const succeeded = readFileGenerationRate(fg, 'succeeded');
  assert.equal(succeeded.standing, 'measured');
  assert.equal(succeeded.value, '100.0%');
  assert.equal(succeeded.fraction, 1);
  assert.equal(succeeded.comparable, true);

  // And a genuine zero failure rate, which is good news and must print.
  const failed = readFileGenerationRate(fg, 'failed');
  assert.equal(failed.standing, 'measured');
  assert.equal(failed.value, '0.0%');
  assert.equal(failed.fraction, 0);

  // `exp003`, the largest measured run in the corpus, to the tenth.
  const real = readFileGenerationRate(
    { needs_files_total: 185, files_succeeded: 177, files_failed: 8 },
    'succeeded',
  );
  assert.equal(real.value, '95.7%');
});

// ── C. The published corpus, read through both rules ──────────────────────

test('every published report reads as a rate only where one was measured', async () => {
  const { readFileGenerationRate } = await loadReading();
  const reports = await publishedReports();
  assert.ok(reports.length >= 20, `only ${reports.length} published reports were read`);

  const byStanding = { measured: [], 'none-required': [], 'not-recorded': [], absent: [] };
  for (const report of reports) {
    const r = readFileGenerationRate(report.file_generation, 'succeeded');
    byStanding[r.standing].push(report.short_id);
  }

  // The four runs this change exists for, named by reading the corpus.
  assert.deepEqual(
    byStanding['none-required'].slice().sort(),
    ['exp013', 'exp014', 'exp025', 'exp026'],
    'the set of runs with a zero denominator has changed',
  );
  assert.deepEqual(byStanding['not-recorded'].slice().sort(), ['exp026c', 'exp034']);

  // exp034 is not-recorded for a different reason than exp026c, and the
  // difference matters: its files exist. Twenty-two of its rows carry a
  // files_count above zero and list that many deliverable_files, and the same
  // 22 deliverable directories came back in the run artifact. What is missing
  // is only the roll-up, and the reason is mechanical: step 6 reads it from
  // workspace/validate_stats.json, which step 5 writes, and a dry_run
  // dispatch skips step 5. So this is a gap in the counting rather than a run
  // that produced nothing, and reading it as 0% would say the opposite. The
  // rows themselves are checked in
  // a-run-that-never-reached-the-hub-is-not-a-run-that-never-happened.test.mjs,
  // which reads the committed report; the index does not carry them.
  const exp034 = reports.find((r) => r.short_id === 'exp034');
  assert.equal(exp034.file_generation.needs_files_total, null);

  // Teeth. If the corpus ever held only unmeasured runs this test would pass
  // while proving nothing, which is the shape of the bug it is guarding.
  assert.ok(
    byStanding.measured.length >= 20,
    `only ${byStanding.measured.length} runs were measured; this test would be hollow`,
  );

  // Each affected run is a full 220-task run, so "no file was required" is a
  // statement about the manifest and not about a small sample.
  for (const shortId of byStanding['none-required']) {
    const report = reports.find((r) => r.short_id === shortId);
    assert.equal(report.summary.total_tasks, 220, `${shortId} is not a full run`);
  }

  // And what those five publish today, under the rule being replaced.
  for (const shortId of [...byStanding['none-required'], ...byStanding['not-recorded']]) {
    const fg = reports.find((r) => r.short_id === shortId).file_generation;
    assert.match(oldRule(fg), /^0(\.0)?%$/, `${shortId} did not previously render as zero`);
  }
});

// ── D. What may be set against what ───────────────────────────────────────

test('a figure that stands on nothing is not comparable to one that does', async () => {
  const { readFileGenerationRate } = await loadReading();

  const measured = readFileGenerationRate(
    { needs_files_total: 185, files_succeeded: 177, files_failed: 8 },
    'succeeded',
  );
  const noneRequired = readFileGenerationRate(
    { needs_files_total: 0, files_succeeded: 0, files_failed: 0 },
    'succeeded',
  );
  const notRecorded = readFileGenerationRate({ needs_files_total: null }, 'succeeded');

  assert.equal(measured.comparable, true);
  for (const other of [noneRequired, notRecorded]) {
    assert.equal(other.comparable, false);
    // A gap taken against a figure that stands on nothing is not a large gap.
    // One of its two terms does not exist.
    assert.equal(
      measured.comparable && other.comparable,
      false,
      'a pair may be compared only when both sides were measured',
    );
  }
});

// ── E. No surface divides by the denominator itself ───────────────────────

test('no file under src/ computes a file-generation rate of its own', async () => {
  // The guard that fails on the code this replaces. Both surfaces carried the
  // same expression: the page of a run, `src/pages/ExperimentDetail.tsx`, and
  // a card of the Errors tab that has gone since.
  const offenders = [];
  const readers = [];
  for (const file of await sourceFiles()) {
    const rel = relative(ROOT, file);
    if (file === READING_FILE || file === REPORT_TYPES) continue;
    const code = await renderedText(file);
    if (!code.includes('needs_files_total')) continue;
    readers.push(rel);
    // Any arithmetic on the denominator, in any of the forms the two surfaces
    // used: a division, or a `> 0` guard standing in for one.
    if (/needs_files_total\s*[)\]]*\s*(\*|-|>|<|>=|<=)/.test(code)
      || /\/\s*[A-Za-z_$][\w$.?[\]]*needs_files_total/.test(code)
      || /needs_files_total[\w$.?[\]]*\s*\)?\s*\)?\s*\*\s*100/.test(code)) {
      offenders.push(rel);
    }
    if (!code.includes('readFileGenerationRate') && !code.includes('readFileGenerationCount')) {
      offenders.push(`${rel} (reads the field without the reading rule)`);
    }
  }

  assert.deepEqual(offenders, [], 'these surfaces read the denominator themselves');
  // Teeth again: if every reader were deleted or renamed, the loop above would
  // find nothing and pass. The page of a run is the only one left.
  assert.ok(
    readers.length >= 1,
    `only ${readers.length} surface(s) read file_generation; the scan found nothing to check`,
  );
});

// ── F. The contract admits what the payload contains ──────────────────────

test('FileGeneration declares the null exp026c actually publishes', async () => {
  // The type said `needs_files_total: number`, so no reader had to consider the
  // null, and `strictNullChecks` could not point at the branch that was missing.
  const ts = await readFile(REPORT_TYPES, 'utf8');
  const start = ts.indexOf('export interface FileGeneration {');
  const iface = ts.slice(start, ts.indexOf('\n}', start));

  for (const key of ['needs_files_total', 'files_succeeded', 'files_failed', 'dummy_files_created']) {
    const declared = new RegExp(`${key}\\??:\\s*([^\\n]+)`).exec(iface);
    assert.ok(declared, `FileGeneration no longer declares ${key}`);
    assert.match(
      declared[1],
      /null/,
      `FileGeneration.${key} must admit null -- exp026c publishes one`,
    );
  }

  // And the corpus proves the null is real rather than defensive.
  const reports = await publishedReports();
  const nulls = reports.filter((r) => r.file_generation && r.file_generation.needs_files_total === null);
  assert.ok(nulls.length >= 1, 'no published report carries a null denominator any more');
});

// ── G. Why a roll-up is missing is a property of the workflow ──────────────

test('every condition that skips step 5 is named, and there are no others', async () => {
  // `not-recorded` is not one condition wearing four names. Step 6 reads the
  // roll-up from workspace/validate_stats.json, which only step 5 writes, and
  // batch-run.yml skips step 5 on four independent conditions:
  //
  //   dry run         — exp034; and exp035's first leg, run 34571840967, whose
  //                     job log reads `DRY_RUN_INPUT: true`
  //   smoke test      — exp026c, whose sample_size is 1
  //   relay handover  — every leg of a relayed run except the last, which is
  //                     what skipped step 5 on exp035's later legs: runs
  //                     34603033098 and 34631861765 both log
  //                     `DRY_RUN_INPUT: false` and still carry no roll-up
  //   step 2a failed  — inference never finished, so there is nothing to count
  //
  // exp035 sits in two of those rows, which is the reason for naming a run's
  // legs rather than the run. One condition changed between them while another
  // took over, and a missing roll-up looks identical either way.
  //
  // These four decide, by themselves, which runs carry a roll-up. If one is
  // removed or renamed that set changes with nothing failing, and the runs
  // named in section C above quietly become wrong. A *fifth* would do the same
  // damage from the other direction, so the count is asserted too: this test
  // claims the list is complete, not merely that these four are on it.
  const wf = await readFile(BATCH_RUN_WORKFLOW, 'utf8');
  const at = wf.indexOf("- name: 'Step 5: Validate dataset'");
  assert.ok(at >= 0, 'Step 5 is gone from batch-run.yml, or was renamed');
  const ifAt = wf.indexOf('if:', at);
  const gate = wf.slice(ifAt, wf.indexOf('\n', ifAt));

  const conditions = {
    'dry run': 'inputs.dry_run != true',
    'smoke test': "steps.check_smoke_test.outputs.is_smoke_test != 'true'",
    'relay handover': "steps.check_relay.outputs.needs_relay != 'true'",
    'failed inference': "steps.step2a.outcome == 'success'",
  };
  for (const [name, expr] of Object.entries(conditions)) {
    assert.ok(gate.includes(expr), `the ${name} gate on step 5 is gone: ${gate}`);
  }
  assert.equal(
    gate.replace(/^if:\s*/, '').split('&&').length,
    Object.keys(conditions).length,
    `step 5 gained or lost a condition, so a run can now miss its roll-up for a `
      + `reason this file does not name: ${gate}`,
  );

  // The threshold itself, since exp026c sits one under it and exp035's 220
  // sits far above it. Without this the smoke gate could be widened to swallow
  // a real run and the assertions above would all still pass.
  assert.match(wf, /IS_SMOKE_TEST=\$\(\[ "\$SAMPLE_SIZE" -le 3 \]/);
});

test('exp026c asked for the upload, so its null is not the dry-run gate', async () => {
  // The evidence that exp026c needs a second gate to explain it, kept as an
  // assertion rather than a claim in a comment. The run says so itself: its
  // `publication_plan` is `step7_upload_requested`, where a dry run publishes
  // `dry_run_no_step7` — exp034 does. The tree agrees, in the other direction:
  // a dry run has no copy on the Hub, so its report_data.json has to be
  // committed here (that rule is
  // a-run-that-never-reached-the-hub-is-not-a-run-that-never-happened.test.mjs),
  // and exp026c's is not committed and still reads. All checked offline.
  const reports = await publishedReports();
  const exp026c = reports.find((r) => r.short_id === 'exp026c');
  assert.ok(exp026c, 'exp026c is not in the index');
  assert.equal(exp026c.file_generation.needs_files_total, null);
  assert.equal(
    exp026c.meta.publication_plan,
    'step7_upload_requested',
    'exp026c is a dry run after all, and the comment above it is wrong',
  );
  // The distinction has to be one the corpus actually draws, or the line above
  // is a constant compared against itself.
  const plans = new Set(reports.map((r) => r.meta?.publication_plan));
  assert.ok(
    plans.has('dry_run_no_step7'),
    'no published run is a dry run any more, so this no longer separates anything',
  );

  const committed = join(
    ROOT,
    'batch-runner',
    'results',
    'exp026c_cost_receipt_smoke',
    'report',
    'report_data.json',
  );
  await assert.rejects(
    () => readFile(committed, 'utf8'),
    /ENOENT/,
    'exp026c now commits its report, so the Hub is no longer what proves step 7 ran',
  );
});

// ── H. A roll-up the run skipped is not a roll-up that is gone ─────────────
//
// The four gates above decide which runs carry a count. They do not decide
// which runs *can* carry one: step 4 is not gated on `dry_run`, so a dry run's
// artifact still holds the upload-staging parquet, the needs-files manifest
// and the prepared scope — every input step 5 reads. `recover_file_rollup.py`
// points step 5's own `validate()` at the unpacked artifact and gets the
// number back offline.
//
// It is written to `file_generation_recovered`, never into `file_generation`:
// the run goes on recording that it recorded nothing. Which means a reader
// taking `file_generation` alone still sees `not recorded` for a run whose
// number is sitting in the same payload. `resolveFileGeneration` is the pick
// between them, and it has to keep saying which one it picked.

test('a measurement taken during the run beats one rebuilt afterwards', async () => {
  const { resolveFileGeneration } = await loadReading();
  const resolved = resolveFileGeneration({
    file_generation: { needs_files_total: 10, files_succeeded: 9 },
    file_generation_recovered: { needs_files_total: 28, files_succeeded: 22 },
  });
  assert.equal(resolved.fg.needs_files_total, 10, 'the reconstruction displaced the measurement');
  assert.equal(resolved.recovered, false);
});

test('a run that recorded nothing reads the figure rebuilt from its artifact', async () => {
  const { resolveFileGeneration, readFileGenerationRate, recoveredNote } = await loadReading();
  const resolved = resolveFileGeneration({
    file_generation: { needs_files_total: null, files_succeeded: null },
    file_generation_recovered: {
      needs_files_total: 28,
      files_succeeded: 22,
      provenance: { source_run_id: '34540053904', step5_skipped_by: 'dry_run' },
    },
  });
  assert.equal(resolved.recovered, true);

  const reading = readFileGenerationRate(resolved.fg, 'succeeded');
  assert.equal(reading.standing, 'measured');
  assert.equal(reading.value, '78.6%');

  // Without this the figure is indistinguishable from one the run measured,
  // and the two are not the same kind of evidence.
  const note = recoveredNote(resolved);
  assert.match(note, /34540053904/);
  assert.match(note, /dry_run/);
});

test('no recovery leaves the null a null, and no note beside it', async () => {
  const { resolveFileGeneration, readFileGenerationRate, recoveredNote } = await loadReading();
  const resolved = resolveFileGeneration({ file_generation: { needs_files_total: null } });
  assert.equal(resolved.recovered, false);
  assert.equal(recoveredNote(resolved), undefined);
  assert.equal(readFileGenerationRate(resolved.fg, 'succeeded').standing, 'not-recorded');
});

test('exp034 publishes the count its own run skipped, and says where from', async () => {
  // The real anchor. exp034 is a dry run, so step 5 never counted; the figure
  // below came from its artifact, and all 8 rows with no file are exactly the
  // 8 tasks that errored — 5 rate limits and 3 content filters, not a
  // file-generation defect. A reader looking at `null` cannot tell those apart.
  const exp034 = (await publishedReports()).find((r) => r.short_id === 'exp034');
  assert.ok(exp034, 'exp034 is not in the index');
  assert.equal(
    exp034.file_generation?.needs_files_total ?? null,
    null,
    'exp034 now records its own roll-up, so it is no longer the recovery case',
  );

  const recovered = exp034.file_generation_recovered;
  assert.ok(recovered, 'the recovered roll-up did not survive aggregation into the index');
  assert.equal(recovered.needs_files_total, 28);
  assert.equal(recovered.files_succeeded, 22);
  assert.equal(recovered.files_failed, 6);
  assert.equal(recovered.provenance.source_run_id, '34540053904');
  assert.equal(recovered.provenance.step5_skipped_by, 'dry_run');

  // A path on whoever's machine ran the tool is not provenance, and does not
  // belong in a published report.
  assert.ok(
    !('source_workspace' in recovered.provenance),
    'the recovery is publishing a local filesystem path',
  );
});
