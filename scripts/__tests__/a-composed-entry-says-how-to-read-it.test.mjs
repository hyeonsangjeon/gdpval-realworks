/**
 * A composed entry says how to read it.
 *
 * A model's 220 tasks solved in several runs, judged by another model, partly
 * by ear, and set beside an entry from another month is easy to misread. An
 * entry made by `scripts/compose_full220.py` (`composed-report-v2`) carries the
 * facts a reader needs, and `src/lib/composedReport.ts` turns them into the
 * notes, the comparison and the booked amounts its two pages print. This file
 * holds those three to the payload, and the aggregator to refusing a payload
 * the page could not print.
 *
 * The numbers are made up (`fixtures/composed_report_v2.mjs`). exp042 was
 * published before a payload carried any of this, and shows none of it.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateComposedReport, withProjectedCost } from '../aggregate-reports.mjs';
import { asV2 } from './fixtures/composed_report_v2.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const exp042 = JSON.parse(readFileSync(
  join(ROOT, 'batch-runner', 'results', 'exp042_sol_full220', 'report', 'report_data.json'), 'utf8',
));
const BLOB = 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/main';

async function loadLib() {
  const require = createRequire(join(ROOT, 'package.json'));
  const source = await readFile(join(ROOT, 'src/lib/composedReport.ts'), 'utf8');
  const { code } = await require('esbuild').transform(source, { loader: 'ts', format: 'esm', target: 'node18' });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

const lib = await loadLib();
const meta = (edit = () => {}) => {
  const copy = asV2(exp042).meta;
  edit(copy, copy.composition);
  return copy;
};
const textOf = (m, id) => lib.readingNotes(m).find((note) => note.id === id)?.text;

// ── the notes ─────────────────────────────────────────────────────────────

test('the notes name the runs and dates, the zeros, the judge, the tasks judged by ear and what was not checked', () => {
  const notes = lib.readingNotes(meta());
  assert.deepEqual(notes.map((note) => note.id), ['runs', 'no-score', 'judge', 'listening', 'served-model']);
  assert.deepEqual(notes.map((note) => note.text), [
    'Solved in 3 first-attempt runs, 2026-11-10 to 2026-11-24, and 1 retry run, 2026-11-27, for the tasks that '
      + 'our rules count as lost on the Azure side. exp042 (gpt-5.6-sol) was solved 2026-11-10 to 2026-11-27.',
    '5 tasks have no score and count as 0 in the average over all 220. 3 left no file to judge: 2 stopped by our own '
      + "time limit, 1 stopped by the content filter. 2 left files that our grader could not judge. By our rules "
      + "those zeros are the grader's. exp042 has a score for 1 of these 2, so the comparison over all 220 is not even-handed:",
    "Judged by gpt-5.6-sol at effort max. exp042 is that model's own entry, so in the comparison the judge marks its "
      + 'own answers.',
    '2 tasks are judged partly by ear, through gpt-audio-1.5, whose listening is unsteady. Read their scores with care:',
    'Not checked: whether another model answered any task of exp040 or exp041. The records that would show it are not '
      + 'in the repository.',
  ]);
  assert.deepEqual(notes[1].tasks, [{ id: '5a2d70da', title: '5a2d70da-0a42-4a6b-a3ca-763e03f070a5' }]);
  assert.deepEqual(notes[1].link, {
    label: 'Every task without a score, with its cause',
    href: `${BLOB}/${exp042.meta.composition.readout}#4-the-tasks-without-a-score`,
  });
  const heard = notes[3];
  assert.deepEqual(heard.tasks, [
    // An item the audio model heard may still get no verdict, and is then left out of the score.
    {
      id: '38889c3b',
      title: 'Audio and Video Technicians. Here: 1 rubric item heard. In exp042: 7 rubric items heard, 2 without a verdict.',
    },
    {
      id: 'ff85ee58',
      title: 'Audio and Video Technicians. Here: 20 rubric items heard, 9 without a verdict. '
        + 'In exp042: 22 rubric items heard, 12 without a verdict.',
    },
  ]);
  assert.deepEqual(heard.link, {
    label: 'What is known about its listening', href: `${BLOB}/docs/astra-preregistration-amendment-12.md`,
  });
  // The document behind the link exists, or the note points at nothing.
  readFileSync(join(ROOT, 'docs/astra-preregistration-amendment-12.md'));
});

test('a note says only what the payload says', () => {
  // Judged by a third model: nobody marks their own answers.
  assert.equal(textOf(meta((_m, c) => { c.judge.model = 'gpt-9'; }), 'judge'), 'Judged by gpt-9 at effort max.');
  // Set beside nothing: no other entry's dates, no count of its items, and nothing to check.
  const alone = meta((_m, c) => { c.comparison = null; });
  assert.deepEqual(lib.readingNotes(alone).map((note) => note.id), ['runs', 'no-score', 'judge', 'listening']);
  assert.ok(textOf(alone, 'no-score').endsWith("By our rules those zeros are the grader's."));
  assert.equal(lib.readingNotes(alone)[1].tasks, undefined);
  assert.equal(textOf(alone, 'runs').includes('exp042'), false);
  assert.equal(textOf(alone, 'judge'), 'Judged by gpt-5.6-sol at effort max.');
  assert.equal(lib.readingNotes(alone)[3].tasks[0].title, 'Audio and Video Technicians. Here: 1 rubric item heard.');
  // No task without a score, one, and one the other entry has no score for either.
  const zeros = (keep) => textOf(meta((_m, c) => { c.unscored = c.unscored.filter(keep); }), 'no-score');
  assert.equal(zeros(() => false), undefined);
  assert.equal(zeros((t) => t.outcome === 'content_filter'),
    '1 task has no score and counts as 0 in the average over all 220. 1 left no file to judge: 1 stopped by '
      + 'the content filter.');
  assert.equal(zeros((t) => t.task_id.startsWith('7de33b48')),
    '1 task has no score and counts as 0 in the average over all 220. 1 left files that our grader could not judge. By '
      + "our rules that 0 is the grader's.");
  // One task judged by ear, and none.
  assert.ok(textOf(meta((_m, c) => { c.listening.tasks.length = 1; }), 'listening')
    .startsWith('1 task is judged partly by ear, through gpt-audio-1.5, whose listening is unsteady. Read its score'));
  assert.equal(textOf(meta((_m, c) => { c.listening.tasks = []; }), 'listening'), undefined);
  // One of the two was heard only for the other entry: it is not one of this entry's.
  const elsewhere = lib.readingNotes(meta((_m, c) => { c.listening.tasks[0].items = 0; })).find((n) => n.id === 'listening');
  assert.equal(elsewhere.text, '1 task is judged partly by ear, through gpt-audio-1.5, whose listening is unsteady '
    + '(in exp042 also 38889c3b). Read its score with care:');
  assert.deepEqual(elsewhere.tasks.map((task) => task.id), ['ff85ee58']);
  // Every run checked, one not, three not.
  const unchecked = (ids) => textOf(meta((_m, c) => { c.comparison.served_model.not_checked = ids; }), 'served-model');
  assert.equal(unchecked([]), undefined);
  assert.ok(unchecked(['exp040_sol_last97']).includes('any task of exp040. The records'));
  assert.ok(unchecked(['exp037_a', 'exp039_b', 'exp040_c']).includes('any task of exp037, exp039 or exp040.'));
  // One date is not a range.
  assert.ok(textOf(meta((m) => { for (const part of m.parts) part.date = '2026-12-01'; }), 'runs')
    .startsWith('Solved in 3 first-attempt runs, 2026-12-01, and 1 retry run, 2026-12-01, for'));
});

test('each cause code the page prints comes with its meaning', () => {
  const codes = exp042.meta.composition.retry_replaces;
  assert.deepEqual(lib.causeMeanings(codes), [
    { code: 'unclassified_failure', meaning: 'the run recorded no cause, and its job log names a fault on the Azure side' },
    { code: 'infrastructure', meaning: 'the run recorded a fault of the service, the connection or the machine' },
  ]);
  assert.deepEqual(lib.causeMeanings(codes.filter((r) => r.replaced_cause === 'infrastructure')).map((c) => c.code), ['infrastructure']);
});

test('a retry that rests on the rule written after the losses says so', () => {
  const retried = (n) => meta((_m, c) => {
    c.retry_replaces.slice(0, n).forEach((r) => { r.replaced_cause = 'azure_timeout'; });
  });
  const notes = lib.readingNotes(retried(2));
  assert.deepEqual(notes.map((note) => note.id), ['runs', 'no-score', 'azure-timeout', 'judge', 'listening', 'served-model']);
  const note = notes[2];
  assert.equal(note.text, '2 of the retried tasks ended on a request to Azure that timed out ("request timed out" or HTTP '
    + '408) before our own time limit. They count as lost on the Azure side by a rule written after the losses were known:');
  assert.deepEqual(note.tasks.map((task) => task.id),
    exp042.meta.composition.retry_replaces.slice(0, 2).map((r) => r.task_id.slice(0, 8)));
  assert.equal(note.link.href, `${BLOB}/docs/astra-preregistration-amendment-13.md`);
  readFileSync(join(ROOT, 'docs/astra-preregistration-amendment-13.md'));
  assert.ok(textOf(retried(1), 'azure-timeout').startsWith('1 of the retried tasks ended'));
  assert.ok(textOf(retried(1), 'azure-timeout').includes('It counts as lost'));
  assert.deepEqual(lib.causeMeanings([{ replaced_cause: 'azure_timeout' }]), [{
    code: 'azure_timeout', meaning: 'a request to Azure timed out before our own time limit ("request timed out" or HTTP 408)',
  }]);
});

// ── the comparison ────────────────────────────────────────────────────────

test('the comparison gives both ways of counting, and the tasks judged for both with their statistic', () => {
  const view = lib.comparisonView(meta());
  assert.equal(view.otherShortId, 'exp042');
  assert.equal(view.otherModel, 'gpt-5.6-sol');
  assert.deepEqual(view.rows.map((row) => [row.label, row.mine, row.other, row.difference]), [
    ['The 204 tasks judged for both', '81.55', '86.66', '-5.12'],
    // Two averages over different tasks have no difference to give.
    ['Judged tasks only', '81.44 (209)', '86.46 (213)', '–'],
    // The builder's difference, taken before rounding: not 75.33 - 83.71.
    ['All tasks, unjudged ones as 0 (not even-handed, see above)', '75.33', '83.71', '-8.37'],
  ]);
  const even = lib.comparisonView(meta((_m, c) => { c.unscored = c.unscored.filter((t) => !t.other_scored); }));
  assert.equal(even.rows[2].label, 'All tasks, unjudged ones as 0');
  assert.equal(view.statistic,
    'On the 204 tasks judged for both, made-up-model minus gpt-5.6-sol is -5.12 points on average, with a one-sided '
    + '95% lower bound of -6.01. The bound is not above 0, so these tasks do not show that made-up-model scores higher. '
    + 'It scores higher on 60 of them, lower on 140 and the same on 4.');
  assert.equal(view.firstAttempts,
    'First attempts alone: 70.11 against 79.63 with unjudged tasks as 0, and 80.22 (199 judged) against 86.30 (203).');
  assert.equal(view.caveats,
    'This describes the two entries. No threshold was set for it and it decides nothing. The marking may have moved '
    + 'between them too: the same 20 answers from gpt-5.6-sol, marked again later, came out 0.62 points higher on average. '
    + 'That can come from the judge, from the grading code or from chance.');
  assert.equal(view.ruleHref, `${BLOB}/docs/astra-preregistration.md`);
  assert.equal(view.recordHref, `${BLOB}/${exp042.meta.composition.readout}#7-what-was-not-the-same`);
});

test('an entry whose own rules fix a two-sided interval is read by it, with what belongs in the same sentence', () => {
  const view = (gap, low, high, beside) => lib.comparisonView(meta((_m, c) => {
    Object.assign(c.comparison.judged_for_both, { mean_difference: gap, interval: { low, high, rule: 'docs/made-up.md' } });
  }), beside);
  const small = view(-0.84, -2.5, 0.74, 'only one of them worked in the dark');
  assert.ok(small.statistic.startsWith('On the 204 tasks judged for both, made-up-model minus gpt-5.6-sol is -0.84 points on average, '
    + 'with a 95% interval of -2.50 to +0.74, and a change of the judge can be that large, and only one of them worked in the dark. '
    + 'The interval holds 0, so the tasks do not show a gap between the two. That does not prove that there is none. '
    + 'The record also gives the gap with lost tasks as 0, which can point the other way. It scores higher on 60'), small.statistic);
  assert.equal(small.ruleHref, `${BLOB}/docs/made-up.md`);
  // No difference between two averages, and each row says why.
  assert.deepEqual(small.rows.map(({ id, difference, why }) => [id, difference, Boolean(why)]), [['judged-for-both', '-0.84', false], ['judged-only', '–', true], ['unjudged-as-zero', '–', true]]);
  const large = view(-2.56, -4.14, -1.21).statistic;
  assert.ok(large.includes('95% interval of -4.14 to -1.21. The interval does not hold 0. What we conclude from it stands in the record.'), large);
  assert.doesNotMatch(large, /change of the judge|lower bound/);
});

test('the page of exp065 says with its gap what our rules ask for', async () => {
  const { answerKeyNote } = await import('../../src/lib/scoreBasis.js');
  const real = JSON.parse(readFileSync(join(ROOT, 'batch-runner', 'results', 'exp065_a62_full220', 'report', 'report_data.json'), 'utf8')).meta;
  const view = lib.comparisonView(real, answerKeyNote(real.experiment_id).gap);
  assert.equal(view.statistic, 'On the 203 tasks judged for both, gpt-6.2-astra minus gpt-6-astra is -0.84 points on average, with a 95% interval of '
    + '-2.50 to +0.74, and a change of the judge can be that large, and on the 175 tasks after the first 45 only gpt-6.2-astra worked with the answer key closed, '
    + 'which is more likely to have cost it points than to have helped it. The interval holds 0, so the tasks do not show a gap between the two. '
    + 'That does not prove that there is none. The record also gives the gap with lost tasks as 0, which can point the other way. It scores higher on 75 of them, lower on 114 and the same on 14.');
  assert.deepEqual(view.rows.map(({ difference }) => difference), ['-0.84', '–', '–']);
  const record = readFileSync(join(ROOT, ...view.recordHref.slice(BLOB.length + 1).split('#')[0].split('/')), 'utf8');
  for (const link of [view.recordHref, lib.readingNotes(real).find(({ id }) => id === 'no-score').link.href]) {
    const anchor = link.split('#')[1];
    assert.ok([...record.matchAll(/^## (.+)$/gm)].some(([, title]) => title.toLowerCase().replace(/[^a-z0-9 ]/g, '').replaceAll(' ', '-') === anchor), anchor);
  }
});

test('the lower bound decides the wording, and a bound of 0 is not above 0', () => {
  const statistic = (bound) => lib.comparisonView(meta((_m, c) => {
    c.comparison.judged_for_both.mean_difference = 3.4;
    c.comparison.judged_for_both.lower_bound = bound;
  })).statistic;
  assert.ok(statistic(0.01).includes('is +3.40 points on average, with a one-sided 95% lower bound of +0.01. The bound is above 0. It'));
  for (const bound of [0, -0.4]) assert.ok(statistic(bound).includes('do not show that made-up-model scores higher'), String(bound));
});

test('the marking drift gives its direction, or is not mentioned', () => {
  const caveats = (drift) => lib.comparisonView(meta((_m, c) => { c.comparison.judge_drift = drift; })).caveats;
  assert.ok(caveats({ tasks: 9, mean: -0.9, record: 'x' }).includes('the same 9 answers from gpt-5.6-sol, marked again later, came out 0.90 points lower on average'));
  assert.equal(caveats(null), 'This describes the two entries. No threshold was set for it and it decides nothing.');
});

// ── the booked amounts ────────────────────────────────────────────────────

test('each booked amount stands beside its basis, and no sum of the two is printed', () => {
  assert.deepEqual(lib.bookedAmounts(meta()), [
    { amount: 'USD 1,234.50 for solving', basis: 'made_up_list_prices' }, { amount: 'USD 67.80 for judging', basis: 'made_up_observed_prices' },
  ]);
  assert.equal(JSON.stringify(lib.bookedAmounts(meta())).includes('1,302.30'), false);
});

test('a price list has a name in plain words, and one that is new keeps its own', async () => {
  assert.equal(lib.priceListName('astra_list_20261216'), "Azure's list prices of 16 Dec 2026 plus 5%");
  assert.equal(lib.priceListName('astra62_list_20261222'), "Azure's list prices of 22 Dec 2026 plus 5%");
  assert.equal(lib.priceListName('tenant_observed_20261126'), 'the prices that Azure charged us (read on 26 Nov 2026) plus 5%');
  for (const other of ['made_up_list_prices', 'some_list_20261399']) assert.equal(lib.priceListName(other), other);
  // Every list that a run can book on: the gate of the runs names them all.
  const gate = await readFile(join(ROOT, 'batch-runner', 'sol_batch_controls.py'), 'utf8');
  const lists = [...gate.matchAll(/^BASIS_\w+ = "(\w+)"$/gm)].map(([, basis]) => basis);
  assert.ok(lists.length >= 4, String(lists));
  for (const basis of lists) assert.doesNotMatch(lib.priceListName(basis), /_/, basis);
  // The files of the lists say what the runs book on top of a price.
  const folder = join(ROOT, 'batch-runner', 'experiments', 'execution_envelope');
  const files = readdirSync(folder).filter((name) => /_rates_\d{8}\.json$/.test(name)).map((name) => JSON.parse(readFileSync(join(folder, name), 'utf8')));
  assert.ok(files.length >= 3);
  for (const { basis, safety_margin: margin } of files) assert.ok(lib.priceListName(basis).endsWith(` plus ${Math.round((margin - 1) * 100)}%`), basis);
});

// ── exp042, and a run that is not composed ────────────────────────────────

test('exp042 and an ordinary run show none of it', () => {
  for (const plain of [exp042.meta, { ...meta(), publication_plan: 'step7_upload_requested' }, null, undefined]) {
    assert.deepEqual(lib.readingNotes(plain), []);
    assert.equal(lib.comparisonView(plain), null);
  }
  assert.equal(lib.bookedAmounts(exp042.meta), null);
});

// ── the aggregator refuses what the page could not print ──────────────────

test('the aggregator accepts a composed-report-v2 entry', () => {
  validateComposedReport(withProjectedCost(asV2(exp042)), 'local');
  // An entry set beside nothing, and one whose judge's drift nobody measured.
  const alone = asV2(exp042);
  alone.meta.composition.comparison = null;
  validateComposedReport(alone, 'local');
  const undrifted = asV2(exp042);
  undrifted.meta.composition.comparison.judge_drift = null;
  validateComposedReport(undrifted, 'local');
});

test('the aggregator refuses a composed-report-v2 entry the page could not print', () => {
  const cases = [
    ['an unknown version', (c) => { c.schema_version = 'composed-report-v3'; },
      /schema_version must be composed-report-v1 or composed-report-v2, not "composed-report-v3"/],
    ['no judge', (c) => { delete c.judge; }, /composition\.judge\.model must be a non-empty string/],
    ['no booked amounts', (c) => { c.booked = []; }, /composition\.booked must be a list of amounts/],
    ['an amount as text', (c) => { c.booked[0].usd = '1234.50'; }, /booked\[0\]\.usd must be an amount/],
    ['an amount without its basis', (c) => { delete c.booked[1].basis; }, /booked\[1\]\.basis must be a non-empty string/],
    ['a third side', (c) => { c.booked[0].what = 'total'; }, /booked\[0\]\.what must be solving or judging/],
    ['one side and basis twice', (c) => { c.booked[1] = structuredClone(c.booked[0]); },
      /composition\.booked names one side and basis twice/],
    ['an amount of a run that is not a part', (c) => { c.booked[0].runs = ['exp999_x']; }, /booked\[0\]\.runs must be listed parts/],
    ['no listening list', (c) => { delete c.listening; }, /listening\.tasks must be a list of tasks/],
    ['a heard task outside the entry', (c) => { c.listening.tasks[0].task_id = 'nope'; },
      /listening\.tasks\[0\]\.task_id must be one of the rows/],
    ['the tasks without a score left out', (c) => { delete c.unscored; }, /composition\.unscored must be a list of tasks/],
    ['a task without a score outside the entry', (c) => { c.unscored[0].task_id = 'nope'; },
      /unscored\[0\]\.task_id must be one of the rows/],
    ['a zero that says nothing about the other entry', (c) => { delete c.unscored[1].other_scored; },
      /unscored\[1\]\.other_scored must be true or false/],
    ['the comparison left out', (c) => { delete c.comparison; }, /composition\.comparison must be an object, or null for none/],
    ['a comparison with nothing', (c) => { c.comparison.with = ''; }, /comparison\.with must be an experiment id/],
    ['a missing average', (c) => { delete c.comparison.with_retry.judged_only.other; },
      /comparison\.with_retry\.judged_only\.other must be a number/],
    ['no difference before rounding', (c) => { delete c.comparison.first_attempt.unjudged_as_zero.difference; },
      /comparison\.first_attempt\.unjudged_as_zero\.difference must be a number/],
    ['a missing lower bound', (c) => { c.comparison.judged_for_both.lower_bound = null; },
      /judged_for_both\.lower_bound must be a number/],
    ['an interval with one end', (c) => { c.comparison.judged_for_both.interval = { low: -1, rule: 'docs/x.md' }; },
      /judged_for_both\.interval\.high must be a number/],
    ['an interval without its rule', (c) => { c.comparison.judged_for_both.interval = { low: -1, high: 1 }; },
      /judged_for_both\.interval\.rule/],
    ['a run nobody says was checked or not', (c) => { c.comparison.served_model.not_checked.pop(); },
      /comparison\.served_model must be every part, checked or not checked/],
    ['a drift without its size', (c) => { delete c.comparison.judge_drift.mean; }, /judge_drift\.mean must be a number/],
  ];
  for (const [name, edit, message] of cases) {
    const report = asV2(exp042);
    edit(report.meta.composition);
    assert.throws(() => validateComposedReport(report, 'local'), message, name);
  }
});
