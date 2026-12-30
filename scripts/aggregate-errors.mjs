#!/usr/bin/env node

// aggregate-errors.mjs
// The tasks that ended without an answer, run by run, for the page "Errors".
//
// Reads the index of the reports, and for the full runs that were judged the same
// recorded causes as the first page (aggregate-results.mjs), so that both pages say
// the same. Writes one small file, public/generated/errors.json. The build stops
// when the counts of a run do not add up.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isHiddenOfficialExperiment, OFFICIAL_TASK_COUNT } from '../src/lib/officialExperimentScope.js'
import { composedEntrySummary, withRecordedReasons } from './aggregate-reports.mjs'
import { EXP035_OUTCOMES, SECTORS, readSources } from './aggregate-results.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const GENERATED = join(ROOT, 'public', 'generated')

const NO_FILE = 'no usable file'
const NO_START = 'the Codex tool did not start'
const SETUP = 'stopped by a check of the setup'
const STOPPED = 'the Codex tool stopped with an error'
const SPENT = 'our spending limit was reached'
const UNREAD = "the program's output could not be read"
/**
 * The reasons as the page draws them, with every word that a record may hold and
 * how the page says it. All errors of the program are one reason: the name of a
 * Python error does not say what went wrong (a missing column can be a KeyError or
 * a ValueError), so the page shows that name and draws no conclusion from it.
 */
export const REASONS = [
  { id: 'requests', name: 'Too many requests', words: { rate_limit: 'too many requests', rate_limited: 'too many requests' } },
  { id: 'connection', name: 'The connection broke or the server was busy', words: { connection: 'the connection broke', transport_error: 'the connection broke', server_503: 'the server was busy', infrastructure: 'a fault of the service', azure_timeout: 'the service was too slow' } },
  { id: 'filter', name: 'Stopped by the content filter', words: { content_filter: 'the content filter', content_filtered: 'the content filter' } },
  { id: 'limit', name: 'Hit a limit of time, length or memory', words: { turn_timeout: 'more than our 30 minutes', timeout: 'a time limit', task_deadline_exhausted: 'a time limit', time_budget_observation_deadline_exhausted: 'a time limit', output_limit: "the model's own limit of length", out_of_memory: 'not enough memory', _ArrayMemoryError: 'not enough memory', MemoryError: 'not enough memory' } },
  { id: 'unreadable', name: 'Python could not read the program', words: { SyntaxError: 'SyntaxError', IndentationError: 'IndentationError', syntax_error: 'SyntaxError' } },
  { id: 'program', name: 'The program stopped with an error', words: { schema_error: 'KeyError', api_compatibility: 'AttributeError', file_not_found: 'FileNotFoundError', import_error: 'ImportError', type_error: 'TypeError', value_error: 'ValueError', permission_error: 'PermissionError', StopIteration: 'StopIteration', execution_error: 'an error without a name' } },
  { id: 'other', name: 'Something else', words: {
    no_file: NO_FILE, model_other: NO_FILE, no_deliverable: NO_FILE, deliverable_contract: NO_FILE, output_verification: NO_FILE, output_validation: NO_FILE, artifact_verification_failed: NO_FILE, artifact_finalization_failed: NO_FILE,
    no_program: 'no program in the reply', no_code: 'no program in the reply', invalid_content: 'invalid content', binary_decode_error: UNREAD,
    turn_failed: STOPPED, unclassified_failure: STOPPED, runtime_unavailable: NO_START, runtime_start_failed: NO_START, session_start_failed: NO_START, turn_start_failed: NO_START,
    backend_unavailable: 'the program could not be started', workspace_error: 'the work folder could not be made', reference_error: "the task's files could not be copied", task_attempt_budget_exhausted: 'no more tries were allowed',
    model_mismatch: SETUP, task_deadline_state_refused: SETUP, time_budget_observation_admission_refused: SETUP, time_budget_observation_cleanup_unconfirmed: SETUP, execution_environment_refused: SETUP, execution_environment_changed: SETUP,
    sol_batch_context_window_mismatch: SETUP, sol_batch_gate_unverified: SETUP, sol_batch_listening_note_missing: SETUP, sol_gate: SETUP, usd_ceiling_reached: SPENT, usd_gate: SPENT,
  } },
  { id: 'none', name: 'No reason recorded', words: { none: 'no reason recorded' } },
]
const PLACE = new Map(REASONS.flatMap(({ words }, reason) => Object.entries(words).map(([word, said]) => [word, { reason, said }])))

const must = (condition, message) => { if (!condition) throw new Error(`errors: ${message}`) }

/** The name of the error in a line of a Python traceback. The library stays in front of a name that is only "error". */
const nameIn = (line) => line.match(/^(?:[a-z_]\w*\.)*([A-Za-z_]\w*(?:Error|Exception)|StopIteration)(?::|$)/)?.[1] ?? line.match(/^([a-z_]\w*\.error)(?::|$)/)?.[1]

/** The word for how a task ended, out of what the run left: the name in the text of the error, a category, or only the type. */
export function wordOf({ error = '', error_category: category, error_type: type }) {
  if (error.startsWith('memory_error:')) return 'out_of_memory'
  if (error.startsWith('needs_files=True but no deliverable')) return 'no_file'
  if (error.startsWith('No Python code found')) return 'no_program'
  // Not an error of the program: our runner could not read as text what the program had printed.
  if (error.startsWith("Execution error: 'utf-8' codec can't decode")) return 'binary_decode_error'
  const last = error.split('\n').reverse().map((line) => nameIn(line.trim())).find(Boolean)
  if (last) return last
  if (category) return category
  return error.trim() ? 'execution_error' : (type && type !== 'TaskExecutionError' ? type : 'none')
}

/** Where a word belongs and how the page says it. The runs may write a word that is new: it is shown as it is. */
export function placeOf(word) {
  const known = PLACE.get(word)
  if (known) return known
  if (/(Error|Exception|\.error)$/.test(word)) return { reason: REASONS.findIndex(({ id }) => id === 'program'), said: word }
  return { reason: REASONS.findIndex(({ id }) => id === 'other'), said: word.replace(/_/g, ' ') }
}

/** Complete costs with one call of the model for each task: none was tried twice. */
const triedOnce = ({ summary, cost_summary: costs }) => {
  const { status, measured_tasks: measured, components = [] } = costs?.problem_solving_cost ?? {}
  return status === 'complete' && measured === summary.total_tasks && components.reduce((total, { model_calls: calls }) => total + calls, 0) === summary.total_tasks
}

/**
 * How many tasks a run tried again and how many of those then finished, over all
 * rounds: `where` is the run that did it when it was another one. Null where the
 * run did not count it.
 */
export function triedAgain(report, attempts) {
  const composed = composedEntrySummary(report.meta)
  if (composed) return { tasks: composed.retry_rows, finished: composed.retry_recovered, where: composed.retry_parts.map((id) => id.split('_')[0]), before: composed.first_attempt_error_count }
  if (attempts) return { tasks: attempts.filter((row) => row.attempts > 1).length, finished: attempts.filter((row) => row.attempts > 1 && row.status === 'success').length }
  const rounds = Object.values(report.recovery_stats?.resume_rounds?.per_round ?? {})
  if (!rounds.length) return triedOnce(report) ? { tasks: 0, finished: 0 } : null
  const sum = (field) => rounds.reduce((total, round) => total + round[field], 0)
  must(sum('attempted') === report.summary.retried_count, `${report.short_id}: the rounds count ${sum('attempted')} tasks, the summary ${report.summary.retried_count}`)
  return { tasks: sum('attempted'), finished: sum('recovered') }
}

/** The tries of each task in a report that kept them only in its costs: one call of the model is one try. */
export const triesIn = ({ task_results: rows }) => rows.map(({ status, problem_solving_cost: cost }) => ({ status, attempts: cost.model_calls }))

/** The file of the page. `causes` holds for each judged full run the cause of every task without a score, `attempts` the tries of a run that counted them by task. */
export function buildErrors({ reports, jobs, causes, attempts }) {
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
        return [row.task_id, placed(causeOf(row) ?? wordOf(row))]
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
  }
}

const json = async (path) => JSON.parse(await readFile(path, 'utf8'))

async function readAll(root = ROOT) {
  const generated = join(root, 'public', 'generated')
  const [{ reports }, { jobs, causes }, outcomes] = await Promise.all([json(join(generated, 'reports-index.json')), readSources(root), json(join(root, EXP035_OUTCOMES))])
  const attempts = { exp035: outcomes }
  // A report that only this site has keeps the recorded words in its own file. exp034 counted its tries there too, and not in its summary.
  const whole = await Promise.all(reports.map(async (report) => {
    if (!report.served_locally) return report
    const own = await json(join(generated, 'reports', `${report.short_id}.json`))
    if (report.short_id === 'exp034') attempts.exp034 = triesIn(own)
    return { ...report, error_tasks: withRecordedReasons(own) }
  }))
  return { reports: whole, jobs, causes, attempts }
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
