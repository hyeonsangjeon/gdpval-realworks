#!/usr/bin/env node
// The first run of exp004, which its second run replaced the next day. Only the
// git history still has it, and a build may have no history, so what the charts
// need of it is kept in a small file: for each task whether it was run again,
// how it ended, the model's own score, why it stopped, and the confidence
// number in the answer, of the first run and of the second.
//
//   node scripts/note-charts/exp004-first-run.mjs     writes the file again from the two commits
//
// The test makes the same file from the same commits and compares every byte.
import { execFileSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { causeOf } from './causes.mjs'

export const FIRST_RUN_FILE = 'data/notes/charts/exp004-first-run.yaml'
const COMMITS = { first: '6fc3554ac7c72dae27db8f227d5d2f996aa66efb', second: '8b51e672949300711001a7eca998810113562a62' }
const FOLDER = 'batch-runner/results/exp004_GPT52Chat_elicit_runner_exec'
const COLUMNS = ['task', 'run again', 'ended', 'own score', 'cause', 'confidence', 'confidence in the second run']

/** The last CONFIDENCE[n] of an answer: the instructions asked for it at the end. */
const confidenceIn = (answer) => { const found = [...(answer ?? '').matchAll(/CONFIDENCE\s*\[(\d{1,3})\]/g)].at(-1); return found ? Number(found[1]) : null }

/** The text of the file, from the two commits. `show(commit, path)` gives a file as it was. */
export function extractFirstRun(show) {
  const report = JSON.parse(show(COMMITS.first, `${FOLDER}/report/report_data.json`))
  const errors = new Map(report.error_tasks.map((task) => [task.task_id, task.error]))
  const [first, second] = ['first', 'second'].map((run) => new Map(JSON.parse(show(COMMITS[run], `${FOLDER}/exp004_GPT52Chat_elicit_runner_exec.json`)).results.map((task) => [task.task_id, confidenceIn(task.deliverable_text)])))
  const rows = [...report.task_results].sort((a, b) => a.task_id.localeCompare(b.task_id, 'en')).map((task) => {
    const id = task.task_id.slice(0, 8)
    return [`'${id}'`, task.retried, task.status, task.qa_score, errors.has(task.task_id) ? causeOf(id, errors.get(task.task_id)) : null, first.get(task.task_id) ?? null, second.get(task.task_id) ?? null]
  })
  return `# The first run of exp004, task by task, and the confidence numbers of both runs.
# Written by scripts/note-charts/exp004-first-run.mjs from the two commits below; the causes are the codes of causes.mjs.
# scripts/__tests__/note-charts-sources.test.mjs makes it again from the commits and compares.
run: exp004
date: '${report.meta.date}'
commits:
  first: ${COMMITS.first}
  second: ${COMMITS.second}
folder: ${FOLDER}
columns: [${COLUMNS.join(', ')}]
rows:
${rows.map((row) => `  - [${row.map(String).join(', ')}]`).join('\n')}
`
}

/** The file as a chart gets it, checked against the tasks and against the second run. */
export function readFirstRun({ run, date, columns, rows }, tasks, second) {
  const must = (condition, message) => { if (!condition) throw new Error(`${FIRST_RUN_FILE}: ${message}`) }
  must(run === second.id && columns.join() === COLUMNS.join() && rows.length === tasks.length, 'it is not the table it should be')
  const byTask = new Map(rows.map(([task, again, ended, score, cause, confidence, later]) => [task, { again, ended, score, cause, confidence, later }]))
  must(tasks.every((task) => byTask.has(task.id)), 'a task is missing')
  const all = [...byTask.values()]
  must(all.every(({ ended, score, cause }) => (ended === 'success' && cause === null && Number.isInteger(score)) || (ended === 'error' && cause && score === null)), 'a task ended in no known way')
  must(tasks.every((task) => task.given.length > 0 || byTask.get(task.id).cause !== 'wrong-guess'), 'a task without a file has a wrong guess about one')
  const of = (key) => (task) => byTask.get(task)[key]
  return Object.freeze({
    id: 'exp004-first', date, early: true, total: rows.length, success: all.filter((row) => row.ended === 'success').length, error: all.filter((row) => row.ended === 'error').length, again: all.filter((row) => row.again).length,
    rerun: of('again'), recorded: of('ended'), score: of('score'), cause: of('cause'),
    /** The number from 0 to 100 at the end of the answer, or null: in this run, and in the exp004 that replaced it. */
    confidence: of('confidence'), confidenceInSecond: of('later'),
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL('../..', import.meta.url))
  const show = (commit, path) => execFileSync('git', ['show', `${commit}:${path}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 })
  await writeFile(new URL(`../../${FIRST_RUN_FILE}`, import.meta.url), extractFirstRun(show))
  console.log(`✅ ${FIRST_RUN_FILE}`)
}
