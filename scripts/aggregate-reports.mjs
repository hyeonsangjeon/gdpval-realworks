#!/usr/bin/env node

// aggregate-reports.mjs
// Load all batch-runner/results/*/report/report_data.json files
// and generate public/generated/reports-index.json

import { readdir, readFile, writeFile, mkdir } from 'fs/promises';
import { join, resolve } from 'path';
import { fileURLToPath } from 'url';

import {
  projectCostLedgerReference,
  projectCostReceipt,
  projectCostSummaries,
  projectDerivedCost,
} from './cost-receipt.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const RESULTS_DIR = join(ROOT, 'batch-runner', 'results');
const OUTPUT_DIR = join(ROOT, 'public', 'generated');
const HF_USER = 'HyeonSang';

// A local report that is present but unreadable is a defect, not an absence.
// Only ENOENT means "this experiment publishes from HuggingFace"; a truncated
// file or a permission error used to fall through to the network too, where a
// remote copy silently stood in for the broken local one — while the log said
// `local: not found` about a file that was sitting right there.
async function readLocalReport(reportPath) {
  let content;
  try {
    content = await readFile(reportPath, 'utf-8');
  } catch (err) {
    if (err?.code === 'ENOENT') return null;
    throw new Error(`local report_data.json could not be read: ${err.message}`);
  }
  try {
    return JSON.parse(content);
  } catch (err) {
    throw new Error(`local report_data.json is present but is not valid JSON: ${err.message}`);
  }
}

// The sibling a run's cost is reconstructed into after the fact.
//
// Some runs finish with an empty dollar column — the Codex path attaches a
// reason to every turn saying how many model requests it made is unknown, and
// a ledger written before that stopped deleting the amount recorded nothing
// for any of them. `batch-runner/derive_run_cost.py` prices those runs'
// recorded tokens afterwards and writes the result here, beside the report it
// belongs to. A run that never needed it simply has no such file.
//
// Absence is ENOENT and nothing else. A file that exists but cannot be read is
// the same defect readLocalReport describes above: it used to be possible for
// a truncated sidecar to read as "this run has no derived cost", which is a
// different and much quieter claim than "this file is broken".
async function readDerivedCost(derivedPath) {
  let content;
  try {
    content = await readFile(derivedPath, 'utf-8');
  } catch (err) {
    if (err?.code === 'ENOENT') return null;
    throw new Error(`local derived_cost.json could not be read: ${err.message}`);
  }
  try {
    return JSON.parse(content);
  } catch (err) {
    throw new Error(`local derived_cost.json is present but is not valid JSON: ${err.message}`);
  }
}

// Every one of these fetches is unauthenticated — there is no HuggingFace token
// anywhere in the Pages build — which is the tier with the tightest rate limits,
// and a 429 from the hub is a documented recurring flake on this repository.
//
// A hole in the index and a hiccup on the wire both used to end the same way: the
// report was dropped and the build went green. They are not the same failure, so
// the hiccup is retried here before it is allowed to become one, and only a
// report that is still unreachable afterwards stops the build.
export const TRANSIENT_HTTP_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const HF_ATTEMPTS = 3;
const HF_BACKOFF_MS = 1000;
const HF_BACKOFF_CAP_MS = 20000;

// Honour Retry-After when the hub sends one, but never wait longer than the cap:
// an unbounded header would hang the deploy instead of failing it.
function backoffMs(res, attempt) {
  const advised = Number(res?.headers?.get?.('retry-after'));
  const fromHeader = Number.isFinite(advised) && advised > 0 ? advised * 1000 : 0;
  return Math.min(
    Math.max(fromHeader, HF_BACKOFF_MS * 2 ** (attempt - 1)),
    HF_BACKOFF_CAP_MS,
  );
}

const sleepMs = (ms) => new Promise((done) => setTimeout(done, ms));

// `deps` exists so the retry rule can be tested without a network or a real
// wait. Production passes nothing and takes the real fetch and the real clock.
export async function fetchHuggingFaceReport(dirName, deps = {}) {
  const doFetch = deps.fetch ?? globalThis.fetch;
  const sleep = deps.sleep ?? sleepMs;
  const attempts = deps.attempts ?? HF_ATTEMPTS;
  const url = `https://huggingface.co/datasets/${HF_USER}/${dirName}/resolve/main/self_report.json`;

  let lastFailure = 'no attempt was made';
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    let res;
    try {
      res = await doFetch(url);
    } catch (err) {
      lastFailure = `network error: ${err.message}`;
      if (attempt === attempts) break;
      await sleep(backoffMs(null, attempt));
      continue;
    }

    if (res.ok) {
      try {
        return await res.json();
      } catch (err) {
        throw new Error(`HuggingFace body is not valid JSON: ${err.message}`);
      }
    }

    lastFailure = `HTTP ${res.status}`;
    if (!TRANSIENT_HTTP_STATUS.has(res.status)) break;
    if (attempt === attempts) break;
    await sleep(backoffMs(res, attempt));
  }

  throw new Error(`no local report_data.json, and HuggingFace answered ${lastFailure}`);
}

/**
 * Load a single report: local report_data.json first, then HF self_report.json.
 */
export async function fetchReportData(dirName, reportPath, deps = {}) {
  const local = await readLocalReport(reportPath);
  if (local !== null) return { data: local, source: 'local' };
  return { data: await fetchHuggingFaceReport(dirName, deps), source: 'hf' };
}

// Extract short_id from directory name
//   exp003_GPT52Chat_baseline_runner_exec -> exp003
//   exp026c_cost_receipt_smoke            -> exp026c
//
// The trailing [a-z]* is what keeps a variant suffix distinct. Without it every
// exp026* directory collapses onto `exp026`, which is destructive twice over:
// generateCrossExperiment() keys the sector matrix by short_id, so the later
// report silently overwrites the real exp026's cells; and
// src/lib/runtimeNoteBenchmark.ts requires exactly one report per pinned id, so
// the runtime note degrades to `invalid`.
//
// Every directory that exists today is `exp\d+_...`, so [a-z]* matches empty and
// every current short_id is byte-identical to what the narrower pattern produced.
export function extractShortId(dirName) {
  const match = dirName.match(/^(exp\d+[a-z]*)/);
  return match ? match[1] : null;
}

// Group directory names by the short_id they resolve to and return only the
// groups holding more than one directory. Pure and side-effect free so the
// collision rule can be tested without touching the filesystem or the network.
export function findShortIdCollisions(dirNames) {
  const byShortId = new Map();
  for (const dirName of dirNames) {
    const shortId = extractShortId(dirName);
    if (!shortId) continue;
    byShortId.set(shortId, [...(byShortId.get(shortId) ?? []), dirName]);
  }
  return [...byShortId.entries()].filter(([, dirs]) => dirs.length > 1);
}

// The money a report claims to have spent, checked before it is published.
//
// Every field in a report is spread into the index verbatim, which is the right
// default for text a human wrote and the wrong one for a figure a dashboard
// renders as a dollar amount. Twenty-six of the twenty-six reports on this
// build arrive over the unauthenticated HuggingFace fetch above — no results
// directory carries a local `report_data.json` — so nothing between that wire
// and `summaryTotalCell` in src/lib/cost.ts had ever looked at these numbers.
// The grade path, which is the same shape of payload from the same kind of
// source, has run every receipt through the projector since it was written.
//
// Absent stays absent rather than becoming an empty object: `cost_summary`
// missing is how a report from before receipts existed says it has no record,
// and `{}` would say the record exists and is empty. Destructured out of
// `rest` for that reason — a spread of the original would put the raw field
// back after the projection removed it.
export function withProjectedCost(report) {
  const { cost_summary: rawSummaries, cost_ledger: rawLedger, ...rest } = report;
  const summaries = projectCostSummaries(rawSummaries);
  const ledger = projectCostLedgerReference(rawLedger);
  return {
    ...rest,
    ...(summaries ? { cost_summary: summaries } : {}),
    ...(ledger ? { cost_ledger: ledger } : {}),
  };
}

// What a report says about itself, checked before a dashboard reads it as a
// number.
//
// `src/types/report.ts` has always described this payload exactly: five
// counters that are always measured, and six figures where `null` carries a
// meaning the file spells out beside them -- "null means never measured, not
// measured at zero. A run whose tasks all errored has no average to report".
// Nothing enforced any of it. An interface describes what a value will be once
// it arrives; it cannot describe what arrives, and every report on this build
// arrives over the unauthenticated HuggingFace fetch above.
//
// The line that made the gap visible is `retried_count || 0` in
// generateCrossExperiment below. A report that never recorded a retry count was
// published as one that retried nothing -- `||` cannot tell those apart, and
// they are not the same fact. That fallback is removed now this check exists,
// because a fallback that can no longer fire is a claim nobody reads.
//
// Absence is refused rather than folded into null, for the reason the grade
// path gives at aggregate-grades.mjs: `undefined === null` is false, so a field
// that is simply gone slips past a null check and reaches every reader that
// treats the two alike.
//
// Measured against all 26 published reports and all 208 sector rows before it
// was written: every field below is already present and numeric on every one of
// them, so no figure on the dashboard moves.
const SUMMARY_COUNTS = ['total_tasks', 'success_count', 'error_count', 'retried_count'];
const SUMMARY_MEASURED_OR_NULL = [
  'avg_qa_score',
  'min_qa_score',
  'max_qa_score',
  'avg_latency_ms',
  'max_latency_ms',
  'total_latency_ms',
];
const SECTOR_COUNTS = ['total', 'success'];
const SECTOR_MEASURED_OR_NULL = ['avg_qa_score', 'avg_latency_ms'];

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// NaN and Infinity both serialise to `null`, so a plain JSON.stringify would
// name a value the payload does not hold -- and `null` is the one word this
// check exists to keep honest. Absent prints as absent for the same reason.
function shown(value) {
  if (typeof value === 'number') return String(value);
  return JSON.stringify(value) ?? 'undefined';
}

function checkCount(problems, where, holder, field) {
  const value = holder[field];
  if (!Number.isInteger(value) || value < 0) {
    problems.push(`${where}.${field} must be a whole count, not ${shown(value)}`);
  }
}

function checkPercent(problems, where, holder, field) {
  const value = holder[field];
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    problems.push(`${where}.${field} must be a percentage from 0 to 100, not ${shown(value)}`);
  }
}

function checkMeasuredOrNull(problems, where, holder, field) {
  if (!(field in holder)) {
    problems.push(`${where}.${field} is absent -- write null to record that it was never measured`);
    return;
  }
  const value = holder[field];
  if (value === null || Number.isFinite(value)) return;
  problems.push(`${where}.${field} must be a number, or null for never measured, not ${shown(value)}`);
}

/**
 * A run in which no task has an own score (`qa_score`) has no average of them.
 *
 * exp030 and exp031 published 0 there, for the run and for every sector, while
 * all five task rows say null. The dashboard drew that as a red 0.00, the worst
 * score on the board, for runs nobody had scored. The published report is left
 * as it is; the index says null, which every reader already shows as a dash.
 */
export function withoutUnmeasuredScores(report) {
  const rows = report?.task_results;
  if (!Array.isArray(rows) || rows.length === 0 || rows.some((row) => row?.qa_score != null)) return report;
  if (!isRecord(report.summary)) return report;
  return {
    ...report,
    summary: { ...report.summary, avg_qa_score: null, min_qa_score: null, max_qa_score: null },
    ...(Array.isArray(report.sector_breakdown)
      ? {
          sector_breakdown: report.sector_breakdown.map((row) => (
            isRecord(row) ? { ...row, avg_qa_score: null } : row
          )),
        }
      : {}),
  };
}

/**
 * The failed tasks with the word that the run recorded for why. The word stands in
 * `task_results`, which the index does not keep, and a run of the Codex tool leaves
 * nothing else than "TaskExecutionError" in `error_tasks`.
 */
export function withRecordedReasons({ error_tasks: failed, task_results: rows }) {
  const words = new Map((rows ?? []).map((row) => [row?.task_id, row?.observability?.error_category]));
  return failed?.map((row) => {
    const word = words.get(row.task_id);
    return typeof word === 'string' && word.trim() ? { ...row, error_category: word.trim() } : row;
  });
}

export function validateReportSummary(report) {
  const summary = report?.summary;
  if (!isRecord(summary)) {
    throw new Error(`report summary is missing or is not an object: ${shown(summary)}`);
  }

  const problems = [];
  for (const field of SUMMARY_COUNTS) checkCount(problems, 'summary', summary, field);
  checkPercent(problems, 'summary', summary, 'success_rate_pct');
  for (const field of SUMMARY_MEASURED_OR_NULL) {
    checkMeasuredOrNull(problems, 'summary', summary, field);
  }

  // The one arithmetic check here. Everything else is a shape the type already
  // states, but a success_count above total_tasks is a leaderboard row that
  // reads 12/10, and no shape rule catches it.
  if (
    Number.isInteger(summary.total_tasks)
    && Number.isInteger(summary.success_count)
    && summary.success_count > summary.total_tasks
  ) {
    problems.push(
      `summary.success_count (${summary.success_count}) is above `
        + `summary.total_tasks (${summary.total_tasks})`,
    );
  }

  const breakdown = report?.sector_breakdown;
  if (!Array.isArray(breakdown)) {
    problems.push(`sector_breakdown must be an array of sectors, not ${shown(breakdown)}`);
  } else {
    breakdown.forEach((row, index) => {
      const where = `sector_breakdown[${index}]`;
      if (!isRecord(row)) {
        problems.push(`${where} must be an object, not ${shown(row)}`);
        return;
      }
      if (typeof row.sector !== 'string' || row.sector.trim() === '') {
        problems.push(`${where}.sector must name a sector, not ${shown(row.sector)}`);
      }
      for (const field of SECTOR_COUNTS) checkCount(problems, where, row, field);
      checkPercent(problems, where, row, 'success_rate_pct');
      for (const field of SECTOR_MEASURED_OR_NULL) checkMeasuredOrNull(problems, where, row, field);
    });
  }

  if (problems.length > 0) {
    throw new Error(
      'report does not match the contract src/types/report.ts publishes:\n'
        + problems.map((problem) => `    - ${problem}`).join('\n'),
    );
  }
}

// A report composed from several published runs, checked before it is served.
//
// Every other report is one run's step 6 output, and its files live in that
// run's own HuggingFace dataset. A composed report (`meta.publication_plan`
// `composed_from_parts`, exp042) has no dataset of its own: its rows are
// copies of several runs' rows, and the detail page builds each task's file
// links from the row's `part` and that part's pinned revision in `meta.parts`.
// A row whose part is not listed, or a part without a revision, would turn
// into a link to a dataset that does not exist -- so it is refused here, the
// way a payload with a broken summary is. The other direction is held too: a
// report that carries parts without declaring the plan is not quietly
// rendered as an ordinary run.
const COMPOSED_PLAN = 'composed_from_parts';
// v1 is exp042. v2 (scripts/compose_full220.py) also carries the judge, what
// the runs booked, the tasks judged by ear, the tasks without a score and the comparison.
const COMPOSED_SCHEMA_VERSIONS = new Set(['composed-report-v1', 'composed-report-v2']);
const COMPOSED_ROLES = new Set(['first_attempt', 'retry']);

/**
 * What `composed-report-v2` adds to `meta.composition`, held to the shape the
 * page prints (src/types/report.ts). The page turns each of these into a
 * figure or a sentence about a score, so a payload that is missing one stops
 * the build rather than rendering "NaN" or leaving a caveat out.
 */
function composedReadingProblems(composition, partIds, taskIds) {
  const problems = [];
  const at = (path) => `meta.composition.${path}`;
  const need = (ok, path, what, value) => {
    if (!ok) problems.push(`${at(path)} must be ${what}, not ${shown(value)}`);
  };
  const text = (value, path) => need(typeof value === 'string' && value !== '', path, 'a non-empty string', value);
  const number = (value, path) => need(Number.isFinite(value), path, 'a number', value);
  const whole = (value, path) => need(Number.isInteger(value) && value >= 0, path, 'a whole count', value);

  text(composition.judge?.model, 'judge.model');
  text(composition.judge?.reasoning_effort, 'judge.reasoning_effort');

  const { booked, listening, unscored, comparison } = composition;
  need(Array.isArray(booked) && booked.length > 0, 'booked', 'a list of amounts', booked);
  const sides = new Set();
  for (const [i, entry] of (Array.isArray(booked) ? booked : []).entries()) {
    need(['solving', 'judging'].includes(entry?.what), `booked[${i}].what`, 'solving or judging', entry?.what);
    text(entry?.basis, `booked[${i}].basis`);
    need(Number.isFinite(entry?.usd) && entry.usd >= 0, `booked[${i}].usd`, 'an amount', entry?.usd);
    need(
      Array.isArray(entry?.runs) && entry.runs.length > 0 && entry.runs.every((id) => partIds.has(id)),
      `booked[${i}].runs`, 'listed parts', entry?.runs,
    );
    sides.add(`${entry?.what} ${entry?.basis}`);
  }
  if (Array.isArray(booked) && sides.size !== booked.length) problems.push(`${at('booked')} names one side and basis twice`);

  text(listening?.model, 'listening.model');
  text(listening?.evidence, 'listening.evidence');
  need(Array.isArray(listening?.tasks), 'listening.tasks', 'a list of tasks', listening?.tasks);
  for (const [i, task] of (Array.isArray(listening?.tasks) ? listening.tasks : []).entries()) {
    need(taskIds.has(task?.task_id), `listening.tasks[${i}].task_id`, 'one of the rows', task?.task_id);
    whole(task?.items, `listening.tasks[${i}].items`);
    whole(task?.without_verdict, `listening.tasks[${i}].without_verdict`);
  }

  need(Array.isArray(unscored), 'unscored', 'a list of tasks', unscored);
  for (const [i, task] of (Array.isArray(unscored) ? unscored : []).entries()) {
    need(taskIds.has(task?.task_id), `unscored[${i}].task_id`, 'one of the rows', task?.task_id);
    text(task?.outcome, `unscored[${i}].outcome`);
    if (comparison) need(typeof task?.other_scored === 'boolean', `unscored[${i}].other_scored`, 'true or false', task?.other_scored);
  }

  if (comparison === null) return problems;
  if (!isRecord(comparison)) {
    need(false, 'comparison', 'an object, or null for none', comparison);
    return problems;
  }
  need(/^exp\d+[a-z]*_/.test(comparison.with ?? ''), 'comparison.with', 'an experiment id', comparison.with);
  text(comparison.model, 'comparison.model');
  text(comparison.solved?.first, 'comparison.solved.first');
  text(comparison.solved?.last, 'comparison.solved.last');
  for (const stage of ['first_attempt', 'with_retry']) {
    const { unjudged_as_zero: zero, judged_only: only } = comparison[stage] ?? {};
    for (const side of ['this', 'other']) {
      number(zero?.[side], `comparison.${stage}.unjudged_as_zero.${side}`);
      number(only?.[side], `comparison.${stage}.judged_only.${side}`);
      whole(only?.[`${side}_tasks`], `comparison.${stage}.judged_only.${side}_tasks`);
    }
    number(zero?.difference, `comparison.${stage}.unjudged_as_zero.difference`);
  }
  const both = comparison.judged_for_both;
  for (const field of ['this', 'other', 'mean_difference', 'lower_bound']) {
    number(both?.[field], `comparison.judged_for_both.${field}`);
  }
  for (const field of ['tasks', 'higher', 'lower', 'equal']) whole(both?.[field], `comparison.judged_for_both.${field}`);
  text(both?.rule, 'comparison.judged_for_both.rule');
  if (both?.interval !== undefined) {
    for (const end of ['low', 'high']) number(both.interval?.[end], `comparison.judged_for_both.interval.${end}`);
    text(both.interval?.rule, 'comparison.judged_for_both.interval.rule');
  }
  const { checked, not_checked: unchecked } = comparison.served_model ?? {};
  need(
    Array.isArray(checked) && Array.isArray(unchecked)
      && checked.length + unchecked.length === partIds.size && [...checked, ...unchecked].every((id) => partIds.has(id)),
    'comparison.served_model', 'every part, checked or not checked', comparison.served_model,
  );
  const drift = comparison.judge_drift;
  if (drift !== null) {
    whole(drift?.tasks, 'comparison.judge_drift.tasks');
    number(drift?.mean, 'comparison.judge_drift.mean');
  }
  return problems;
}

export function validateComposedReport(report, source) {
  const meta = isRecord(report?.meta) ? report.meta : {};
  const rows = Array.isArray(report?.task_results) ? report.task_results : [];
  if (meta.publication_plan !== COMPOSED_PLAN) {
    if ('parts' in meta || 'composition' in meta || 'superseded_attempts' in (report ?? {})
        || rows.some((row) => isRecord(row) && 'part' in row)) {
      throw new Error(`report carries parts but does not declare ${COMPOSED_PLAN}`);
    }
    return;
  }
  if (source !== 'local') {
    throw new Error('a composed report has no hub copy of its own; commit it');
  }
  const problems = [];
  const parts = meta.parts;
  const partIds = new Set();
  if (!Array.isArray(parts) || parts.length === 0) {
    problems.push('meta.parts must list the runs this report is composed from');
  } else {
    parts.forEach((part, index) => {
      const where = `meta.parts[${index}]`;
      const id = part?.experiment_id;
      if (typeof id !== 'string' || !/^exp\d+[a-z]*_/.test(id)) {
        problems.push(`${where}.experiment_id must name a run, not ${shown(id)}`);
        return;
      }
      if (partIds.has(id)) problems.push(`${where}.experiment_id ${id} is listed twice`);
      if (id === meta.experiment_id) problems.push(`${where} is the composed report itself`);
      partIds.add(id);
      if (!COMPOSED_ROLES.has(part.role)) problems.push(`${where}.role must be first_attempt or retry, not ${shown(part.role)}`);
      if (part.repo_id !== `${HF_USER}/${id}`) problems.push(`${where}.repo_id must be ${HF_USER}/${id}, not ${shown(part.repo_id)}`);
      if (typeof part.revision !== 'string' || !/^[0-9a-f]{40}$/.test(part.revision)) {
        problems.push(`${where}.revision must be a 40-hex dataset revision, not ${shown(part.revision)}`);
      }
      if (typeof part.self_report_sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(part.self_report_sha256)) {
        problems.push(`${where}.self_report_sha256 must be 64 hex characters, not ${shown(part.self_report_sha256)}`);
      }
    });
  }
  const version = meta.composition?.schema_version;
  if (!COMPOSED_SCHEMA_VERSIONS.has(version)) {
    problems.push(`meta.composition.schema_version must be ${[...COMPOSED_SCHEMA_VERSIONS].join(' or ')}, not ${shown(version)}`);
  } else if (version === 'composed-report-v2') {
    problems.push(...composedReadingProblems(meta.composition, partIds, new Set(rows.map((row) => row?.task_id))));
  }
  rows.forEach((row, index) => {
    if (!partIds.has(row?.part)) problems.push(`task_results[${index}].part ${shown(row?.part)} is not a listed part`);
  });
  const superseded = report.superseded_attempts ?? [];
  if (!Array.isArray(superseded)) {
    problems.push('superseded_attempts must be an array');
  } else {
    superseded.forEach((row, index) => {
      if (!partIds.has(row?.part)) problems.push(`superseded_attempts[${index}].part ${shown(row?.part)} is not a listed part`);
      try {
        projectCostReceipt(row?.problem_solving_cost, `superseded_attempts[${index}].problem_solving_cost`);
      } catch (err) {
        problems.push(err.message);
      }
    });
  }
  if (problems.length > 0) {
    throw new Error(
      `composed report is not one the page can link:\n${problems.map((p) => `    - ${p}`).join('\n')}`,
    );
  }
}

// Load all reports
async function loadAllReports(deps = {}) {
  const subdirs = await readdir(RESULTS_DIR, { withFileTypes: true });

  const candidates = [];
  for (const subdir of subdirs) {
    if (!subdir.isDirectory()) continue;
    const shortId = extractShortId(subdir.name);
    if (!shortId) continue;
    candidates.push({ dirName: subdir.name, shortId });
  }

  // Two reports sharing a short_id is silently destructive rather than merely
  // redundant: generateCrossExperiment() writes sectorMap[sector][short_id], so
  // whichever report is processed last overwrites the other's sector cells, and
  // the dashboard then renders one experiment's numbers under both names. Fail
  // here rather than emit a quietly wrong index.
  //
  // Checked over every candidate directory, not over the ones that happened to
  // load. This guard used to run on the survivors, so a report that failed to
  // load took one side of its own collision away with it and the check passed.
  // It also runs before the fetch loop now: a rename mistake is answered in
  // milliseconds instead of after twenty-three network round trips.
  const collisions = findShortIdCollisions(candidates.map(({ dirName }) => dirName));
  if (collisions.length > 0) {
    const detail = collisions
      .map(([id, dirs]) => `  ${id} <- ${dirs.join(' , ')}`)
      .join('\n');
    throw new Error(
      `duplicate short_id across batch-runner/results directories:\n${detail}\n` +
        'Rename one of the directories so each report has a distinct short_id.',
    );
  }

  const reports = [];
  const failures = [];
  // Full payloads for reports that exist only here. The detail page fetches
  // `task_results` from HuggingFace, which a run with `publish_to_hf: false`
  // never reaches; without a copy served from this build, its page is a 404
  // and an error panel. Keyed by short_id because that is what the route
  // carries.
  const localPayloads = new Map();

  for (const { dirName, shortId } of candidates) {
    const reportPath = join(RESULTS_DIR, dirName, 'report', 'report_data.json');
    const derivedPath = join(RESULTS_DIR, dirName, 'report', 'derived_cost.json');

    let data;
    let source;
    let derived;
    try {
      ({ data, source } = await fetchReportData(dirName, reportPath, deps));
      // Inside the same try, so a payload that claims money it cannot support
      // is reported the way an unreadable one is: the build stops and names
      // the directory. Outside it, a throw here would take down the build
      // without saying which of the twenty-six reports caused it.
      data = withProjectedCost(data);
      data = withoutUnmeasuredScores(data);
      // Same reasoning, same place: a payload whose counts and scores do not
      // match the contract the dashboard renders them under is a report that
      // could not be loaded, not one to publish and hope about.
      validateReportSummary(data);
      // A composed report's rows link into its parts' datasets; see
      // validateComposedReport for why one that cannot is refused here.
      validateComposedReport(data, source);
      // And again for the reconstructed figure. It is only ever local — a run
      // whose report came from the hub has no sidecar here, which reads as
      // absent, not as zero.
      derived = projectDerivedCost(await readDerivedCost(derivedPath));
    } catch (err) {
      failures.push(`  ${dirName}: ${err.message}`);
      continue;
    }

    if (source === 'hf') console.log(`  ↓ ${dirName}: fetched from HuggingFace`);

    // Extract compact qa map (task_id → qa_score) before stripping the heavy task_results array.
    // Used by aggregate-grades.mjs for per-experiment Self-QA ↔ Rubric calibration join.
    const taskQa = {};
    for (const t of (data.task_results ?? [])) {
      if (t.task_id && t.qa_score != null) taskQa[t.task_id] = t.qa_score;
    }

    // Strip task_results — heavy per-task data is lazy-loaded from HuggingFace on the detail page
    const { task_results: _ignored, ...indexEntry } = data;
    if (data.error_tasks) indexEntry.error_tasks = withRecordedReasons(data);
    indexEntry.task_qa = taskQa;
    indexEntry.short_id = shortId;
    // Beside `cost_summary`, never inside it: one is what the run recorded,
    // the other is what someone priced afterwards from the tokens it left.
    if (derived) indexEntry.derived_cost = derived;

    // Only for `local`. A report fetched from the hub is already served from
    // the URL the page asks for, and copying it here would put a second,
    // silently divergent copy of the same run on the site.
    //
    // `served_locally` is what the page reads to pick a route, rather than
    // trying the local path and falling back on a 404. A static host answers a
    // missing file under an SPA fallback with **200 and text/html** — `vite
    // preview` does exactly this — so a probe cannot tell "no local copy" from
    // "here is the index page", and every published report would break on the
    // JSON parse. The build knows which file it wrote; it says so here.
    if (source === 'local') {
      localPayloads.set(shortId, data);
      indexEntry.served_locally = true;
    }

    reports.push(indexEntry);
  }

  // These used to be a console.warn and nothing else. The index was written one
  // experiment short, `✓ Found N reports` printed a checkmark beside a number
  // that had quietly shrunk, and the build exited 0. Only seven of the
  // twenty-three short_ids are pinned by a note benchmark, so sixteen of them
  // could disappear from the list of runs and the page of the errors
  // without a single reader being told.
  if (failures.length > 0) {
    throw new Error(
      `${failures.length} of ${candidates.length} report(s) could not be loaded:\n`
        + `${failures.join('\n')}\n`
        + 'Publishing the rest would drop them from the list of runs '
        + 'and the page of the errors without saying so. If HuggingFace rate-limited this '
        + 'build, re-run it; otherwise fix or remove the directory.',
    );
  }

  // Sort by date (newest first)
  reports.sort((a, b) => {
    const dateA = new Date(a.meta.date);
    const dateB = new Date(b.meta.date);
    return dateB - dateA;
  });

  return { reports, localPayloads };
}

// What a cross-experiment row says about a composed report, or null for an
// ordinary one. The leaderboard row carries `meta.date` (the last part's) and
// `meta.duration` (the sum of the parts' wall times), and `retried_count`
// counts in-run retries only; read bare, the pages of the runs and of the errors
// would show one run on one day that retried nothing. This is what they need
// to label those figures, read from `meta.parts` and `meta.composition`.
export function composedEntrySummary(meta) {
  if (meta?.publication_plan !== COMPOSED_PLAN || !Array.isArray(meta.parts)) return null;
  const parts = meta.parts;
  const dates = parts.map((p) => p?.date).filter((d) => typeof d === 'string' && d).sort();
  const composition = isRecord(meta.composition) ? meta.composition : {};
  const count = (block, key) => (Number.isInteger(block?.[key]) ? block[key] : null);
  const firstSuccess = count(composition.first_attempt, 'success_count');
  const finalSuccess = count(composition.with_retry, 'success_count');
  return {
    parts: parts.length,
    first_date: dates[0] ?? null,
    last_date: dates.at(-1) ?? null,
    duration_is_sum: true,
    retry_parts: parts.filter((p) => p?.role === 'retry').map((p) => p.experiment_id),
    retry_rows: count(composition, 'superseded_attempt_rows'),
    // The overlay replaces only failed rows, so every success it adds is a
    // replaced task the retry part recovered.
    retry_recovered: firstSuccess !== null && finalSuccess !== null ? finalSuccess - firstSuccess : null,
    first_attempt_error_count: count(composition.first_attempt, 'error_count'),
    error_count: count(composition.with_retry, 'error_count'),
  };
}

// Generate cross-experiment analysis
function generateCrossExperiment(reports) {
  // Experiment summary for leaderboard
  const experiments = reports.map(r => ({
    short_id: r.short_id,
    experiment_name: r.meta.experiment_name || '',
    model: r.meta.model,
    execution_mode: r.meta.execution_mode || 'unknown',
    condition: r.meta.condition_name,
    success_rate_pct: r.summary.success_rate_pct,
    avg_qa_score: r.summary.avg_qa_score,
    total_tasks: r.summary.total_tasks,
    success_count: r.summary.success_count,
    // No `|| 0`. validateReportSummary has already refused a report that does
    // not carry this count, so the fallback could only ever have fired for a
    // payload the build no longer accepts -- and while it was there, silence
    // and "nothing was retried" reached the leaderboard as the same number.
    retried_count: r.summary.retried_count,
    date: r.meta.date,
    duration: r.meta.duration,
    report_scope: r.meta.report_scope,
    // Only on a composed report, so every other row is byte-identical.
    ...(composedEntrySummary(r.meta) ? { composed: composedEntrySummary(r.meta) } : {}),
  }));

  // Generate sector x experiment matrix
  const sectors = new Set();
  const sectorMap = {};

  reports.forEach(report => {
    report.sector_breakdown?.forEach(sector => {
      sectors.add(sector.sector);
      if (!sectorMap[sector.sector]) {
        sectorMap[sector.sector] = {};
      }
      sectorMap[sector.sector][report.short_id] = {
        success_rate_pct: sector.success_rate_pct,
        avg_qa_score: sector.avg_qa_score,
        success: sector.success,
        total: sector.total,
      };
    });
  });

  // Sort results
  const sector_matrix = {};
  Array.from(sectors)
    .sort()
    .forEach(sector => {
      sector_matrix[sector] = sectorMap[sector];
    });

  return { experiments, sector_matrix };
}

// Main function
async function main() {
  try {
    // Create output directory
    await mkdir(OUTPUT_DIR, { recursive: true });

    // Load reports
    const { reports, localPayloads } = await loadAllReports();
    console.log(`✓ Found ${reports.length} reports`);

    if (reports.length === 0) {
      console.warn('Warning: No reports found. Skipping generation.');
      return;
    }

    // Generate cross-experiment analysis
    const cross_experiment = generateCrossExperiment(reports);

    // Create final index
    const index = {
      reports,
      cross_experiment,
      _generated: new Date().toISOString(),
    };

    // Save file
    const outputPath = join(OUTPUT_DIR, 'reports-index.json');
    await writeFile(outputPath, JSON.stringify(index, null, 2));
    console.log(`✓ Created: ${outputPath}`);

    // Serve the full payload for every report that exists only in this repo.
    // The index deliberately drops `task_results`, and the detail page asks
    // HuggingFace for it — a route that does not exist for a run published
    // with `publish_to_hf: false`. Written after the index so a failure here
    // cannot leave the index unwritten.
    if (localPayloads.size > 0) {
      const payloadDir = join(OUTPUT_DIR, 'reports');
      await mkdir(payloadDir, { recursive: true });
      for (const [shortId, data] of localPayloads) {
        await writeFile(join(payloadDir, `${shortId}.json`), JSON.stringify(data));
      }
      console.log(
        `✓ Served locally: ${[...localPayloads.keys()].join(', ')}`
          + ` (${localPayloads.size} report(s) with no HuggingFace copy)`,
      );
    }

    console.log(`  Experiments: ${cross_experiment.experiments.length}`);
    console.log(`  Sectors: ${Object.keys(cross_experiment.sector_matrix).length}`);
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
}

// Only run the aggregation when invoked directly, so scripts/__tests__/ can
// import the pure helpers above without triggering a full run (which reads the
// filesystem and falls back to the network).
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main();
}
