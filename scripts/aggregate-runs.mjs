#!/usr/bin/env node

// aggregate-runs.mjs
// The list of runs: every public run in one small file, public/generated/runs.json.
//
// Joins what the steps before it built (the reports, the published grades, the
// sectors of the tasks) with the records of the runs that were only judged, and
// with one sentence for each run on what was different about it
// (src/data/runDifferences.json). Which runs are public is decided where the other
// pages decide it. The build stops when two sources do not agree on a run.

import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { composedEntryOfGradeId, isHiddenOfficialExperiment, isOfficialGradeId, OFFICIAL_TASK_COUNT } from '../src/lib/officialExperimentScope.js'
import { isHiddenGrade } from '../src/lib/officialFilter.ts'
import { SECTORS, scoreOf, stateOf } from './aggregate-results.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const RECORDS = join('batch-runner', 'docs', 'run_records')

const must = (condition, message) => { if (!condition) throw new Error(`runs: ${message}`) }
const round = (value, digits = 2) => Number(value.toFixed(digits))
const shortId = (id) => /^exp\d+[a-z]*/.exec(id)?.[0] ?? id
const runOf = (grade) => shortId(grade.experiment_id)

/** `138m 37s` in seconds. */
export function secondsOf(text) {
  const [, minutes, seconds] = /^(\d+)m (\d+)s$/.exec(text ?? '') ?? []
  must(minutes !== undefined, `no time can be read from "${text}"`)
  return Number(minutes) * 60 + Number(seconds)
}

/** The numbers that the report of a run states at its top. */
export function readStageReport(text) {
  const cell = (name) => new RegExp(`^\\| (?:\\*\\*)?${name}(?:\\*\\*)? \\| ([^|]+?) \\|$`, 'm').exec(text)?.[1]
  const [date, duration, tasks, finished] = ['Date', 'Duration', 'Total Tasks', 'Success'].map(cell)
  must(/^\d{4}-\d\d-\d\d$/.test(date ?? '') && tasks && finished, 'a stage report has no date or no counts')
  return { date, seconds: secondsOf(duration), tasks: Number(tasks), finished: Number.parseInt(finished, 10) }
}

/** For every sector: how many tasks the run had, how many it finished, and the score that the model gave itself there. */
const bySector = (count, own = () => null) => Object.keys(SECTORS).map((sector) => { const [tasks, finished] = count(sector); return [tasks, finished, own(sector)] })

/** A run with a page of its own. A task that ended in an error is not finished, whatever the run itself called a success. */
function fromReport(report) {
  const { meta, summary, sector_breakdown: sectors, error_tasks: errors } = report
  const { short_id: run } = report
  must(errors.length === summary.error_count, `${run}: ${errors.length} tasks with an error, and the report says ${summary.error_count}`)
  const of = new Map(sectors.map((row) => [row.sector, row]))
  must([...of.keys()].every((sector) => SECTORS[sector]), `${run}: a sector without a name`)
  const parts = meta.parts ?? []
  const dates = parts.map(({ date }) => date).sort()
  const tried = parts.filter(({ role }) => role === 'retry')
  must(tried.length <= 1, `${run}: more than one run tried its tasks again, and the list has room for one`)
  return {
    run,
    model: meta.model,
    from: dates[0] ?? meta.date,
    date: dates.at(-1) ?? meta.date,
    seconds: secondsOf(meta.duration),
    runs: parts.length || null,
    again: tried.length ? [shortId(tried[0].experiment_id), tried[0].task_count, tried[0].success_count] : null,
    tasks: summary.total_tasks,
    finished: summary.total_tasks - errors.length,
    own: summary.avg_qa_score,
    sectors: bySector(
      (sector) => { const all = of.get(sector)?.total ?? 0; return [all, all - errors.filter((task) => task.sector === sector).length] },
      (sector) => of.get(sector)?.avg_qa_score ?? null,
    ),
  }
}

/** A run that was judged and has no page: its counts come from the rows of its grade, its date and its time from its own record. */
function fromGrade(grade, record, line, sectorOf) {
  const run = runOf(grade)
  const { tasks } = grade
  const left = (task) => task.outcome !== 'no_deliverable'
  const finished = tasks.filter(left).length
  if (record) must(record.tasks === tasks.length && record.finished === finished, `${run}: ${finished} of ${tasks.length} tasks left a file, and its record says ${record.finished} of ${record.tasks}`)
  must(record || (line?.from && line?.to), `${run}: no record says when it ran`)
  const here = (sector) => tasks.filter((task) => sectorOf.get(task.task_id.slice(0, 8)) === SECTORS[sector])
  return {
    run,
    model: grade.inference_model,
    from: record?.date ?? line.from,
    date: record?.date ?? line.to,
    seconds: record?.seconds ?? null,
    runs: null,
    again: null,
    tasks: tasks.length,
    finished,
    own: null,
    sectors: bySector((sector) => [here(sector).length, here(sector).filter(left).length]),
  }
}

/** What the judge made of a run: the published average and how many tasks stand in it. */
function judgedAs(grade) {
  const scores = grade.tasks.map(scoreOf).filter((score) => score !== null)
  const average = round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
  must(average === grade.summary.avg_score_pct && scores.length === grade.summary.graded_tasks, `${runOf(grade)}: the rows give ${average} over ${scores.length}, the grade says ${grade.summary.avg_score_pct} over ${grade.summary.graded_tasks}`)
  return { grade: grade.id, judge: grade.judge_model, score: average, counted: scores.length, read: grade.tasks.filter((task) => stateOf(task) === 'judged').length }
}

/** The largest set of tasks that several runs did, below all 220: how much such a small test moves from one run to the next. */
function sameTasks(grades, tasksOf) {
  const groups = new Map()
  for (const grade of grades) {
    if (grade.tasks.length === OFFICIAL_TASK_COUNT) continue
    const key = grade.tasks.map(({ task_id }) => task_id.slice(0, 8)).sort().join(' ')
    groups.set(key, [...(groups.get(key) ?? []), grade])
  }
  const [key, some] = [...groups].sort((a, b) => b[1].length - a[1].length)[0] ?? ['', []]
  if (some.length < 3) return null
  return {
    runs: some.map(runOf),
    tasks: key.split(' ').map((id) => ({ id, job: tasksOf.get(id).job, scores: some.map((grade) => { const score = scoreOf(grade.tasks.find((task) => task.task_id.startsWith(id))); return score === null ? null : round(score) }) })),
  }
}

export function buildRuns({ index, grades, tasks, records, lines }) {
  const known = new Map(tasks.map((task) => [task.id, task]))
  const sectorOf = new Map(tasks.map(({ id, sector }) => [id, sector]))
  const shown = grades.filter((grade) => !isHiddenGrade(grade))
  const gradeOf = new Map()
  for (const grade of shown) {
    must(!gradeOf.has(runOf(grade)), `${runOf(grade)} has two published grades that are not hidden`)
    gradeOf.set(runOf(grade), grade)
  }
  const none = { grade: null, judge: null, score: null, counted: null, read: null }
  const pages = index.reports.map((report) => {
    const row = fromReport(report)
    const grade = gradeOf.get(row.run)
    if (grade) must(grade.tasks.length === row.tasks && grade.inference_model === row.model, `${row.run}: its grade and its report are not about the same run`)
    const said = index.cross_experiment.experiments.find(({ short_id: id }) => id === row.run)
    return { ...row, page: true, hidden: isHiddenOfficialExperiment(said), ...(grade ? judgedAs(grade) : none), different: lines[row.run]?.different ?? report.meta.condition_name }
  })
  const withPage = new Set(pages.map(({ run }) => run))
  // A part of a composed run stands in its row. Only `?debug=1` lists it on its own.
  const alone = grades.filter((grade) => !withPage.has(runOf(grade)) && (!isHiddenGrade(grade) || composedEntryOfGradeId(grade.id))).map((grade) => {
    const run = runOf(grade)
    const owner = composedEntryOfGradeId(grade.id)
    return { ...fromGrade(grade, records[grade.experiment_id], lines[run], sectorOf), page: false, hidden: isHiddenGrade(grade), ...judgedAs(grade), different: lines[run]?.different ?? (owner ? `One of the runs that ${shortId(owner)} was put together from.` : grade.label) }
  })
  const runs = [...pages, ...alone].sort((a, b) => b.date.localeCompare(a.date) || b.run.localeCompare(a.run, 'en'))
  must(new Set(runs.map(({ run }) => run)).size === runs.length, 'a run stands in the list twice')
  must([...gradeOf.values()].filter(({ id }) => isOfficialGradeId(id)).every((grade) => withPage.has(runOf(grade))), 'a full run that was judged has no page')
  for (const { run, tasks: all, finished, sectors } of runs) must([0, 1].every((at) => sectors.reduce((sum, row) => sum + row[at], 0) === [all, finished][at]), `${run}: its sectors do not add up to ${finished} of ${all} tasks`)
  return { schema: 'runs-v1', generated: index._generated, all: OFFICIAL_TASK_COUNT, sectors: Object.values(SECTORS), runs, repeat: sameTasks(shown, known) }
}

const json = async (path) => JSON.parse(await readFile(path, 'utf8'))

export async function readSources(root = ROOT) {
  const generated = (name) => json(join(root, 'public', 'generated', `${name}.json`))
  const [index, grades, results, lines] = await Promise.all([generated('reports-index'), generated('grades-index'), generated('results'), json(join(root, 'src', 'data', 'runDifferences.json'))])
  const records = {}
  for (const folder of await readdir(join(root, RECORDS), { withFileTypes: true })) {
    if (!folder.isDirectory()) continue
    const files = await readdir(join(root, RECORDS, folder.name, 'stage_reports')).catch((failure) => { if (failure.code === 'ENOENT') return []; throw failure })
    for (const file of files.filter((name) => name.endsWith('.report.md'))) records[file.replace(/\.report\.md$/, '')] = readStageReport(await readFile(join(root, RECORDS, folder.name, 'stage_reports', file), 'utf8'))
  }
  return { index, grades, tasks: results.tasks.map(([id, sector, job]) => ({ id, sector: results.sectors[sector], job })), records, lines }
}

async function main() {
  const file = buildRuns(await readSources())
  const text = `${JSON.stringify(file)}\n`
  await writeFile(join(ROOT, 'public', 'generated', 'runs.json'), text)
  const open = file.runs.filter(({ hidden }) => !hidden)
  console.log(`✅ runs.json: ${open.length} public runs, ${open.filter(({ tasks }) => tasks === file.all).length} of them over all ${file.all} tasks (${Math.round(text.length / 1024)} KB)`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
