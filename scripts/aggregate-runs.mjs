#!/usr/bin/env node

// aggregate-runs.mjs
// The list of runs: every public run in one small file, public/generated/runs.json.
//
// Joins what the steps before it built (the reports, the published grades, the
// sectors of the tasks) with the records of the runs that were only judged, and
// with one sentence for each run on what was different about it
// (src/data/runDifferences.json). Which runs are public is decided where the other
// pages decide it. The build stops when two sources contradict each other. What a
// new run does not say yet never stops it: the list falls back, and the console
// names the run and what is missing.

import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { composedEntryOfGradeId, isHiddenOfficialExperiment, isOfficialGradeId, OFFICIAL_TASK_COUNT } from '../src/lib/officialExperimentScope.js'
import { SECTORS, scoreOf, stateOf } from './aggregate-results.mjs'
import { loadOfficialFilter } from './load-official-filter.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const RECORDS = join('batch-runner', 'docs', 'run_records')
const { isHiddenGrade } = await loadOfficialFilter()

const must = (condition, message) => { if (!condition) throw new Error(`runs: ${message}`) }
const warn = (message) => console.warn(`⚠️  runs: ${message}`)
const round = (value, digits = 2) => Number(value.toFixed(digits))
const mean = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null)
const shortId = (id) => /^exp\d+[a-z]*/.exec(id)?.[0] ?? id
const runOf = (grade) => shortId(grade.experiment_id)
const idOf = (task) => task.task_id.slice(0, 8)

/** `138m 37s` in seconds. A run that did not record its time says `N/A`, and has none here. */
export function secondsOf(text) {
  const [, minutes, seconds] = /^(\d+)m (\d+)s$/.exec(text ?? '') ?? []
  return minutes === undefined ? null : Number(minutes) * 60 + Number(seconds)
}

/**
 * What the report of a run states at its top, or null where it has no date or no counts. `failed` are
 * the tasks that it lists with an error, or null where they are not as many as it counts.
 */
export function readStageReport(text) {
  const cell = (name) => new RegExp(`^\\| (?:\\*\\*)?${name}(?:\\*\\*)? \\| ([^|]+?) \\|$`, 'm').exec(text)?.[1]
  const [date, duration, tasks, errors] = ['Date', 'Duration', 'Total Tasks', 'Errors'].map(cell)
  if (!/^\d{4}-\d\d-\d\d$/.test(date ?? '') || !tasks || !errors) return null
  const failed = [...text.matchAll(/^\| \d+ \| `([0-9a-f]{8})…` \|.*\| ❌ error \|/gm)].map(([, id]) => id)
  return { date, seconds: secondsOf(duration), tasks: Number(tasks), failed: failed.length === Number(errors) ? failed : null }
}

/**
 * What was different about a run, in one sentence for every place that says it: its line in
 * src/data/runDifferences.json. Without one, a part of a composed run says whose part it is, and any other
 * run says the set-up that its records name, or how many tasks it had.
 */
export function differenceOf({ run, tasks, model }, { line, owner, setup }) {
  if (line?.different) return line.different
  if (owner) return `One of the runs that ${shortId(owner)} was put together from.`
  const plain = setup?.replace(/\s*[\u2013\u2014]\s*/g, ', ').trim()
  const said = plain && /^[ -~]+$/.test(plain) && !plain.includes('!') ? `Recorded set-up: ${plain}.` : `${tasks} ${tasks === 1 ? 'task' : 'tasks'} with ${model}.`
  warn(`${run} has no line in src/data/runDifferences.json, so the site says: ${said}`)
  return said
}

/** For every sector: how many tasks the run had, how many it finished, and the score that the model gave itself there. */
const bySector = (count, own = () => null) => Object.keys(SECTORS).map((sector) => { const [tasks, finished] = count(sector); return [tasks, finished, own(sector)] })

/** A run with a page of its own. A task that ended in an error is not finished, whatever the run itself called a success. */
function fromReport(report, sectorOf) {
  const { meta, summary, sector_breakdown: sectors, error_tasks: errors, task_qa: own } = report
  const { short_id: run } = report
  must(errors.length === summary.error_count, `${run}: ${errors.length} tasks with an error, and the report says ${summary.error_count}`)
  const of = new Map(sectors.map((row) => [row.sector, row]))
  must([...of.keys()].every((sector) => SECTORS[sector]), `${run}: a sector without a name`)
  const parts = meta.parts ?? []
  const dates = parts.map(({ date }) => date).sort()
  const tried = parts.filter(({ role }) => role === 'retry')
  if (tried.length > 1) warn(`${run}: more than one run tried its failed tasks again, and the list has room for one, so it names none`)
  // The report rounds the average of a sector, and the page would round that once more. So it is worked out from the tasks.
  const ownIn = (sector) => mean(Object.entries(own ?? {}).filter(([id]) => sectorOf.get(id.slice(0, 8)) === SECTORS[sector]).map(([, score]) => score))
  const seconds = secondsOf(meta.duration)
  if (seconds === null) warn(`${run}: no time can be read from "${meta.duration}", so the list has a dash`)
  return {
    run,
    model: meta.model,
    from: dates[0] ?? meta.date,
    date: dates.at(-1) ?? meta.date,
    seconds,
    runs: parts.length || null,
    again: tried.length === 1 ? [shortId(tried[0].experiment_id), tried[0].task_count, tried[0].success_count] : null,
    tasks: summary.total_tasks,
    finished: summary.total_tasks - errors.length,
    own: summary.avg_qa_score,
    sectors: bySector(
      (sector) => { const all = of.get(sector)?.total ?? 0; return [all, all - errors.filter((task) => task.sector === sector).length] },
      (sector) => ownIn(sector) ?? of.get(sector)?.avg_qa_score ?? null,
    ),
  }
}

/**
 * A run that was judged and has no page: its days, its time and its failed tasks come from its own record.
 * Without one, its line can give the days, and a task that left no file counts as failed. That is not quite
 * the same, because a finished task can leave its answer without a file.
 */
function fromGrade(grade, record, line, sectorOf) {
  const run = runOf(grade)
  const { tasks } = grade
  if (record) must(record.tasks === tasks.length, `${run}: ${tasks.length} tasks in its grade, and its record says ${record.tasks}`)
  if (record && !record.failed) warn(`${run}: its record does not list as many errors as it counts, so the list takes the tasks without a file for the failed ones`)
  const failed = new Set(record?.failed ?? tasks.filter(({ outcome }) => ['no_deliverable', 'inference_failed'].includes(outcome)).map(idOf))
  const read = tasks.filter((task) => failed.has(idOf(task)) && stateOf(task) === 'judged').map(idOf)
  must(!read.length, `${run}: its record lists ${read.join(' and ')} with an error, and the judge read an answer to it`)
  const finished = tasks.length - failed.size
  const known = record || (line?.from && line.to)
  const judged = grade.graded_at?.slice(0, 10)
  must(known || judged, `${run}: no record says when it ran or when it was judged`)
  if (!known) warn(`${run}: no record says when it ran, so the list has the day of its judging. Its line in src/data/runDifferences.json can say "from" and "to"`)
  if (record && record.seconds === null) warn(`${run}: its record has no time, so the list has a dash`)
  const here = (sector) => tasks.filter((task) => sectorOf.get(idOf(task)) === SECTORS[sector])
  return {
    run,
    model: grade.inference_model,
    from: record?.date ?? (known ? line.from : judged),
    date: record?.date ?? (known ? line.to : judged),
    ...(known ? {} : { dayOfJudging: true }),
    seconds: record?.seconds ?? null,
    runs: null,
    again: null,
    tasks: tasks.length,
    finished,
    own: null,
    sectors: bySector((sector) => [here(sector).length, here(sector).filter((task) => !failed.has(idOf(task))).length]),
  }
}

/** What the judge made of a run: the published average and how many tasks stand in it. A judging can end without any score. */
function judgedAs(grade) {
  const { avg_score_pct: published, graded_tasks: counted } = grade.summary
  const scores = grade.tasks.map(scoreOf).filter((score) => score !== null)
  const average = scores.length ? round(mean(scores), 4) : null
  // The published average was rounded to two digits by another program. The pages print one digit, so they get the average before it was rounded.
  must(scores.length === (counted ?? 0) && (average === null || Math.abs(average - published) < 0.011), `${runOf(grade)}: the rows give ${average} over ${scores.length}, the grade says ${published} over ${counted}`)
  const by = { grade: grade.id, judge: grade.judge_model }
  if (average !== null) return { ...by, score: average, counted, read: grade.tasks.filter((task) => stateOf(task) === 'judged').length }
  warn(`${runOf(grade)}: it was judged, and no task has a score`)
  return { ...by, score: null, counted: null, read: null }
}

/** The largest set of tasks that several runs did, below all 220: how much such a small test moves from one run to the next. */
function sameTasks(grades, tasksOf) {
  const groups = new Map()
  for (const grade of grades) {
    if (grade.tasks.length === OFFICIAL_TASK_COUNT) continue
    const key = grade.tasks.map(idOf).sort().join(' ')
    groups.set(key, [...(groups.get(key) ?? []), grade])
  }
  const [key, some] = [...groups].sort((a, b) => b[1].length - a[1].length)[0] ?? ['', []]
  if (some.length < 3) return null
  return {
    runs: some.map(runOf),
    // Is a missing file the only reason for a missing score here? Then the page can say so.
    noFile: some.every((grade) => grade.tasks.every((task) => scoreOf(task) !== null || task.outcome === 'no_deliverable')),
    tasks: key.split(' ').map((id) => ({ id, job: tasksOf.get(id)?.job ?? id, scores: some.map((grade) => { const score = scoreOf(grade.tasks.find((task) => task.task_id.startsWith(id))); return score === null ? null : round(score) }) })),
  }
}

export function buildRuns({ index, grades, tasks, records, lines, setups = {} }) {
  const known = new Map(tasks.map((task) => [task.id, task]))
  const sectorOf = new Map(tasks.map(({ id, sector }) => [id, sector]))
  // Of two published grades the page of a run reads the first, so the list does too.
  const gradeOf = new Map()
  for (const grade of grades.filter((one) => !isHiddenGrade(one))) {
    const first = gradeOf.get(runOf(grade))
    if (first) warn(`${runOf(grade)} has more than one published grade. The list shows ${first.id}, not ${grade.id}`)
    else gradeOf.set(runOf(grade), grade)
  }
  const none = { grade: null, judge: null, score: null, counted: null, read: null }
  const pages = index.reports.map((report) => {
    const row = fromReport(report, sectorOf)
    const grade = gradeOf.get(row.run)
    if (grade) must(grade.tasks.length === row.tasks && grade.inference_model === row.model, `${row.run}: its grade and its report are not about the same run`)
    const entry = index.cross_experiment.experiments.find(({ short_id: id }) => id === row.run)
    return { ...row, page: true, hidden: isHiddenOfficialExperiment(entry), ...(grade ? judgedAs(grade) : none), different: differenceOf(row, { line: lines[row.run], setup: report.meta.condition_name }) }
  })
  const withPage = new Set(pages.map(({ run }) => run))
  // A part of a composed run stands in its row. Only `?debug=1` lists it on its own.
  const parts = grades.filter((grade) => composedEntryOfGradeId(grade.id) && !gradeOf.has(runOf(grade)))
  const alone = [...gradeOf.values(), ...parts].filter((grade) => !withPage.has(runOf(grade))).map((grade) => {
    const run = runOf(grade)
    const row = fromGrade(grade, records[grade.experiment_id], lines[run], sectorOf)
    return { ...row, page: false, hidden: isHiddenGrade(grade), ...judgedAs(grade), different: differenceOf(row, { line: lines[run], owner: composedEntryOfGradeId(grade.id), setup: setups[run] }) }
  })
  const runs = [...pages, ...alone].sort((a, b) => b.date.localeCompare(a.date) || b.run.localeCompare(a.run, 'en'))
  must(new Set(runs.map(({ run }) => run)).size === runs.length, 'a run stands in the list twice')
  must([...gradeOf.values()].filter(({ id }) => isOfficialGradeId(id)).every((grade) => withPage.has(runOf(grade))), 'a full run that was judged has no page')
  for (const { run, tasks: all, finished, sectors } of runs) must([0, 1].every((at) => sectors.reduce((sum, row) => sum + row[at], 0) === [all, finished][at]), `${run}: its sectors do not add up to ${finished} of ${all} tasks`)
  return { schema: 'runs-v1', generated: index._generated, all: OFFICIAL_TASK_COUNT, sectors: Object.values(SECTORS), runs, repeat: sameTasks([...gradeOf.values()], known) }
}

const json = async (path) => JSON.parse(await readFile(path, 'utf8'))

export async function readSources(root = ROOT) {
  const generated = (name) => json(join(root, 'public', 'generated', `${name}.json`))
  const [index, grades, results, lines] = await Promise.all([generated('reports-index'), generated('grades-index'), generated('results'), json(join(root, 'src', 'data', 'runDifferences.json'))])
  const records = {}
  for (const folder of await readdir(join(root, RECORDS), { withFileTypes: true })) {
    if (!folder.isDirectory()) continue
    const files = await readdir(join(root, RECORDS, folder.name, 'stage_reports')).catch((failure) => { if (failure.code === 'ENOENT') return []; throw failure })
    for (const file of files.filter((name) => name.endsWith('.report.md'))) {
      const record = readStageReport(await readFile(join(root, RECORDS, folder.name, 'stage_reports', file), 'utf8'))
      if (record) records[file.replace(/\.report\.md$/, '')] = record
      else warn(`${folder.name}/stage_reports/${file} has no date or no counts, so the list does not use it`)
    }
  }
  const setups = {}
  for (const grade of grades) {
    if (lines[runOf(grade)]) continue
    const settings = await readFile(join(root, 'batch-runner', 'experiments', `${grade.experiment_id}.yaml`), 'utf8').catch((failure) => { if (failure.code === 'ENOENT') return ''; throw failure })
    setups[runOf(grade)] = parse(settings)?.condition_a?.name
  }
  return { index, grades, tasks: results.tasks.map(([id, sector, job]) => ({ id, sector: results.sectors[sector], job })), records, lines, setups }
}

async function main() {
  const file = buildRuns(await readSources())
  const text = `${JSON.stringify(file)}\n`
  await writeFile(join(ROOT, 'public', 'generated', 'runs.json'), text)
  const open = file.runs.filter(({ hidden }) => !hidden)
  console.log(`✅ runs.json: ${open.length} public runs, ${open.filter(({ tasks }) => tasks === file.all).length} of them over all ${file.all} tasks (${Math.round(text.length / 1024)} KB)`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
