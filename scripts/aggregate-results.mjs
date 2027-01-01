#!/usr/bin/env node

// aggregate-results.mjs
// The first screen of the dashboard: every full run that was judged, task by task.
//
// Reads what the steps before it built from the published grades and reports, and
// the run records that say why a task has no score. Writes one small file,
// public/generated/results.json, so the page does not load every grade to draw
// itself. Nothing here is typed in by hand: averages, gaps and reasons are worked
// out again from the rows, and the build stops when they do not give the published
// averages.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { loadOfficialFilter } from './load-official-filter.mjs'
import { OFFICIAL_GRADE_IDS, OFFICIAL_TASK_COUNT } from '../src/lib/officialExperimentScope.js'
import { answerKeyNote, isUnreadZero } from '../src/lib/scoreBasis.js'
import { REASONS as ENDED, placeOf, wordOf } from '../src/lib/whyNotFinished.js'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const GENERATED = join(ROOT, 'public', 'generated')
const { isHiddenGrade } = await loadOfficialFilter()

/** The nine sectors of the benchmark, by the names the page has room for. */
export const SECTORS = {
  'Finance and Insurance': 'Finance',
  Government: 'Government',
  'Health Care and Social Assistance': 'Health care',
  Information: 'Information',
  Manufacturing: 'Manufacturing',
  'Professional, Scientific, and Technical Services': 'Professional services',
  'Real Estate and Rental and Leasing': 'Real estate',
  'Retail Trade': 'Retail',
  'Wholesale Trade': 'Wholesale',
}

/** We do not open the answers to this task, so they were never searched for the answer key. */
const NEVER_SEARCHED = '0818571f'

/** exp035 was solved in one run after several tries. This record of the last one names the reason for each task. */
export const EXP035_OUTCOMES = 'batch-runner/docs/run_records/exp035_run34685779030_partial/outcomes.json'

/**
 * Tasks whose answers our grader set aside although their files fit the task. It
 * had read a wrong file type out of the task's text. We compared the public task
 * texts, the files that were handed in and the types that the grader looked for.
 */
const FILES_FITTED = ['11593a50', '15d37511', '15ddd28d', '1e5a1d7f', '552b7dd0', '6074bba3', 'a69be28f', 'a95a5829', 'd4525420']

const must = (condition, message) => { if (!condition) throw new Error(`results: ${message}`) }

/** A reason of the errors page by its id. Where a run itself lost a task, this page says it in the words of that one. */
const ended = (id) => ENDED.find((reason) => reason.id === id)
const saidOf = new Map(ENDED.flatMap(({ words }) => Object.entries(words)))
const inTheirWords = (...causes) => Object.fromEntries(causes.map((cause) => { must(saidOf.has(cause), `src/lib/whyNotFinished.js has no words for "${cause}"`); return [cause, saidOf.get(cause)] }))

/**
 * Why a task has no judged score, in the words of the page. `cause` is the word of
 * the record. A cause that is not listed here stops the build: a new one needs a
 * sentence, not a guess.
 */
export const REASONS = [
  { id: 'service', name: 'Lost on the service side', causes: inTheirWords('rate_limit', 'connection', 'server_503', 'infrastructure', 'azure_timeout') },
  { id: 'filter', name: ended('filter').name, causes: inTheirWords('content_filter') },
  { id: 'limit', name: ended('limit').name, causes: inTheirWords('turn_timeout', 'output_limit') },
  { id: 'grader', name: 'Our grader gave up', causes: { grader_refusal: 'it could not choose the file', not_selected: 'it could not choose the file', grader_other: 'every line of the checklist was left out' } },
  { id: 'other', name: ended('other').name, causes: inTheirWords('model_other', 'no_deliverable', 'invalid_content') },
  { id: 'program', name: ended('program').name, causes: { inference_failed: 'an error of its own' } },
  { id: 'unreadable', name: ended('unreadable').name, causes: inTheirWords('SyntaxError', 'IndentationError') },
  { id: 'type', name: 'Our grader looked for the wrong file type', causes: { files_fitted: 'the files fitted the task' } },
  { id: 'format', name: 'The file type asked for is missing', causes: { format_unmet: 'other files were handed in' } },
]
const REASON_OF = new Map(REASONS.flatMap(({ id, causes }) => Object.keys(causes).map((cause) => [cause, id])))
/** Every cause with its reason, in one list, so that a row of the file can name one with a single character. */
const CAUSES = REASONS.flatMap(({ id, name, causes }) => Object.entries(causes).map(([cause, words]) => ({ cause, said: ['filter', 'program', 'unreadable', 'format'].includes(id) ? name : `${name}: ${words}` })))

const round = (value, digits = 2) => Number(value.toFixed(digits))
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length

/** The exact score of a row in percent, or null. `avg_score` is snapped near 0 and 100, and `pct_exact` stands beside it there. */
export const scoreOf = (task) => (task.avg_score === null || task.avg_score === undefined || task.error ? null : task.pct_exact ?? task.avg_score * 100)

/** What became of a task: read by the judge, 0 without the judge, or no score at all. */
export const stateOf = (task) => (scoreOf(task) === null ? 'none' : isUnreadZero(task) ? 'zero' : 'judged')

/** The word of the exp035 record for how a task ended. */
export function causeInOutcomes({ reason, message }) {
  const text = (message ?? '').toLowerCase()
  if (reason === 'rate_limit' || reason === 'content_filter') return reason
  if (reason === 'transport_error' || text.includes('transport') || text.includes('error sending request')) return 'connection'
  if (text.includes('503')) return 'server_503'
  if (text.includes('max_output_tokens')) return 'output_limit'
  if (text.includes('invalid content')) return 'invalid_content'
  return `unknown:${reason}`
}

/** The cause of a task whose own program ended with an error: Python could not read it, or it broke off while it ran. */
export function causeOfProgram(task) {
  const word = wordOf(task)
  const { id } = ENDED[placeOf(word).reason]
  must(['program', 'unreadable'].includes(id), `${task.task_id?.slice(0, 8)}: "${word}" is not an error of the program`)
  return id === 'program' ? 'inference_failed' : word
}

/** A small random generator with a fixed start, so that every build gives the same range. */
function generator(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Where the average would lie in 95 of 100 other draws of as many tasks from these. */
export function range95(values, { seed = 20261230, draws = 200000 } = {}) {
  const random = generator(seed)
  const means = new Float64Array(draws)
  for (let draw = 0; draw < draws; draw += 1) {
    let sum = 0
    for (let n = 0; n < values.length; n += 1) sum += values[Math.floor(random() * values.length)]
    means[draw] = sum / values.length
  }
  means.sort()
  return [round(means[Math.floor(draws * 0.025)]), round(means[Math.floor(draws * 0.975)])]
}

/**
 * Two runs on the tasks that have a score in both: how many are higher and the
 * average gap. `without` and `spread` leave out the answers in `marked`, which hold
 * content of the answer key.
 */
export function gap(tasks, one, other, marked) {
  const both = tasks.filter((task) => task.scores[one] !== null && task.scores[other] !== null)
  const by = (task) => task.scores[other] - task.scores[one]
  const clean = both.filter((task) => !marked.has(task.id))
  const bins = new Map()
  for (const task of clean) {
    // Steps of ten points around 0. The middle one is "within 5 points", 5 itself included.
    const size = Math.max(0, Math.ceil((Math.abs(by(task)) - 5) / 10 - 1e-9))
    const step = by(task) < 0 && size > 0 ? -size : size
    bins.set(step, (bins.get(step) ?? 0) + 1)
  }
  const steps = [...bins.keys()]
  const spread = []
  for (let step = Math.min(...steps); step <= Math.max(...steps); step += 1) spread.push({ from: step * 10 - 5, to: step * 10 + 5, tasks: bins.get(step) ?? 0 })
  return {
    tasks: both.length,
    higher: both.filter((task) => by(task) > 1e-9).length,
    lower: both.filter((task) => by(task) < -1e-9).length,
    mean: round(mean(both.map(by))),
    range: range95(both.map(by)),
    without: { tasks: clean.length, mean: round(mean(clean.map(by))), range: range95(clean.map(by)) },
    spread,
  }
}

/** The file of the page, from the grades of the full runs, the report rows that name sector and job, and the recorded causes. */
export function buildResults({ grades, jobs, dates, causes, programs = {}, solving, judged = [] }) {
  const runs = [...grades].sort((a, b) => dates[a.run_short_id].localeCompare(dates[b.run_short_id]))
  must(runs.length >= 2, 'fewer than two full runs')
  must(new Set(runs.map((grade) => grade.judge_model)).size === 1, 'the full runs have different judges, and the page names one')
  // For every run the page says whether its answers were searched for the answer key. Those of exp003 were not.
  for (const grade of runs) must(grade.run_short_id === 'exp003' || answerKeyNote(grade.experiment_id), `${grade.run_short_id}: src/lib/scoreBasis.js does not say whether its answers were searched for the answer key`)
  const rows = runs.map((grade) => new Map(grade.tasks.map((task) => [task.task_id, task])))
  const ids = [...rows[0].keys()]
  must(ids.length === OFFICIAL_TASK_COUNT && rows.every((run) => run.size === ids.length && ids.every((id) => run.has(id))), 'the full runs do not hold the same 220 tasks')

  const sectors = Object.values(SECTORS)
  const tasks = ids.map((id) => {
    const job = jobs.get(id)
    must(job && SECTORS[job.sector], `no sector for ${id.slice(0, 8)}`)
    return {
      id: id.slice(0, 8),
      sector: sectors.indexOf(SECTORS[job.sector]),
      job: job.occupation,
      scores: rows.map((run) => scoreOf(run.get(id))),
      states: rows.map((run) => stateOf(run.get(id))),
      causes: rows.map((run, index) => {
        const row = run.get(id)
        if (stateOf(row) === 'judged') return null
        const cause = row.outcome === 'format_unmet' && FILES_FITTED.includes(id.slice(0, 8)) ? 'files_fitted' : ['format_unmet', 'not_selected'].includes(row.outcome) ? row.outcome : programs[runs[index].run_short_id]?.get(id) ?? causes[runs[index].run_short_id]?.get(id) ?? row.outcome
        must(REASON_OF.has(cause), `${runs[index].run_short_id}, ${id.slice(0, 8)}: no words for the cause "${cause}"`)
        return cause
      }),
    }
  }).sort((a, b) => a.sector - b.sector || a.job.localeCompare(b.job, 'en') || a.id.localeCompare(b.id, 'en'))
  must(new Set(tasks.map((task) => task.id)).size === tasks.length, 'two tasks share their first eight characters')

  const marked = runs.map((grade) => new Set(answerKeyNote(grade.experiment_id)?.tasks ?? []))
  const out = runs.map((grade, index) => {
    const scores = tasks.map((task) => task.scores[index]).filter((score) => score !== null)
    const states = tasks.map((task) => task.states[index])
    const average = mean(scores)
    must(round(average) === grade.summary.avg_score_pct, `${grade.run_short_id}: the rows give ${round(average)}, the grade says ${grade.summary.avg_score_pct}`)
    const count = (state) => states.filter((one) => one === state).length
    const reasons = REASONS.map(({ id, causes: words }) => {
      const found = tasks.map((task) => task.causes[index]).filter((cause) => cause && REASON_OF.get(cause) === id)
      return { id, tasks: found.length, what: [...new Set(found)].map((cause) => ({ name: words[cause], tasks: found.filter((one) => one === cause).length })).sort((a, b) => b.tasks - a.tasks) }
    }).filter((reason) => reason.tasks > 0)
    return {
      run: grade.run_short_id,
      grade: grade.id,
      model: grade.inference_model,
      judge: grade.judge_model,
      date: dates[grade.run_short_id],
      // Four decimals here and in `all`: the pages print one, and 83.6464 by way of 83.65 would be 83.7.
      average: round(average, 4),
      counted: scores.length,
      range: grade.summary.ci_pct,
      all: round(scores.reduce((sum, score) => sum + score, 0) / tasks.length, 4),
      judged: count('judged'),
      zero: count('zero'),
      none: count('none'),
      marked: [...marked[index]],
      ...solving[grade.run_short_id],
      reasons,
    }
  })

  // Side by side only on the tasks that the judge read for every one of the runs.
  const shared = tasks.filter((task) => task.states.every((state) => state === 'judged'))
  const averages = (some) => runs.map((_, index) => (some.length ? round(mean(some.map((task) => task.scores[index])), 4) : null))
  const [one, other] = [runs.length - 2, runs.length - 1]
  for (const id of FILES_FITTED) must(tasks.some((task) => task.id === id && task.causes.includes('files_fitted')), `our grader did not set aside an answer to ${id}`)
  must(marked[other].size === 0, `${runs[other].run_short_id}: the chart of two models ascribes every crossed answer to the older one, and here the newer one has some`)
  return {
    schema: 'results-v1',
    sectors,
    // `zero` where every task of a reason counts as 0. The others are left out of the published average.
    reasons: REASONS.map(({ id, name }) => {
      const states = tasks.flatMap((task) => task.causes.flatMap((cause, index) => (cause && REASON_OF.get(cause) === id ? [task.states[index]] : [])))
      return { id, name, zero: states.length > 0 && states.every((state) => state === 'zero') }
    }),
    runs: out,
    shared: {
      tasks: shared.length,
      averages: averages(shared),
      sectors: sectors.map((_, sector) => { const some = shared.filter((task) => task.sector === sector); return { sector, tasks: some.length, averages: averages(some) } }),
    },
    pair: { runs: [one, other], ...gap(tasks, one, other, new Set([...marked[one], ...marked[other]])), marked: [...marked[one], ...marked[other]], neverSearched: [NEVER_SEARCHED] },
    // The models that were judged, but in no run over all tasks yet.
    waiting: [...new Set(judged)].filter((model) => model && !runs.some((grade) => grade.inference_model === model)).sort(),
    causes: CAUSES.map(({ said }) => said),
    // One line for each task: id, sector, job, then for each run a score, a state, and the place of the cause in the list above.
    tasks: tasks.map((task) => [task.id, task.sector, task.job, task.scores.map((score) => (score === null ? null : round(score))), task.states.map((state) => state[0]).join(''), task.causes.map((cause) => (cause ? CAUSES.findIndex((one) => one.cause === cause).toString(36) : '-')).join('')]),
  }
}

/** How long a run told its model to think: the level that the files of all its parts name, or null where they leave it alone. */
export function thinkingIn(files) {
  const levels = new Set(files.map((text) => [...text.matchAll(/^\s*reasoning_effort:\s*"?([a-z]+)"?/gm)].map(([, level]) => level).filter((level) => level !== 'null').join(' ')))
  must(levels.size === 1, `the parts of a run name different levels: ${[...levels].join(', ')}`)
  return [...levels][0] || null
}

const json = async (path) => JSON.parse(await readFile(path, 'utf8'))

export async function readSources(root = ROOT) {
  const generated = join(root, 'public', 'generated')
  const [index, reports] = await Promise.all([json(join(generated, 'grades-index.json')), json(join(generated, 'reports-index.json'))])
  const grades = [...OFFICIAL_GRADE_IDS].map((id) => { const row = index.find((grade) => grade.id === id); must(row, `no grade ${id.slice(0, 40)}`); return row })
  const metas = Object.fromEntries(grades.map(({ run_short_id: run }) => { const meta = reports.reports.find((report) => report.short_id === run)?.meta; must(meta?.date, `no date for ${run}`); return [run, meta] }))
  const dates = Object.fromEntries(Object.entries(metas).map(([run, { date }]) => [run, date]))
  const outcomes = await json(join(root, EXP035_OUTCOMES))
  const report = (run) => reports.reports.find(({ short_id }) => short_id === run)
  // How it was solved: with which tool, how long the model was told to think, how many tasks were tried again, and why.
  const tried = (run, meta) => {
    if (meta.composition) return [meta.composition.retry_replaces?.length ?? 0, 'once more, after a fault of the service']
    if (run === 'exp035') return [outcomes.filter(({ attempts }) => attempts > 1).length, 'up to three more times, after a fault of the service']
    return [report(run).summary.retried_count, 'in up to two more rounds, because they had failed']
  }
  const solving = Object.fromEntries(await Promise.all(Object.entries(metas).map(async ([run, meta]) => {
    const names = meta.parts?.map((part) => part.experiment_id) ?? [meta.experiment_id]
    const thinking = thinkingIn(await Promise.all(names.map((name) => readFile(join(root, 'batch-runner', 'experiments', `${name}.yaml`), 'utf8'))))
    const [again, why] = tried(run, meta)
    return [run, { mode: meta.execution_mode, thinking, again, why }]
  })))
  const jobs = new Map(outcomes.map((row) => [row.task_id, { sector: row.sector, occupation: row.occupation }]))
  const causes = {
    // Every failure in this report is the model's own program that ended with an error, whether or not it had left a file.
    exp003: new Map(report('exp003').error_tasks.map(({ task_id }) => [task_id, 'inference_failed'])),
    exp035: new Map(outcomes.map((row) => [row.task_id, causeInOutcomes(row)])),
  }
  // Which of these programs Python could not even read. The errors page works that out itself.
  const programs = { exp003: new Map(report('exp003').error_tasks.map((task) => [task.task_id, causeOfProgram(task)])) }
  // A composed run has a record of its own that names the cause of every task without a score.
  for (const { run_short_id: run, composite } of grades) {
    if (!composite) continue
    must(composite.readout, `${run}: the composed grade names no readout, and so no record of its causes`)
    const { tasks } = await json(join(root, composite.readout.replace(/\.md$/, ''), 'with_retry.json'))
    causes[run] = new Map(tasks.map((task) => [task.task_id, task.cause]))
  }
  return { grades, jobs, dates, causes, programs, solving, judged: index.filter((grade) => !isHiddenGrade(grade)).map((grade) => grade.inference_model) }
}

async function main() {
  const results = buildResults(await readSources())
  const path = join(GENERATED, 'results.json')
  await mkdir(dirname(path), { recursive: true })
  const text = `${JSON.stringify(results)}\n`
  await writeFile(path, text)
  console.log(`✅ results.json: ${results.runs.map(({ run, average, counted }) => `${run} ${average.toFixed(2)} over ${counted}`).join(', ')} (${Math.round(text.length / 1024)} KB)`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
