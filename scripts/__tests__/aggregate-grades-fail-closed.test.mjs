// Fail-closed contract for scripts/aggregate-grades.mjs.
//
// Two halves of one quiet lie:
//
//   1. validateHistoricalHeadline rejected an explicit `null` headline but let
//      an ABSENT one through, and the projection turned absence into
//      `avg_score_pct: 0`. A run whose headline never arrived was published as
//      a run that scored zero — beside a `graded_tasks` that said otherwise.
//   2. Every validator throw was caught inside main()'s loop, logged, and
//      dropped. The file vanished from grades-index.json, the aggregation
//      printed a success line, and the build exited 0.
//
// Tightening (1) alone would have turned "published as a false zero" into
// "silently vanished" — a different lie, not a fix — so both are pinned here.
//
// Run:
//   node --test scripts/__tests__/aggregate-grades-fail-closed.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, writeFile, rm, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

import {
  collectGrades,
  composeGrades,
  isPublishableGrade,
  processGradesFile,
} from '../aggregate-grades.mjs';

const execFileAsync = promisify(execFile);
const SCRIPTS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');

const HEADLINE_FIELDS = [
  'avg_score_pct',
  'ci_pct',
  'perfect_count',
  'partial_count',
  'zero_count',
  'inconsistent_count',
];

// The three versions validateHistoricalHeadline owns. Every assertion below
// runs against all of them, because 1.1 and 1.2 joined the loose path one at a
// time and each arrival is a chance to be forgotten.
const HISTORICAL_VERSIONS = ['1.0', '1.1', '1.2'];

function historicalGrade(version, headline) {
  return {
    schema_version: version,
    experiment_id: `exp-${version}`,
    inference_model: 'gpt-5.2-chat',
    judge: { model: 'gpt-5.4' },
    summary: {
      total_tasks: 1,
      graded_tasks: 1,
      error_tasks: 0,
      openai_compat: headline,
      wow: {},
    },
    tasks: [{ task_id: 't1', pct: 50, error: null }],
  };
}

const FULL_HEADLINE = {
  avg_score_pct: 61.5,
  ci_pct: 3.1,
  perfect_count: 0,
  partial_count: 1,
  zero_count: 0,
  inconsistent_count: 0,
};

// ── 1. an absent headline is refused, not scored ──────────────────────────

test('an entirely absent headline is refused on every pre-1.3 version', () => {
  for (const version of HISTORICAL_VERSIONS) {
    const raw = historicalGrade(version, FULL_HEADLINE);
    delete raw.summary.openai_compat;
    assert.throws(
      () => processGradesFile(`absent-${version}.json`, raw),
      new RegExp(`schema ${version} headline summary is missing or invalid`),
      `schema ${version} published an absent headline`,
    );
  }
});

test('each individual headline field is refused when absent', () => {
  for (const version of HISTORICAL_VERSIONS) {
    for (const field of HEADLINE_FIELDS) {
      const headline = { ...FULL_HEADLINE };
      delete headline[field];
      assert.throws(
        () => processGradesFile(`absent-field.json`, historicalGrade(version, headline)),
        new RegExp(`schema ${version} headline ${field} is missing`),
        `schema ${version} published with ${field} absent`,
      );
    }
  }
});

test('a headline that is not an object is refused', () => {
  for (const headline of [null, [], 'nope', 42]) {
    assert.throws(
      () => processGradesFile('bad-shape.json', historicalGrade('1.0', headline)),
      /schema 1.0 headline summary is missing or invalid/,
    );
  }
});

test('a present but non-numeric headline is refused', () => {
  for (const field of ['avg_score_pct', 'ci_pct']) {
    for (const value of ['61.5', NaN, Infinity, undefined]) {
      const headline = { ...FULL_HEADLINE, [field]: value };
      assert.throws(
        () => processGradesFile('non-numeric.json', historicalGrade('1.0', headline)),
        /schema 1.0/,
        `${field}=${String(value)} was accepted`,
      );
    }
  }
});

test('a negative or fractional count is refused', () => {
  for (const field of ['perfect_count', 'partial_count', 'zero_count', 'inconsistent_count']) {
    for (const value of [-1, 1.5, '1']) {
      assert.throws(
        () => processGradesFile('bad-count.json', historicalGrade('1.0', { ...FULL_HEADLINE, [field]: value })),
        new RegExp(`schema 1.0 ${field} is invalid`),
        `${field}=${String(value)} was accepted`,
      );
    }
  }
});

// The pre-existing rule, unchanged. It is pinned here as well as in
// aggregate-grades.test.mjs because the absence checks above sit directly
// above it and share its message space.
test('an explicit null headline still fails with the message it has always used', () => {
  assert.throws(
    () => processGradesFile('null.json', historicalGrade('1.2', { ...FULL_HEADLINE, avg_score_pct: null })),
    /schema 1.0-1.2 headline must remain numeric/,
  );
});

// ── 2. NEGATIVE CONTROLS — a real number is still published ───────────────

test('a run that genuinely scored zero still publishes as zero, not as absent', () => {
  const zeroed = {
    avg_score_pct: 0,
    ci_pct: 0,
    perfect_count: 0,
    partial_count: 0,
    zero_count: 1,
    inconsistent_count: 0,
  };
  for (const version of HISTORICAL_VERSIONS) {
    const out = processGradesFile(`zero-${version}.json`, historicalGrade(version, zeroed));
    assert.equal(out.summary.avg_score_pct, 0, `schema ${version} swallowed a real zero`);
    assert.equal(out.summary.ci_pct, 0);
    assert.equal(out.summary.zero_score, 1);
    assert.equal(isPublishableGrade(out), true);
  }
});

// The one payload that reaches the projection with no number in it. Schema 1.3
// *requires* both headline fields to be null when graded_tasks is 0, so this is
// the shape the `: null` fall-through actually exists for -- and both fields
// need pinning, not just avg_score_pct. A mutation that turned ci_pct's
// fall-through back into `?? 0` survived the whole suite until this test was
// written: the existing all-excluded test asserts on the score and says nothing
// about the interval.
test('a schema 1.3 run that graded nothing keeps both headline fields absent', () => {
  const raw = {
    schema_version: '1.3',
    experiment_id: 'exp-nothing-graded',
    inference_model: 'gpt-5.2-chat',
    judge: { model: 'gpt-5.4' },
    summary: {
      total_tasks: 1,
      graded_tasks: 0,
      error_tasks: 1,
      openai_compat: {
        avg_score_pct: null,
        ci_pct: null,
        perfect_count: 0,
        partial_count: 0,
        zero_count: 0,
        inconsistent_count: 0,
      },
      wow: { judge_error_rate: 1 },
    },
    tasks: [{
      task_id: 't1',
      pct: 0,
      error: 'all_items_score_excluded',
      items: [{ verdict: 'judge_error', decided_by: 'judge', score_excluded: true }],
    }],
  };

  const out = processGradesFile('nothing-graded.json', raw);
  assert.equal(out.summary.avg_score_pct, null, 'an ungraded run is not a run that scored 0');
  assert.equal(out.summary.ci_pct, null, 'and its interval is not 0 either');
});

// The looseness of the pre-1.3 path is deliberate and load-bearing. Six of the
// eighteen item-level grade files published today have
// perfect + partial + zero != graded_tasks (220 vs 219, 220 vs 215); schema 1.3
// added the sum check, and every 1.3 file holds. Extending that check backwards
// would reject six real experiments, so this pins the fact that the historical
// validator asks only whether the keys are there.
test('a pre-1.3 headline whose counts do not sum to graded_tasks is still published', () => {
  const raw = historicalGrade('1.0', {
    ...FULL_HEADLINE,
    perfect_count: 100,
    partial_count: 99,
    zero_count: 20,
    inconsistent_count: 0,
  });
  raw.summary.total_tasks = 220;
  raw.summary.graded_tasks = 220;

  const out = processGradesFile('inconsistent-sum.json', raw);
  assert.equal(isPublishableGrade(out), true, 'six published experiments look like this');
  assert.equal(out.summary.avg_score_pct, 61.5);
});

test('an ordinary scored run is untouched', () => {
  const out = processGradesFile('ok.json', historicalGrade('1.0', FULL_HEADLINE));
  assert.equal(out.summary.avg_score_pct, 61.5);
  assert.equal(out.summary.ci_pct, 3.1);
  assert.equal(out.summary.partial_score, 1);
  assert.equal(isPublishableGrade(out), true);
});

// ── 3. every accepted version is claimed by a validator ───────────────────

// The guard is an import-time assertion, so the only honest way to test it is
// to import a module that violates it. The copy rewrites its own relative
// specifiers to absolute file URLs, which lets it live outside scripts/ and
// leaves nothing behind in the repository.
test('a version added to the reader but to no validator fails at import', async () => {
  const source = await readFile(join(SCRIPTS_DIR, 'aggregate-grades.mjs'), 'utf-8');

  const before = "const ITEM_LEVEL_VERSIONS = ['1.0', '1.1', '1.2', '1.3', '1.4'];";
  assert.equal(source.split(before).length - 1, 1, 'ITEM_LEVEL_VERSIONS moved; update this test');

  let probe = source.replace(
    before,
    "const ITEM_LEVEL_VERSIONS = ['1.0', '1.1', '1.2', '1.3', '1.4', '1.5'];",
  );
  probe = probe.replace(
    /from '\.\/([\w-]+\.mjs)'/g,
    (_m, name) => `from '${pathToFileURL(join(SCRIPTS_DIR, name)).href}'`,
  );

  const dir = await mkdtemp(join(tmpdir(), 'grade-version-probe-'));
  try {
    const probePath = join(dir, 'probe.mjs');
    await writeFile(probePath, probe, 'utf-8');
    await assert.rejects(
      import(pathToFileURL(probePath).href),
      /1\.5 .*validated by neither/s,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// ── 4. a rejected file is reported, not dropped ───────────────────────────

function entry(file, raw) {
  return { file, content: JSON.stringify(raw) };
}

test('collectGrades keeps good files and reports the bad one', () => {
  const broken = historicalGrade('1.0', FULL_HEADLINE);
  delete broken.summary.openai_compat;

  const { results, failures, excluded } = collectGrades([
    entry('good.json', historicalGrade('1.0', FULL_HEADLINE)),
    entry('broken.json', broken),
  ]);

  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'good', 'id is the file stem, as it is in data/grades/');
  assert.equal(results[0].experiment_id, 'exp-1.0');
  assert.equal(excluded.length, 0);
  assert.deepEqual(failures.map((f) => f.file), ['broken.json']);
  assert.match(failures[0].message, /headline summary is missing or invalid/);
});

test('collectGrades reports every bad file, not just the first', () => {
  const absentHeadline = historicalGrade('1.1', FULL_HEADLINE);
  delete absentHeadline.summary.openai_compat;

  const { results, failures } = collectGrades([
    entry('a-broken.json', absentHeadline),
    { file: 'b-truncated.json', content: '{"schema_version": "1.0", "summ' },
    entry('c-null.json', historicalGrade('1.2', { ...FULL_HEADLINE, ci_pct: null })),
    entry('d-good.json', historicalGrade('1.0', FULL_HEADLINE)),
  ]);

  assert.deepEqual(
    failures.map((f) => f.file),
    ['a-broken.json', 'b-truncated.json', 'c-null.json'],
    'one run has to name every broken file, or fixing them takes one build each',
  );
  assert.equal(results.length, 1);
});

test('collectGrades records unparseable JSON as a failure rather than throwing', () => {
  const { results, failures } = collectGrades([
    { file: 'garbage.json', content: 'not json at all' },
  ]);
  assert.equal(results.length, 0);
  assert.equal(failures.length, 1);
  assert.equal(failures[0].file, 'garbage.json');
});

// A run the grader itself labelled not-for-publication is a decision, and it
// has to stay one. If this ever lands in `failures`, every partial grade in
// data/grades/ starts failing the build.
test('collectGrades separates a deliberate exclusion from a failure', () => {
  const entries = [];
  for (const runStatus of ['partial', 'diagnostic']) {
    const raw = historicalGrade('1.0', FULL_HEADLINE);
    raw.run_status = runStatus;
    raw.experiment_id = `exp-${runStatus}`;
    entries.push(entry(`${runStatus}.json`, raw));
  }
  entries.push(entry('final.json', historicalGrade('1.0', FULL_HEADLINE)));

  const { results, failures, excluded } = collectGrades(entries);

  assert.equal(failures.length, 0, 'an excluded run is not a broken file');
  assert.deepEqual(excluded.map((e) => e.file), ['partial.json', 'diagnostic.json']);
  assert.deepEqual(excluded.map((e) => e.status), ['grading_partial', 'grading_diagnostic']);
  assert.deepEqual(results.map((r) => r.experiment_id), ['exp-1.0']);
});

// ── 5. the exit code actually changes ─────────────────────────────────────

// Everything above calls the module directly. The defect was that main() threw
// nothing, so a green build was the only symptom anyone would ever see. These
// two run the real script end to end.
//
// The script resolves its own root from import.meta.url, so a scratch tree with
// the four modules copied into scripts/ is the production path, not a mock.
const SCRIPT_MODULES = [
  'aggregate-grades.mjs',
  'grade-identity.mjs',
  'selection-outcome.mjs',
  'cost-receipt.mjs',
];

// `composites` null (the default) means no `data/grades/_composite/` directory
// at all, which is what every test before section 7 runs against; `{}` makes
// the directory and leaves it empty.
async function scratchTree(files, composites = null) {
  const root = await mkdtemp(join(tmpdir(), 'grade-aggregate-'));
  await mkdir(join(root, 'scripts'), { recursive: true });
  await mkdir(join(root, 'data', 'grades'), { recursive: true });
  for (const name of SCRIPT_MODULES) {
    await copyFile(join(SCRIPTS_DIR, name), join(root, 'scripts', name));
  }
  for (const [name, raw] of Object.entries(files)) {
    await writeFile(
      join(root, 'data', 'grades', name),
      typeof raw === 'string' ? raw : JSON.stringify(raw),
      'utf-8',
    );
  }
  if (composites !== null) {
    await mkdir(join(root, 'data', 'grades', '_composite'), { recursive: true });
    for (const [name, raw] of Object.entries(composites)) {
      await writeFile(
        join(root, 'data', 'grades', '_composite', name),
        typeof raw === 'string' ? raw : JSON.stringify(raw),
        'utf-8',
      );
    }
  }
  return root;
}

async function runAggregate(root) {
  try {
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      [join(root, 'scripts', 'aggregate-grades.mjs')],
      { cwd: root },
    );
    return { code: 0, stdout, stderr };
  } catch (err) {
    return { code: err.code ?? 1, stdout: err.stdout ?? '', stderr: err.stderr ?? '' };
  }
}

test('the real script exits non-zero and writes no index when a file is refused', async () => {
  const broken = historicalGrade('1.0', FULL_HEADLINE);
  broken.experiment_id = 'exp-broken';
  delete broken.summary.openai_compat;

  const root = await scratchTree({
    'a-good.json': historicalGrade('1.0', FULL_HEADLINE),
    'b-broken.json': broken,
  });
  try {
    const { code, stderr } = await runAggregate(root);
    assert.equal(code, 1, 'a refused grade file must fail the build');
    assert.match(stderr, /b-broken\.json/);
    assert.match(stderr, /1 of 2 grade file\(s\) could not be read/);
    assert.equal(
      existsSync(join(root, 'public', 'generated', 'grades-index.json')),
      false,
      'a partial index must not be written',
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('the real script still exits 0 and publishes when every file is readable', async () => {
  const second = historicalGrade('1.1', FULL_HEADLINE);
  second.experiment_id = 'exp-second';

  const root = await scratchTree({
    'a-good.json': historicalGrade('1.0', FULL_HEADLINE),
    'b-good.json': second,
  });
  try {
    const { code, stdout } = await runAggregate(root);
    assert.equal(code, 0, stdout);
    assert.match(stdout, /Aggregated 2 grade file\(s\)/);
    const index = JSON.parse(
      await readFile(join(root, 'public', 'generated', 'grades-index.json'), 'utf-8'),
    );
    assert.deepEqual(
      index.map((r) => r.experiment_id).sort(),
      ['exp-1.0', 'exp-second'],
    );
    assert.deepEqual(index.map((r) => r.summary.avg_score_pct), [61.5, 61.5]);
    // C9: the index row leaves the item rows to the grade's own file.
    for (const row of index) {
      assert.equal('tasks_v1' in row, false, `${row.id}: the index row carries tasks_v1`);
      const detail = JSON.parse(
        await readFile(join(root, 'public', 'generated', 'grades', `${row.id}.json`), 'utf-8'),
      );
      assert.ok(Array.isArray(detail.tasks_v1) && detail.tasks_v1.length > 0, `${row.id}: no tasks_v1 in its file`);
      const { tasks_v1: _items, ...rest } = detail;
      assert.deepEqual(row, rest);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

// ── 6. a pointer that names no file is not an audit trail ────────────────

// `cost_ledger.path` is where a grade says its per-call bill lives, and the
// schema, `core/cost_projection.py` and `projectCostLedgerReference` all define
// it as a path from the repository root. Both grading writers put `Path.name`
// in it instead — a bare filename — so all thirty-eight grade files carrying
// the field named a file that resolved from nowhere. Twenty-nine of them sat
// beside their own grade, several directories down; the dashboard record built
// from the payload drops the directory, so the reader that most needed the
// location was the one that could not reconstruct it.
//
// The writers are fixed, so this guard is about the corpus not rotting back.
// It is free today in the strictest sense: none of the nineteen top-level
// grade files the aggregator reads carries the field at all.

// A real 1.4 payload rather than a fixture, because what is being checked is
// the shape the writers actually emit.
const REAL_DIAGNOSTIC_GRADE = join(
  SCRIPTS_DIR, '..', 'data', 'grades', '_diagnostic',
  '8e8569d557634ee40e29c456fdaa057cdedc7084fac61444a5a02c3152d1b809',
  'exp_gold_baseline__judge_gpt-5_6-sol__gold_smoke_audio_v2_sol_max'
  + '__cfg_7392238d5f21a1f8'
  + '__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf'
  + '__inference_11e7900cdcac61bc4daf59e65feb238acda98fbf'
  + '__src_e23d7898c04f6b63__v2.2.json',
);

async function realGradeWithLedger() {
  const raw = JSON.parse(await readFile(REAL_DIAGNOSTIC_GRADE, 'utf-8'));
  assert.equal(raw.schema_version, '1.4');
  assert.ok(raw.cost_ledger?.path, 'the sample grade lost its ledger pointer');
  // As written on disk: a bare filename, which is the defect itself.
  assert.ok(!raw.cost_ledger.path.includes('/'));
  return raw;
}

test('collectGrades refuses a grade whose ledger pointer names no file here', async () => {
  const raw = await realGradeWithLedger();

  const { results, failures, excluded } = collectGrades([
    entry('bare-name.json', raw),
  ]);

  assert.equal(results.length, 0);
  assert.equal(excluded.length, 0, 'a broken pointer is a failure, not a choice');
  assert.deepEqual(failures.map((f) => f.file), ['bare-name.json']);
  assert.match(failures[0].message, /not a file in this repository/);
  assert.match(failures[0].message, /not a bare filename/);
});

test('collectGrades accepts the same grade once the pointer is a path', async () => {
  const raw = await realGradeWithLedger();
  const bare = raw.cost_ledger.path;
  raw.cost_ledger.path = [
    'data/grades/_diagnostic',
    '8e8569d557634ee40e29c456fdaa057cdedc7084fac61444a5a02c3152d1b809',
    bare,
  ].join('/');

  const { failures, excluded } = collectGrades([entry('as-a-path.json', raw)]);

  assert.equal(failures.length, 0, JSON.stringify(failures));
  // Still not published — it is a diagnostic run — but excluded by the
  // decision the grader recorded, which is the distinction section 4 draws.
  assert.deepEqual(excluded.map((e) => e.status), ['grading_diagnostic']);
});

test('the real script exits non-zero on a pointer that resolves nowhere', async () => {
  const raw = await realGradeWithLedger();
  raw.run_status = 'final';
  raw.experiment_id = 'exp-dangling-ledger';

  const root = await scratchTree({ 'dangling.json': raw });
  try {
    const { code, stderr } = await runAggregate(root);
    assert.equal(code, 1, 'a dangling audit pointer must fail the build');
    assert.match(stderr, /dangling\.json/);
    assert.match(stderr, /not a file in this repository/);
    assert.equal(
      existsSync(join(root, 'public', 'generated', 'grades-index.json')),
      false,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('the real script publishes when the pointer names a file that is there', async () => {
  const raw = await realGradeWithLedger();
  raw.run_status = 'final';
  raw.experiment_id = 'exp-real-ledger';
  raw.cost_ledger.path = 'data/grades/sidecar.cost_ledger.jsonl';

  const root = await scratchTree({ 'good.json': raw });
  try {
    // The sidecar the pointer names, put where the pointer says it is. This is
    // the arrangement the workflow's `git add` of the export produces.
    await writeFile(
      join(root, 'data', 'grades', 'sidecar.cost_ledger.jsonl'), '', 'utf-8',
    );
    const { code, stdout, stderr } = await runAggregate(root);
    assert.equal(code, 0, stderr);
    const index = JSON.parse(
      await readFile(join(root, 'public', 'generated', 'grades-index.json'), 'utf-8'),
    );
    assert.deepEqual(index.map((r) => r.experiment_id), ['exp-real-ledger']);
    assert.match(stdout, /Aggregated 1 grade file\(s\)/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

// ── 7. a composed card is built from its parts or not at all ─────────────

// `data/grades/_composite/<id>.json` reads several published grade files as
// one card (exp042_sol_full220 = the four Sol stages). The card is only as
// good as its parts: a part that is missing, changed since the parts file was
// written, unpublished, or overlaid onto a row a judge already scored stops the
// build, the way a broken grade file does. Nothing here touches the network.

const JUDGE = { model: 'judge-x', reasoning_effort: 'max' };
const PROMPT = { version: 'v2.2' };
const RUBRIC = { commit_sha: 'abc123' };

// A schema 1.3 grade the strict validator accepts: one row per task, no items,
// headline counts consistent with the rows.
function strictGrade(experimentId, rows) {
  const judged = rows.filter((r) => !r.error).map((r) => r.pct);
  const mean = judged.length ? judged.reduce((a, b) => a + b, 0) / judged.length : null;
  const perfect = judged.filter((p) => p >= 99).length;
  const zero = judged.filter((p) => p <= 1).length;
  return {
    schema_version: '1.3',
    experiment_id: experimentId,
    run_status: 'final',
    inference_model: 'model-y',
    source_azure_ai_provenance_status: 'verified-sidecar',
    source_inference_repo_id: `HyeonSang/${experimentId}`,
    source_inference_revision: '0'.repeat(40),
    judge: JUDGE,
    prompt: PROMPT,
    rubric: RUBRIC,
    graded_at: `2026-11-0${rows.length}T00:00:00Z`,
    summary: {
      total_tasks: rows.length,
      graded_tasks: judged.length,
      error_tasks: rows.length - judged.length,
      openai_compat: {
        avg_score_pct: mean === null ? null : Number(mean.toFixed(2)),
        ci_pct: mean === null ? null : 1,
        perfect_count: perfect,
        zero_count: zero,
        partial_count: judged.length - perfect - zero,
        inconsistent_count: 0,
      },
      wow: { judge_error_rate: 0 },
    },
    tasks: rows.map((r) => (r.error
      ? { task_id: r.task_id, pct: 0, error: r.error, items: [] }
      : { task_id: r.task_id, pct: r.pct, error: null, items: [] })),
  };
}

const sha256 = (text) => createHash('sha256').update(text).digest('hex');

function partsFixture(overrides = {}) {
  const grades = {
    a: strictGrade('exp-a', [{ task_id: 't1', pct: 80 }, { task_id: 't2', error: 'no_deliverables' }]),
    b: strictGrade('exp-b', [{ task_id: 't3', pct: 60 }]),
    r: strictGrade('exp-r', [{ task_id: 't2', pct: 90 }]),
    ...overrides,
  };
  const contents = Object.fromEntries(Object.entries(grades).map(([stem, raw]) => [stem, JSON.stringify(raw)]));
  const spec = {
    schema_version: 'composite-grade-v1',
    id: 'exp-composed',
    experiment_id: 'exp-composed',
    label: 'composed',
    parts: [
      { experiment_id: 'exp-a', role: 'first_attempt', grade_id: 'a', grade_sha256: sha256(contents.a) },
      { experiment_id: 'exp-b', role: 'first_attempt', grade_id: 'b', grade_sha256: sha256(contents.b) },
      { experiment_id: 'exp-r', role: 'retry', grade_id: 'r', grade_sha256: sha256(contents.r) },
    ],
    retry_replaces: [{ task_id: 't2', replaced_part: 'exp-a', replaced_cause: 'unclassified_failure' }],
  };
  return { grades, contents, spec };
}

function composeFixture(contents, spec, azureTimeouts) {
  const entries = Object.entries(contents).map(([stem, content]) => ({ file: `${stem}.json`, content }));
  const { results, failures } = collectGrades(entries);
  assert.deepEqual(failures, []);
  return composeGrades([{ file: 'exp-composed.json', spec }], entries, results, new Map(), azureTimeouts);
}

test('a composed card reads its parts with the retry overlay', () => {
  const { contents, spec } = partsFixture();
  const [card] = composeFixture(contents, spec);
  assert.equal(card.id, 'exp-composed');
  assert.equal(card.summary.total_tasks, 3);
  assert.equal(card.summary.graded_tasks, 3);
  assert.equal(card.summary.error_tasks, 0);
  assert.equal(card.summary.avg_score_pct, 76.67);
  assert.equal(card.composite.first_attempt.total_tasks, 3);
  assert.equal(card.composite.first_attempt.graded_tasks, 2);
  assert.equal(card.composite.first_attempt.error_tasks, 1);
  assert.equal(card.composite.first_attempt.avg_score_pct, 70);
  assert.deepEqual(card.tasks.map((t) => t.part), ['exp-a', 'exp-b', 'exp-r']);
  assert.deepEqual(card.tasks.map((t) => t.task_id), ['t1', 't3', 't2']);
  assert.equal(card.composite.superseded.rows, 1);
  assert.deepEqual(card.composite.superseded.by_part, { 'exp-a': 1 });
  assert.equal(card.tasks_v1, undefined);
  assert.equal(card.summary_v1, undefined);
});

test('a composed card refuses every part it cannot stand on', () => {
  const cases = [
    ['part file missing', (f) => { delete f.contents.b; }, /names grade b, which is not a top-level grade file/],
    ['sha mismatch', (f) => { f.spec.parts[1].grade_sha256 = 'f'.repeat(64); }, /part b changed since the composite was written/],
    ['part excluded', (f) => {
      f.contents.b = JSON.stringify({ ...f.grades.b, run_status: 'partial' });
      f.spec.parts[1].grade_sha256 = sha256(f.contents.b);
    }, /part b was not published/],
    ['retry over a judged row', (f) => {
      f.contents.a = JSON.stringify(strictGrade('exp-a', [{ task_id: 't1', pct: 80 }, { task_id: 't2', pct: 10 }]));
      f.spec.parts[0].grade_sha256 = sha256(f.contents.a);
    }, /may replace only a row nobody judged/],
    ['retry row not listed', (f) => { f.spec.retry_replaces = []; }, /which retry_replaces does not list/],
    ['listed replacement unused', (f) => {
      f.spec.retry_replaces.push({ task_id: 't9', replaced_part: 'exp-b', replaced_cause: 'infrastructure' });
    }, /lists 1 replacement\(s\) no retry part made: t9/],
    ['duplicate first-attempt task', (f) => {
      f.contents.b = JSON.stringify(strictGrade('exp-b', [{ task_id: 't1', pct: 60 }]));
      f.spec.parts[1].grade_sha256 = sha256(f.contents.b);
    }, /task t1 is in exp-a and exp-b/],
    ['parts disagree on the judge', (f) => {
      f.contents.b = JSON.stringify({ ...f.grades.b, judge: { ...JUDGE, model: 'judge-z' } });
      f.spec.parts[1].grade_sha256 = sha256(f.contents.b);
    }, /parts disagree on judge\.model/],
    ['composite id equal to a file stem', (f) => { f.spec.id = 'a'; }, /id a is also a top-level grade file/],
    ['a replaced cause outside the two', (f) => { f.spec.retry_replaces[0].replaced_cause = 'content_filter'; }, /replaced_cause must be infrastructure or unclassified_failure/],
  ];
  for (const [name, mutate, message] of cases) {
    const fixture = partsFixture();
    mutate(fixture);
    assert.throws(
      () => composeFixture(fixture.contents, fixture.spec),
      (err) => message.test(err.message) && /_composite\/exp-composed\.json/.test(err.message)
        && /is not dropped/.test(err.message),
      name,
    );
  }
});

// docs/astra-preregistration-amendment-13.md: a retry may replace a timeout only
// when docs/astra-lost-tasks.json gives it to Azure, by its run and its task both.
test('a composed card replaces a timeout only when the list gives it to Azure', () => {
  const { contents, spec } = partsFixture();
  spec.retry_replaces[0].replaced_cause = 'azure_timeout';
  const [card] = composeFixture(contents, spec, new Set(['exp-a t2']));
  assert.equal(card.summary.graded_tasks, 3);
  assert.equal(card.composite.retry_replaces[0].replaced_cause, 'azure_timeout');
  for (const named of [undefined, new Set(), new Set(['exp-a t1', 'exp-b t2'])]) {
    assert.throws(() => composeFixture(contents, spec, named),
      /docs\/astra-lost-tasks\.json does not give exp-a's t2 to Azure, so its timeout stays a zero/);
  }
  // Step 2's own word for our time limit is no cause a retry may replace, named or not.
  spec.retry_replaces[0].replaced_cause = 'turn_timeout';
  assert.throws(() => composeFixture(contents, spec, new Set(['exp-a t2'])), /replaced_cause must be infrastructure/);
});

test('the real script reads the list from docs/', async () => {
  const { grades, spec } = partsFixture();
  spec.retry_replaces[0].replaced_cause = 'azure_timeout';
  const root = await scratchTree(
    { 'a.json': JSON.stringify(grades.a), 'b.json': JSON.stringify(grades.b), 'r.json': JSON.stringify(grades.r) },
    { 'exp-composed.json': spec },
  );
  try {
    const without = await runAggregate(root);
    assert.equal(without.code, 1, 'a timeout nobody looked up must fail the build');
    assert.match(without.stderr, /does not give exp-a's t2 to Azure/);
    await mkdir(join(root, 'docs'), { recursive: true });
    const withVerdict = async (verdict) => {
      await writeFile(join(root, 'docs', 'astra-lost-tasks.json'),
        JSON.stringify({ schema_version: 'astra-lost-tasks-v1', tasks: [{ experiment_id: 'exp-a', task_id: 't2', verdict }] }));
      return runAggregate(root);
    };
    const refused = await withVerdict('not_azure');
    assert.equal(refused.code, 1, "a timeout that was looked up and is not Azure's must fail the build");
    const named = await withVerdict('azure_timeout');
    assert.equal(named.code, 0, named.stderr);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('the real script publishes a composed card after the file cards', async () => {
  const { grades, spec } = partsFixture();
  const root = await scratchTree(
    { 'a.json': JSON.stringify(grades.a), 'b.json': JSON.stringify(grades.b), 'r.json': JSON.stringify(grades.r) },
    { 'exp-composed.json': spec },
  );
  try {
    const { code, stdout, stderr } = await runAggregate(root);
    assert.equal(code, 0, stderr);
    const index = JSON.parse(
      await readFile(join(root, 'public', 'generated', 'grades-index.json'), 'utf-8'),
    );
    assert.deepEqual(index.map((r) => r.id), ['a', 'b', 'r', 'exp-composed']);
    assert.match(stdout, /Aggregated 3 grade file\(s\)/);
    assert.match(stdout, /Composed 1 card\(s\) from parts: exp-composed \(3 parts\)/);
    assert.equal(existsSync(join(root, 'public', 'generated', 'grades', 'exp-composed.json')), true);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('the real script exits non-zero and writes no index when a listed part is missing', async () => {
  const { grades, spec } = partsFixture();
  const root = await scratchTree(
    { 'a.json': JSON.stringify(grades.a), 'r.json': JSON.stringify(grades.r) },
    { 'exp-composed.json': spec },
  );
  try {
    const { code, stderr } = await runAggregate(root);
    assert.equal(code, 1, 'a composed card with a missing part must fail the build');
    assert.match(stderr, /_composite\/exp-composed\.json/);
    assert.match(stderr, /names grade b/);
    assert.equal(existsSync(join(root, 'public', 'generated', 'grades-index.json')), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('the real script exits non-zero when a parts file is not JSON', async () => {
  const { grades } = partsFixture();
  const root = await scratchTree(
    { 'a.json': JSON.stringify(grades.a) },
    { 'broken.json': '{ not json' },
  );
  try {
    const { code, stderr } = await runAggregate(root);
    assert.equal(code, 1);
    assert.match(stderr, /_composite\/broken\.json is not valid JSON/);
    assert.equal(existsSync(join(root, 'public', 'generated', 'grades-index.json')), false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('an empty _composite directory composes nothing', async () => {
  const { grades } = partsFixture();
  const root = await scratchTree(
    { 'a.json': JSON.stringify(grades.a), 'b.json': JSON.stringify(grades.b) },
    {},
  );
  try {
    const { code, stdout, stderr } = await runAggregate(root);
    assert.equal(code, 0, stderr);
    const index = JSON.parse(
      await readFile(join(root, 'public', 'generated', 'grades-index.json'), 'utf-8'),
    );
    assert.deepEqual(index.map((r) => r.id), ['a', 'b']);
    assert.doesNotMatch(stdout, /Composed/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
