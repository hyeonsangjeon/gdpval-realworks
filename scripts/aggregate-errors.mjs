#!/usr/bin/env node

// aggregate-errors.mjs
// The tasks that ended without an answer, run by run, for the page "Errors".
//
// Reads the index of the reports, and for the full runs that were judged the same
// recorded causes as the first page (aggregate-results.mjs), so that both pages say
// the same. The list of runs (runs.json) says how many public runs have no report.
// Writes one small file, public/generated/errors.json. The build stops when the
// counts of a run do not add up. A reason that nobody has named yet does not stop
// it: the page shows the recorded word, and the console says what is missing.
//
// The page of a run shows the same second tries: triesByTask, triedAgain and
// tasksTriedAgain are for aggregate-run-files.mjs too.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isHiddenOfficialExperiment, OFFICIAL_TASK_COUNT } from '../src/lib/officialExperimentScope.js'
import { REASONS, isNewWord, placeOf, wordOf } from '../src/lib/whyNotFinished.js'
import { composedEntrySummary, withRecordedReasons } from './aggregate-reports.mjs'
import { EXP035_OUTCOMES, SECTORS, readSources } from './aggregate-results.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const GENERATED = join(ROOT, 'public', 'generated')

const json = async (path) => JSON.parse(await readFile(path, 'utf8'))
const must = (condition, message) => { if (!condition) throw new Error(`errors: ${message}`) }
const warn = (message) => console.warn(`⚠️  errors: ${message}`)

/**
 * How many tasks a run tried again and how many of those then finished, over all
 * rounds: `where` is the run that did it when it was another one, and `before` how
 * many tasks had failed there first. `attempts` are the tries of each task where
 * triesByTask has them for this run. Null where the run did not count its tries.
 */
export function triedAgain(report, attempts) {
  const composed = composedEntrySummary(report.meta)
  if (composed) return { tasks: composed.retry_rows, finished: composed.retry_recovered, where: composed.retry_parts.map((id) => id.split('_')[0]), before: composed.first_attempt_error_count }
  if (attempts) return { tasks: attempts.filter((row) => row.attempts > 1).length, finished: attempts.filter((row) => row.attempts > 1 && row.status === 'success').length }
  const rounds = Object.values(report.recovery_stats?.resume_rounds?.per_round ?? {})
  // The Codex runs repeat a call inside a task, and the summary does not count that. In all other runs its 0 means none.
  if (!rounds.length) return report.meta.execution_mode !== 'codex_foundry' && report.summary.retried_count === 0 ? { tasks: 0, finished: 0 } : null
  const sum = (field) => rounds.reduce((total, round) => total + round[field], 0)
  must(sum('attempted') === report.summary.retried_count, `${report.short_id}: the rounds count ${sum('attempted')} tasks, the summary ${report.summary.retried_count}`)
  return { tasks: sum('attempted'), finished: sum('recovered') }
}

/** The whole ids of the tasks that triedAgain counts. Null where the rows of the report say it themselves, with `retried`, or where nobody counted. */
export function tasksTriedAgain(report, attempts) {
  if (composedEntrySummary(report.meta)) return report.meta.composition.retry_replaces.map(({ task_id }) => task_id)
  return attempts?.filter((row) => row.attempts > 1).map(({ task_id }) => task_id) ?? null
}

/** The tries of each task in a report that kept them only in its costs: one call of the model is one try. */
export const triesIn = ({ task_results: rows }) => rows.map(({ task_id, status, problem_solving_cost: cost }) => ({ task_id, status, attempts: cost.model_calls }))

/** The tries of each task, by the short id of the run, for the two runs that counted them by task and not in their summary: exp034 in its costs, exp035 in its own record. */
export async function triesByTask(root = ROOT) {
  const [exp034, exp035] = await Promise.all([json(join(root, 'public', 'generated', 'reports', 'exp034.json')), json(join(root, EXP035_OUTCOMES))])
  return { exp034: triesIn(exp034), exp035 }
}

/** The public runs of the list that this page cannot have, because the site has their grading and no report of them: how many, and how many of them left how many tasks without an answer. */
export function withoutReport(list) {
  const missing = list.filter(({ page, hidden }) => !page && !hidden)
  const lost = missing.map(({ tasks, finished }) => tasks - finished).filter((tasks) => tasks > 0)
  return { runs: missing.length, lost: lost.length, tasks: lost.reduce((sum, tasks) => sum + tasks, 0) }
}

/** The file of the page. `causes` holds for each judged full run the cause of every task without a score, `attempts` what triesByTask gives, `list` the list of all runs. */
export function buildErrors({ reports, jobs, causes, attempts, list }) {
  const sectors = Object.values(SECTORS)
  const words = []
  const placed = (word) => {
    const { reason, said } = placeOf(word)
    const at = words.findIndex((one) => one[0] === said && one[1] === reason)
    return at < 0 ? words.push([said, reason]) - 1 : at
  }
  const failed = new Map()
  const runs = reports.map((report) => {
    const { short_id: run, meta, summary, error_tasks: rows = [], narrative } = report
    const own = summary.total_tasks - summary.success_count - summary.error_count
    const again = triedAgain(report, attempts[run])
    must(rows.length === summary.error_count, `${run}: ${rows.length} rows for ${summary.error_count} tasks without an answer`)
    must(new Set(rows.map(({ task_id }) => task_id)).size === rows.length, `${run}: a task stands there twice`)
    must(own >= 0, `${run}: more tasks than it had`)
    if (again) {
      must(again.finished <= again.tasks && again.tasks - again.finished <= rows.length + own, `${run}: ${again.tasks} tried again, ${again.finished} of them finished, and ${rows.length} not finished`)
      if (again.where) must(again.before - again.finished === rows.length, `${run}: ${again.before} without an answer at first, ${again.finished} fewer later, and ${rows.length} at the end`)
    }
    // exp003 is sorted by the names of its errors: its one cause, "the program broke off", says less.
    const causeOf = ({ task_id }) => { const cause = causes[run]?.get(task_id); return cause === 'inference_failed' ? undefined : cause }
    return {
      run, model: meta.model, date: meta.date, tasks: summary.total_tasks,
      mode: meta.execution_mode,
      ...(isHiddenOfficialExperiment({ short_id: run, experiment_name: meta.experiment_name }) ? { hidden: true } : {}),
      // Answers that the model's own check refused in the end. Only a few runs stored that.
      own, again, analysis: Boolean(narrative?.failure_patterns || narrative?.recommendations),
      // The run did not write these causes down in one word. We read them out of its record, for the first page too.
      ...(rows.some(causeOf) ? { read: true } : {}),
      failed: rows.map((row) => {
        const job = jobs.get(row.task_id)
        must(job && SECTORS[job.sector], `${run}: no sector for ${row.task_id.slice(0, 8)}`)
        failed.set(row.task_id, [row.task_id.slice(0, 8), sectors.indexOf(SECTORS[job.sector]), job.occupation])
        const word = causeOf(row) ?? wordOf(row)
        if (word === 'none') warn(`${run}: ${row.task_id.slice(0, 8)} has no recorded reason, and the page says so`)
        else if (isNewWord(word)) warn(`${run}: "${word}" has no plain name in src/lib/whyNotFinished.js, so the page shows it as "${placeOf(word).said}"`)
        return [row.task_id, placed(word)]
      }),
    }
  }).sort((a, b) => b.date.localeCompare(a.date, 'en') || b.run.localeCompare(a.run, 'en', { numeric: true }))
  const order = [...failed].sort(([, a], [, b]) => a[1] - b[1] || a[2].localeCompare(b[2], 'en') || a[0].localeCompare(b[0], 'en'))
  const at = new Map(order.map(([id], index) => [id, index]))
  must(new Set(order.map(([, [short]]) => short)).size === order.length, 'two tasks share their first eight characters')
  return {
    schema: 'errors-v1',
    full: OFFICIAL_TASK_COUNT,
    sectors: sectors.map((name) => [name, [...jobs.values()].filter(({ sector }) => SECTORS[sector] === name).length]),
    reasons: REASONS.map(({ id, name }) => ({ id, name })),
    words,
    tasks: order.map(([, task]) => task),
    runs: runs.map((run) => ({ ...run, failed: run.failed.map(([id, word]) => [at.get(id), word]) })),
    withoutReport: withoutReport(list),
  }
}

async function readAll(root = ROOT) {
  const generated = join(root, 'public', 'generated')
  const [{ reports }, { jobs, causes }, attempts, { runs: list }] = await Promise.all([json(join(generated, 'reports-index.json')), readSources(root), triesByTask(root), json(join(generated, 'runs.json'))])
  // A report that only this site has keeps the recorded words in its own file.
  const whole = await Promise.all(reports.map(async (report) => (report.served_locally ? { ...report, error_tasks: withRecordedReasons(await json(join(generated, 'reports', `${report.short_id}.json`))) } : report)))
  return { reports: whole, jobs, causes, attempts, list }
}

async function main() {
  const errors = buildErrors(await readAll())
  const path = join(GENERATED, 'errors.json')
  await mkdir(dirname(path), { recursive: true })
  const text = `${JSON.stringify(errors)}\n`
  await writeFile(path, text)
  console.log(`✅ errors.json: ${errors.runs.length} runs, ${errors.runs.reduce((sum, { failed }) => sum + failed.length, 0)} times without an answer on ${errors.tasks.length} tasks (${Math.round(text.length / 1024)} KB)`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
