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

/**
 * The reasons as the page draws them, with every word that a record may hold and
 * how the page says it. A Python error is sorted by its name alone: what the
 * program looked for, or which value did not fit, is in no record as a word.
 */
export const REASONS = [
  { id: 'requests', name: 'Too many requests', words: { rate_limit: 'too many requests', rate_limited: 'too many requests' } },
  { id: 'connection', name: 'The connection broke or the server was busy', words: { connection: 'the connection broke', transport_error: 'the connection broke', server_503: 'the server was busy', infrastructure: 'a fault of the service', azure_timeout: 'the service was too slow' } },
  { id: 'filter', name: 'Stopped by the content filter', words: { content_filter: 'the content filter', content_filtered: 'the content filter' } },
  { id: 'limit', name: 'Hit a limit of time, length or memory', words: { turn_timeout: 'more than our 30 minutes', timeout: 'a time limit', output_limit: "the model's own limit of length", out_of_memory: 'not enough memory', _ArrayMemoryError: 'not enough memory', MemoryError: 'not enough memory' } },
  { id: 'unreadable', name: 'Python could not read the program', words: { SyntaxError: 'SyntaxError', IndentationError: 'IndentationError', syntax_error: 'SyntaxError' } },
  { id: 'missing', name: 'The program looked for something that was not there', words: { KeyError: 'KeyError', IndexError: 'IndexError', NameError: 'NameError', AttributeError: 'AttributeError', StopIteration: 'StopIteration', FileNotFoundError: 'FileNotFoundError', ModuleNotFoundError: 'ModuleNotFoundError', ImportError: 'ImportError', schema_error: 'KeyError', api_compatibility: 'AttributeError', file_not_found: 'FileNotFoundError', import_error: 'ImportError' } },
  { id: 'program', name: 'Another error in the program', words: { type_error: 'TypeError', value_error: 'ValueError', binary_decode_error: 'UnicodeDecodeError', permission_error: 'PermissionError', execution_error: 'an error without a name' } },
  { id: 'other', name: 'Something else, such as no usable file', words: { no_file: 'no usable file', no_program: 'no program in the reply', model_other: 'no usable file', no_deliverable: 'no usable file', invalid_content: 'invalid content' } },
  { id: 'none', name: 'No reason recorded', words: { none: 'no reason recorded' } },
]
const PLACE = new Map(REASONS.flatMap(({ words }, reason) => Object.entries(words).map(([word, said]) => [word, { reason, said }])))

const must = (condition, message) => { if (!condition) throw new Error(`errors: ${message}`) }

/** The name of the error in a line of a Python traceback. The library stays in front of a name that is only "error". */
const nameIn = (line) => line.match(/^(?:[a-z_]\w*\.)*([A-Za-z_]\w*(?:Error|Exception)|StopIteration)(?::|$)/)?.[1] ?? line.match(/^([a-z_]\w*\.error)(?::|$)/)?.[1]

/** The word for how a task ended, out of what the run left: the text of the error, a category, or only its type. */
export function wordOf({ error = '', error_category: category, error_type: type }) {
  if (error.startsWith('memory_error:')) return 'out_of_memory'
  if (error.startsWith('needs_files=True but no deliverable')) return 'no_file'
  if (error.startsWith('No Python code found')) return 'no_program'
  if (error.startsWith("Execution error: 'utf-8' codec can't decode")) return 'UnicodeDecodeError'
  const last = error.split('\n').reverse().map((line) => nameIn(line.trim())).find(Boolean)
  if (last) return last
  if (error.trim()) return 'execution_error'
  return category || (type && type !== 'TaskExecutionError' ? type : 'none')
}

/** Where a word belongs and how the page says it. The runs may write a word that is new: it is shown as it is. */
export function placeOf(word) {
  const known = PLACE.get(word)
  if (known) return known
  if (/(Error|Exception|\.error)$/.test(word)) return { reason: REASONS.findIndex(({ id }) => id === 'program'), said: word }
  return { reason: REASONS.findIndex(({ id }) => id === 'other'), said: word.replace(/_/g, ' ') }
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
  if (!rounds.length) return null
  const sum = (field) => rounds.reduce((total, round) => total + round[field], 0)
  must(sum('attempted') === report.summary.retried_count, `${report.short_id}: the rounds count ${sum('attempted')} tasks, the summary ${report.summary.retried_count}`)
  return { tasks: sum('attempted'), finished: sum('recovered') }
}

/** The file of the page. `causes` holds for each judged full run the recorded cause of every task without a score, `attempts` the tries of a run that counted them by task. */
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
    return {
      run, model: meta.model, date: meta.date, tasks: summary.total_tasks,
      mode: meta.execution_mode,
      ...(isHiddenOfficialExperiment({ short_id: run, experiment_name: meta.experiment_name }) ? { hidden: true } : {}),
      // Answers that the model's own check refused in the end. Only a few runs stored that.
      own, again, analysis: Boolean(narrative?.failure_patterns || narrative?.recommendations),
      failed: rows.map((row) => {
        const job = jobs.get(row.task_id)
        must(job && SECTORS[job.sector], `${run}: no sector for ${row.task_id.slice(0, 8)}`)
        const cause = causes[run]?.get(row.task_id) ?? wordOf(row)
        failed.set(row.task_id, [row.task_id.slice(0, 8), sectors.indexOf(SECTORS[job.sector]), job.occupation])
        // exp003 is sorted by the names of its errors: its one cause, "the program broke off", says less.
        return [row.task_id, placed(cause === 'inference_failed' ? wordOf(row) : cause)]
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
  // A report that only this site has keeps the recorded words in its own file.
  const whole = await Promise.all(reports.map(async (report) => (report.served_locally ? { ...report, error_tasks: withRecordedReasons(await json(join(generated, 'reports', `${report.short_id}.json`))) } : report)))
  return { reports: whole, jobs, causes, attempts: { exp035: outcomes } }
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
