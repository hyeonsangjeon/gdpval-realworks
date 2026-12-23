// What a chart of the notes may be made of. Every published file a chart needs
// is read here, checked once against itself, and handed out frozen. A chart
// builder never opens a file: it asks for a run, a grade or the list of tasks,
// and what it asked for is written down as the chart's source.
//
// Everything here names the file it wants. Nothing counts files, takes "the
// newest" or walks a folder, so a new report or grade cannot break the build:
// `npm run aggregate` also runs at the end of every paid grading job.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import YAML from 'yaml'
import { OFFICIAL_GRADE_IDS } from '../../src/lib/officialExperimentScope.js'

export const SECTORS = {
  'Finance and Insurance': 'finance',
  Government: 'government',
  'Health Care and Social Assistance': 'health',
  Information: 'information',
  Manufacturing: 'manufacturing',
  'Professional, Scientific, and Technical Services': 'professional',
  'Real Estate and Rental and Leasing': 'real-estate',
  'Retail Trade': 'retail',
  'Wholesale Trade': 'wholesale',
}

/** From this day a result the model itself scored below 5 is no longer recorded as a success. */
export const RULE_CHANGED = '2026-05-17'
export const PASS_MARK = 5

export const must = (condition, message) => { if (!condition) throw new Error(message) }
const short = (taskId) => taskId.slice(0, 8)
const slugOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** The 220 tasks in the order of the public catalog. A chart names a task by its place in this list. */
function readTasks({ tasks }) {
  must(tasks.length === 220, `the catalog has ${tasks.length} tasks`)
  const list = tasks.map((task, index) => Object.freeze({
    index,
    id: short(task.task_id),
    sector: SECTORS[task.sector],
    occupation: slugOf(task.occupation),
    sound: task.reference_file_extensions.some((extension) => /^\.(?:wav|mp3|aif|aiff|m4a|flac)$/i.test(extension)),
    video: task.reference_file_extensions.some((extension) => /^\.(?:mp4|mov|avi|mkv)$/i.test(extension)),
  }))
  must(new Set(list.map((task) => task.id)).size === 220, 'two tasks share their first eight characters')
  must(list.every((task) => task.sector), 'a task has an unknown sector')
  return Object.freeze(list)
}

/** One experiment from the report index, with what was recorded for each task. */
function readRun(entry, tasks) {
  const { short_id: id, meta, summary } = entry
  const say = (what) => `${id}: ${what}`
  const errors = new Set(entry.error_tasks.map((task) => short(task.task_id)))
  const scores = new Map(Object.entries(entry.task_qa ?? {}).map(([taskId, score]) => [short(taskId), score]))
  must(errors.size === summary.error_count, say(`${errors.size} errors are listed and ${summary.error_count} are counted`))
  must([...scores.values()].every((score) => Number.isInteger(score) && score >= 0 && score <= 10), say('a self-check score is off the scale'))
  must([...scores.keys()].every((task) => !errors.has(task)), say('a task that stopped on an error has a score'))

  const checked = scores.size > 0
  const strict = meta.date >= RULE_CHANGED
  /** As the run itself recorded it. Before the rule changed, a low score stayed a success. */
  const recorded = (task) => (errors.has(task) ? 'error' : strict && scores.get(task) < PASS_MARK ? 'failed' : 'success')
  /** The same task under one rule for every run: an error, or the model's own score below 5. */
  const byOneRule = (task) => (errors.has(task) ? 'error' : !checked ? 'none' : scores.get(task) < PASS_MARK ? 'failed' : 'success')
  const covered = summary.total_tasks === tasks.length ? tasks.map((task) => task.id) : [...new Set([...scores.keys(), ...errors])]
  must(covered.length === summary.total_tasks, say(`${covered.length} of ${summary.total_tasks} tasks can be named`))
  must(!checked || covered.every((task) => errors.has(task) || scores.has(task)), say('a finished task has no score'))
  const won = covered.filter((task) => recorded(task) === 'success').length
  must(won === summary.success_count, say(`${won} successes by task, ${summary.success_count} in the summary`))

  return Object.freeze({
    id, date: meta.date, model: meta.model, place: meta.execution_mode, total: summary.total_tasks,
    success: won, error: errors.size, failed: covered.length - won - errors.size, checked,
    seconds: summary.avg_latency_ms / 1000,
    covered: Object.freeze(covered), recorded, byOneRule,
    score: (task) => scores.get(task) ?? null,
    /** One number for each industry, the largest first. */
    sectors: (value) => entry.sector_breakdown.map((row) => ({ key: SECTORS[row.sector], value: value(row) })).sort((a, b) => b.value - a.value || a.key.localeCompare(b.key, 'en')),
  })
}

/** The task table of a report.md: also how long each task took and whether it was run again. */
function readTable(text, run) {
  const rows = [...text.matchAll(/^\| \d+ \| `([0-9a-f]{8})…` \|[^|]*\|[^|]*\| \S+ (success|error|qa_failed) \| (Yes|-) \| (\d+) \| (?:(\d+)\/10|-) \| (?:(\d+)ms|-) \|/gm)]
    .map(([, id, status, again, files, score, ms]) => ({ id, status: status === 'qa_failed' ? 'failed' : status, again: again === 'Yes', files: Number(files), score: score ? Number(score) : null, seconds: ms ? Number(ms) / 1000 : null }))
  must(rows.length === run.total, `${run.id}: the report table has ${rows.length} rows`)
  for (const row of rows) must(row.status === run.recorded(row.id) && row.score === run.score(row.id), `${run.id}: the table and the index differ on ${row.id}`)
  return new Map(rows.map((row) => [row.id, Object.freeze(row)]))
}

/**
 * The published grade of a run: another model's score for each task, by a
 * rubric. Only the three headline grades, and they do not count the same tasks:
 * exp003 counts a task without a usable file as 0, so all 220 have a score,
 * while exp035 (142) and exp042 (213) leave such a task out. `zeroUnread` is
 * how many of the scores are a 0 that no judge read anything for. The index
 * rounds a score of 99 or more up to 100 and one of 1 or less down to 0 for the
 * dashboard's badges; `pct_exact` keeps what the judge gave, and that is the
 * score here.
 */
function readGrade(entry) {
  const rows = new Map(entry.tasks.map((task) => [short(task.task_id), {
    score: task.avg_score === null ? null : Number((task.pct_exact ?? task.avg_score * 100).toFixed(2)), read: task.reached_judge,
  }]))
  const graded = [...rows.values()].filter((row) => row.score !== null)
  must(rows.size === 220 && graded.length === entry.summary.graded_tasks, `${entry.id}: ${graded.length} graded rows, ${entry.summary.graded_tasks} in the summary`)
  must(graded.every((row) => row.read || row.score === 0), `${entry.id}: a score that no judge gave`)
  const average = graded.reduce((sum, row) => sum + row.score, 0) / graded.length
  must(Math.abs(average - entry.summary.avg_score_pct) < 0.006, `${entry.id}: the rows average ${average.toFixed(2)}, the summary says ${entry.summary.avg_score_pct}`)
  return Object.freeze({
    id: entry.id, average: entry.summary.avg_score_pct, graded: graded.length, total: 220, zeroUnread: graded.filter((row) => !row.read).length,
    score: (task) => rows.get(task)?.score ?? null,
  })
}

export async function loadSources(root) {
  const text = (path) => readFile(join(root, path), 'utf8')
  const json = (path) => text(path).then(JSON.parse)
  const [catalog, index, grades] = await Promise.all([
    json('batch-runner/experiments/execution_envelope/gdpval_task_catalog.json'),
    json('public/generated/reports-index.json'),
    json('public/generated/grades-index.json'),
  ])
  const tasks = readTasks(catalog)
  const runs = new Map()
  const run = (id) => {
    if (!runs.has(id)) {
      const found = index.reports.filter((entry) => entry.short_id === id)
      must(found.length === 1, `${id} is in the report index ${found.length} times`)
      runs.set(id, { entry: found[0], run: readRun(found[0], tasks) })
    }
    return runs.get(id)
  }

  /** What one chart may ask for. `used` fills with every file it was given something from. */
  return {
    tasks,
    forChart: () => {
      const used = new Set()
      const note = (source, value) => { used.add(source); return value }
      return {
        used,
        tasks: () => note('tasks', tasks),
        run: (id) => note(`report:${id}`, run(id).run),
        /** Asynchronous: these files are only read when a chart needs them. */
        table: async (id) => {
          const { entry, run: known } = run(id)
          return note(`report:${id}`, readTable(await text(`batch-runner/results/${entry.meta.experiment_id}/report/report.md`), known))
        },
        grade: (id) => {
          const found = grades.filter((entry) => OFFICIAL_GRADE_IDS.has(entry.id) && entry.id.startsWith(`${id}_`))
          must(found.length === 1, `${id} has ${found.length} headline grades`)
          return note(`grade:${id}`, readGrade(found[0]))
        },
        note: async (name) => note(`note:${name}`, await json(`public/generated/${name}-note.json`)),
        settings: async (id) => note(`settings:${id}`, YAML.parse(await text(`batch-runner/experiments/${run(id).entry.meta.experiment_id}.yaml`))),
        facts: async (slug) => note(`facts:${slug}`, YAML.parse(await text(`data/notes/charts/${slug}.yaml`))),
      }
    },
  }
}
