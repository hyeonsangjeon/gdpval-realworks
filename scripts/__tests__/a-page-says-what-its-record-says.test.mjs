/**
 * Places where a page said something else than the record behind it.
 *
 *   - "Recovered 100%, still failed 0" for runs that lost tasks in the end: the
 *     tab read the first retry round, which lists only the tasks it got back.
 *   - "± 1.26" beside an average of 2 tasks.
 *   - "Awaiting LLM-Judge Grade" at the top of a site that shows judged scores.
 *   - "$0.0000" for the judging of tasks that no judge ever saw.
 *
 * Each rule is checked against the published records, not only on made-up rows.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { withoutUnmeasuredScores } from '../aggregate-reports.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const generated = async (name) => JSON.parse(await readFile(join(ROOT, 'public', 'generated', name), 'utf8'));

/** Load an import-free TypeScript helper the way the page gets it. */
async function load(path) {
  const { transform } = createRequire(join(ROOT, 'package.json'))('esbuild');
  const { code } = await transform(await readFile(join(ROOT, path), 'utf8'), { loader: 'ts', format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

const { readRetries, readRetryRounds } = await load('src/components/dashboard/retryReading.ts');
const { scoreRange, MIN_TASKS_FOR_RANGE } = await load('src/lib/scoreRange.ts');
const { countsBeyondRun, readFileGenerationRate } = await load('src/components/dashboard/fileGenerationReading.ts');
const cost = await load('src/lib/cost.ts');

const { reports } = await generated('reports-index.json');
const grades = await generated('grades-index.json');

// ── Retries ───────────────────────────────────────────────────────────────

test('retried tasks are counted over every round', () => {
  assert.deepEqual(
    readRetries({
      1: { attempted: 52, recovered: 52, still_failed: 0 },
      2: { attempted: 20, recovered: 0, still_failed: 20 },
    }),
    { retried: 72, recovered: 52, stillFailed: 20, recoveredPct: (52 / 72) * 100 },
  );
  assert.equal(readRetries(undefined), null, 'no round is not "0 got back"');
  assert.equal(readRetries({}), null);
});

test('the retries of a published run add up to the number its summary gives', () => {
  let runs = 0;
  let lostSome = 0;
  for (const report of reports) {
    const reading = readRetries(report.recovery_stats?.resume_rounds?.per_round);
    if (!reading) continue;
    runs += 1;
    assert.equal(reading.retried, report.summary.retried_count, report.short_id);
    assert.equal(reading.recovered + reading.stillFailed, reading.retried, report.short_id);
    if (reading.stillFailed > 0) lostSome += 1;
  }
  assert.ok(runs >= 20, `only ${runs} runs with retries were read`);
  assert.ok(lostSome > 0, 'no published run lost a retried task, so this proves nothing');
});

test('an earlier round also ran the tasks that went on to a later one', () => {
  // exp003: 37 tasks failed at first. Round 1 got 23 back, round 2 got 5 more.
  assert.deepEqual(readRetryRounds({
    2: { attempted: 14, recovered: 5, still_failed: 9 },
    1: { attempted: 23, recovered: 23, still_failed: 0 },
  }), [
    { round: '1', attempted: 37, recovered: 23, stillFailed: 14 },
    { round: '2', attempted: 14, recovered: 5, stillFailed: 9 },
  ]);
  assert.deepEqual(readRetryRounds(undefined), []);
  for (const report of reports) {
    const perRound = report.recovery_stats?.resume_rounds?.per_round;
    const rounds = readRetryRounds(perRound);
    if (!rounds.length) continue;
    assert.equal(rounds[0].attempted, report.summary.retried_count, report.short_id);
    rounds.slice(1).forEach((round, i) => assert.equal(rounds[i].stillFailed, round.attempted, report.short_id));
    assert.equal(rounds.at(-1).stillFailed, readRetries(perRound).stillFailed, report.short_id);
  }
});

// ── The range beside an average ───────────────────────────────────────────

test('a range needs enough tasks', () => {
  assert.deepEqual(scoreRange({ avg_score_pct: 98.8, ci_pct: 1.26, graded_tasks: 2 }), {
    text: 'Only 2 tasks: too few for a ± range', isRange: false,
  });
  assert.equal(scoreRange({ avg_score_pct: 98.8, ci_pct: 1.26, graded_tasks: 1 }).text, 'Only 1 task: too few for a ± range');
  assert.deepEqual(scoreRange({ avg_score_pct: 84.5, ci_pct: 1.93, graded_tasks: MIN_TASKS_FOR_RANGE }), {
    text: '± 1.93', isRange: true,
  });
  assert.equal(scoreRange({ avg_score_pct: null, ci_pct: null, graded_tasks: 0 }), null);
  assert.equal(scoreRange({ avg_score_pct: 60, ci_pct: null, graded_tasks: 40 }), null);
});

test('no published grade of a few tasks shows a range, and the big ones keep theirs', () => {
  const read = grades.map((g) => ({ n: g.summary.graded_tasks, range: scoreRange(g.summary) })).filter(({ range }) => range);
  assert.ok(read.some(({ n }) => n < MIN_TASKS_FOR_RANGE));
  assert.ok(read.some(({ n }) => n >= 100));
  for (const { n, range } of read) assert.equal(range.isRange, n >= MIN_TASKS_FOR_RANGE);
});

// ── A run that never scored itself ────────────────────────────────────────

test('a run without one own score has no average of them, and keeps the rest', () => {
  const report = {
    summary: { avg_qa_score: 0, min_qa_score: 0, max_qa_score: 0, success_rate_pct: 80 },
    sector_breakdown: [{ sector: 'Retail', avg_qa_score: 0, success: 4 }],
    task_results: [{ task_id: 'a', qa_score: null }, { task_id: 'b' }],
  };
  const read = withoutUnmeasuredScores(report);
  assert.deepEqual(read.summary, { avg_qa_score: null, min_qa_score: null, max_qa_score: null, success_rate_pct: 80 });
  assert.deepEqual(read.sector_breakdown, [{ sector: 'Retail', avg_qa_score: null, success: 4 }]);
  assert.equal(report.summary.avg_qa_score, 0, 'the published report was changed');
});

test('a real own score of 0 stays 0', () => {
  const report = { summary: { avg_qa_score: 0 }, task_results: [{ task_id: 'a', qa_score: 0 }] };
  assert.equal(withoutUnmeasuredScores(report), report);
  // Without rows there is nothing to contradict the summary.
  const bare = { summary: { avg_qa_score: 5 }, task_results: [] };
  assert.equal(withoutUnmeasuredScores(bare), bare);
});

test('no published run shows an average of own scores it does not have', () => {
  const withoutScores = reports.filter((r) => Object.keys(r.task_qa ?? {}).length === 0);
  assert.ok(withoutScores.length >= 2);
  for (const report of withoutScores) {
    if (report.summary.total_tasks === 0) continue;
    assert.ok(!report.summary.avg_qa_score, `${report.short_id} has ${report.summary.avg_qa_score}`);
  }
  for (const id of ['exp030', 'exp031']) {
    assert.equal(reports.find((r) => r.short_id === id).summary.avg_qa_score, null, id);
  }
});

// ── From a grade to its run ───────────────────────────────────────────────

test('a grade links to the page of its run exactly when that page exists', () => {
  const pages = new Map(reports.map((r) => [r.meta.experiment_id, r.short_id]));
  let linked = 0;
  for (const grade of grades) {
    assert.equal(grade.run_short_id, pages.get(grade.experiment_id), grade.id);
    if (grade.run_short_id) linked += 1;
  }
  assert.ok(linked > 0 && linked < grades.length, `${linked} of ${grades.length} grades have a run page`);
});

// ── Files that a run was asked for ────────────────────────────────────────

test('a count of more tasks than the run had gives no rate', () => {
  const fg = { needs_files_total: 185, files_succeeded: 14, files_failed: 171 };
  assert.equal(countsBeyondRun(fg, 25), true);
  for (const outcome of ['succeeded', 'failed']) {
    const reading = readFileGenerationRate(fg, outcome, 25);
    assert.equal(reading.fraction, null);
    assert.match(reading.caveat, /counts 185 tasks that needed a file, but the run had only 25 tasks/);
  }
  assert.equal(countsBeyondRun(fg, 220), false);
  assert.equal(readFileGenerationRate(fg, 'failed', 220).standing, 'measured');
  assert.equal(countsBeyondRun(fg, undefined), false);
  assert.equal(countsBeyondRun(null, 25), false);
});

test('exp012 is the one published run whose record counts beyond the run', () => {
  assert.deepEqual(
    reports.filter((r) => countsBeyondRun(r.file_generation, r.summary.total_tasks)).map((r) => r.short_id),
    ['exp012'],
  );
});

// ── Costs ─────────────────────────────────────────────────────────────────

const receipt = (fields) => ({ status: 'complete', estimated_cost_usd: null, known_cost_usd: null, components: [], ...fields });
const free = receipt({ estimated_cost_usd: 0, known_cost_usd: 0 });
const notRun = receipt({ status: 'not_run' });

test('what happened to the task wins over a receipt that says otherwise', () => {
  // No judge ever saw it: a receipt of $0 is not a free judging.
  assert.equal(cost.costCell(free, 'grading_cost', { ran: false }).text, 'Not judged');
  // It ran: a receipt that says "not run" is a missing record.
  const lost = cost.costCell(notRun, 'problem_solving_cost', { ran: true });
  assert.equal(lost.text, 'Not recorded');
  assert.equal(lost.isAmount, false);
  // Nobody says otherwise: the receipt is taken at its word.
  assert.equal(cost.costCell(notRun, 'problem_solving_cost').text, 'Not run');
  assert.equal(cost.costCell(free, 'grading_cost').text, '$0.0000');
  assert.equal(cost.costCell(free, 'grading_cost', { ran: true }).text, '$0.0000');
  // An amount that was paid is never hidden.
  const paid = receipt({ estimated_cost_usd: 0.5, known_cost_usd: 0.5 });
  assert.equal(cost.costCell(paid, 'grading_cost', { ran: false }).text, '$0.5000');
});

test('the sum of a task leaves out the receipts that contradict it', () => {
  assert.equal(cost.believableReceipt(free, false), null);
  assert.equal(cost.believableReceipt(notRun, true), null);
  assert.equal(cost.believableReceipt(free, true), free);
  assert.equal(cost.believableReceipt(null, true), null);
});

test('a floor of $0 is not printed as an amount', () => {
  const summary = {
    status: 'partial', estimated_cost_usd: null, known_cost_usd: 0, measured_tasks: 28, total_tasks: 220,
    failed_task_count: 0,
  };
  assert.equal(cost.summaryKnowsNothing(summary), true);
  assert.equal(cost.summaryTotalCell(summary).isAmount, false);
  assert.equal(cost.summaryKnowsNothing({ ...summary, known_cost_usd: 1.5 }), false);
  assert.equal(cost.summaryKnowsNothing({ ...summary, estimated_cost_usd: 0 }), false, 'a complete $0 is an amount');
});

test('the judging of failed tasks that no judge saw is not an unknown amount', () => {
  const summary = {
    status: 'partial', estimated_cost_usd: null, known_cost_usd: 0, measured_tasks: 78, total_tasks: 220,
    receipt_tasks: 220, failed_task_count: 78, failed_measured_tasks: 78, failed_task_cost_usd: 0,
  };
  assert.equal(cost.failedTaskCostCell(summary, 'task', 'grading_cost').text, 'Not judged');
  assert.equal(cost.failedTaskCostCell(summary, 'task', 'problem_solving_cost').text, 'Unpriced');
  // One failed task without a receipt, or one amount, and it is a cost again.
  assert.notEqual(cost.failedTaskCostCell({ ...summary, failed_measured_tasks: 77 }, 'task', 'grading_cost').text, 'Not judged');
  assert.notEqual(cost.failedTaskCostCell({ ...summary, failed_task_cost_usd: 0.2, known_cost_usd: 0.2 }, 'task', 'grading_cost').text, 'Not judged');
});

// ── The words ─────────────────────────────────────────────────────────────

test('the help texts do not repeat what was wrong', async () => {
  const all = await readFile(join(ROOT, 'src', 'data', 'tooltipTexts.ts'), 'utf8');
  for (const wrong of [
    'grade-run.yml', // an instruction for us, not for a reader
    'all experiments run on the same model', // five models
    'bootstrap', // it is 1.96 x standard deviation / square root
    'passed self-QA', // true of two runs only
    'Error Analysis', // the page is called Errors
  ]) assert.ok(!all.includes(wrong), wrong);
});

test('whether a run was judged follows its grading, not a wish for one', async () => {
  // `report_scope` is written when the tasks are solved and never changes: it says "before grading" on judged runs too.
  const page = await readFile(join(ROOT, 'src', 'components', 'run', 'Run.tsx'), 'utf8');
  assert.match(page, /\{grade \? <RunScore grade=\{grade\} \/> : <p data-testid="run-not-judged"/);
  for (const place of [['components', 'run', 'Run.tsx'], ['components', 'run', 'RunHead.tsx'], ['components', 'run', 'RunScore.tsx'], ['pages', 'Dashboard.tsx']]) {
    const code = await readFile(join(ROOT, 'src', ...place), 'utf8');
    assert.ok(!/report_scope|Awaiting|ScopeBadge|demoMode|Best Self-QA|Best Success Rate/i.test(code), place.join('/'));
  }
});
