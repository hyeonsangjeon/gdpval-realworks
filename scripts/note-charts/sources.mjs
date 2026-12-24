// What a chart of the notes may be made of. Every published file a chart needs
// is read here, checked once against itself, and handed out frozen. A chart
// builder never opens a file: it asks for a run, a grade or the list of tasks,
// and what it asked for is written down as the chart's source.
//
// Everything here names the file it wants. Nothing counts files, takes "the
// newest" or walks a folder, so a new report or grade cannot break the build:
// `npm run aggregate` also runs at the end of every paid grading job.
//
// ── What `({ … }) => …` of a chart can ask for. A task is always named by the first eight characters of its id. ──
//
//  tasks()               the 220 tasks in catalog order: { index, id, sector, occupation, given, kind, asks }
//                        given  the kinds of its reference files, one for each file: ['xlsx', 'pdf']
//                        kind   what comes with it: 'sound' | 'video' | 'other' (pictures, archives, drawings) | 'documents' | 'none'
//                        asks   the kinds of file in the expert's published answer; empty for the 35 tasks without one
//                        A chart lists industries and jobs in the order of INDUSTRIES below; the page gets them in it.
//  await order()         the ids of the 220 tasks in the order every experiment runs them, five of one occupation in a row
//  run('exp013')         one experiment: { id, date, written, minutes, model, place, total, success, failed, error, again, seconds,
//                        early, checked, covered, parts, score(task), recorded(task), byOneRule(task) }
//                        recorded   'success' | 'failed' | 'error', as that run wrote it down. Before May 17 a low score stayed a success.
//                        byOneRule  the same for every run alike: an error, or the model's own score below 5
//                        early      it ran before May 17
//                        again      how many tasks the report says were run again (a lower bound for exp025 and exp026)
//                        parts      exp042 only: the four runs it is made of
//  await causes('exp013')   (task) => why it stopped, a code of causes.mjs, or null for a task without an error
//  await table('exp013')    the task table of the report: { rows, row(task) }, a row being
//                           { place, id, status, score, seconds, files, again, takenOver, rerun }
//  await selfCheck('exp026')   what the model noted when it checked a result, as codes: { count(task), unconfirmed(task), internet(task) }
//  grade('exp003')       the published grade: { average, graded, unread, score(task), read(task) }. Only exp003, exp035 and exp042.
//  secondGrade('exp003') the same results graded by another model (GPT-5.4)
//  await firstRun()      the exp004 run that was replaced the next day, task by task, and the confidence numbers of both
//  await listening()     the test of December 22 in which the listening model was played the sound files
//  await note('runtime')     public/generated/runtime-note.json (also integrity, perception, success), without what changes with every new grade
//  await settings('exp013')  its settings file
//  await facts('<slug>')     data/notes/charts/<slug>.yaml: what is recorded only in a commit, the CHANGELOG or a task document
//                            Where these are numbers from other records, extracts.mjs makes them again.
//  recordsIn('when-reasoning-pays-off', 'benchmarks/02-multi-step-reasoning')   names the records behind such numbers, for the line under the chart
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import YAML from 'yaml'
import { causeOf, serviceCauseOf } from './causes.mjs'
import { FIRST_RUN_FILE, readFirstRun } from './exp004-first-run.mjs'

export { CAUSES, OUR_SIDE, UNSORTED } from './causes.mjs'

const SECTORS = {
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

/**
 * The industries and their jobs in the one order every chart of every note
 * has. It ranks nothing: a chart that sorted them by its own numbers would read
 * as a league table, and a reader who looks up a job should find it in the same
 * place each time. The names are in src/notes/{ko,en}/charts/shared.ts.
 */
export const INDUSTRIES = {
  information: ['editors', 'news-analysts-reporters-and-journalists', 'producers-and-directors', 'film-and-video-editors', 'audio-and-video-technicians'],
  professional: ['lawyers', 'accountants-and-auditors', 'software-developers', 'computer-and-information-systems-managers', 'project-management-specialists'],
  finance: ['financial-managers', 'financial-and-investment-analysts', 'personal-financial-advisors', 'securities-commodities-and-financial-services-sales-agents', 'customer-service-representatives'],
  'real-estate': ['real-estate-brokers', 'real-estate-sales-agents', 'property-real-estate-and-community-association-managers', 'concierges', 'counter-and-rental-clerks'],
  wholesale: ['sales-managers', 'first-line-supervisors-of-non-retail-sales-workers', 'sales-representatives-wholesale-and-manufacturing-except-technical-and-scientific-products', 'sales-representatives-wholesale-and-manufacturing-technical-and-scientific-products', 'order-clerks'],
  retail: ['general-and-operations-managers', 'first-line-supervisors-of-retail-sales-workers', 'pharmacists', 'private-detectives-and-investigators'],
  manufacturing: ['mechanical-engineers', 'industrial-engineers', 'first-line-supervisors-of-production-and-operating-workers', 'buyers-and-purchasing-agents', 'shipping-receiving-and-inventory-clerks'],
  health: ['registered-nurses', 'nurse-practitioners', 'medical-and-health-services-managers', 'medical-secretaries-and-administrative-assistants', 'first-line-supervisors-of-office-and-administrative-support-workers'],
  government: ['administrative-services-managers', 'compliance-officers', 'child-family-and-school-social-workers', 'recreation-workers', 'first-line-supervisors-of-police-and-detectives'],
}

/** The 21 runs of all 220 tasks in which the model scored its own results, by number. */
export const CHECKED_RUNS = ['exp003', 'exp004', 'exp005', 'exp006', 'exp007', 'exp008', 'exp009', 'exp010', 'exp011', 'exp013', 'exp014', 'exp017', 'exp018', 'exp019', 'exp020', 'exp021', 'exp022', 'exp023', 'exp024', 'exp025', 'exp026']
/** From this day a result the model itself scored below 5 is no longer recorded as a success. */
export const RULE_CHANGED = '2026-05-17'
export const PASS_MARK = 5

/** The runs of one chart in the order of their dates, as every time axis has them. Two of one day stand by number. */
export const byDate = (runs) => [...runs].sort((a, b) => a.date.localeCompare(b.date, 'en') || a.id.localeCompare(b.id, 'en'))

export const must = (condition, message) => { if (!condition) throw new Error(message) }
const short = (taskId) => taskId.slice(0, 8)
/** A file that is handed to several charts may not be changed by one of them. */
const frozen = (value) => { if (value && typeof value === 'object') { Object.values(value).forEach(frozen); Object.freeze(value) } return value }
const slugOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const SOUND = new Set(['wav', 'mp3', 'aif', 'aiff', 'm4a', 'flac'])
const VIDEO = new Set(['mp4', 'mov', 'avi', 'mkv'])
/** The kinds whose contents the program of March gave the model as text (file_preview.py at 12811572). */
const DOCUMENTS = new Set(['xlsx', 'xls', 'csv', 'docx', 'pdf', 'txt', 'md', 'json', 'html', 'xml', 'yaml', 'yml'])
const kindOf = (given) => (!given.length ? 'none' : given.some((kind) => SOUND.has(kind)) ? 'sound' : given.some((kind) => VIDEO.has(kind)) ? 'video' : given.every((kind) => DOCUMENTS.has(kind)) ? 'documents' : 'other')

/** The 220 tasks in the order of the public catalog. A chart names a task by its place in this list. */
function readTasks({ tasks }) {
  must(tasks.length === 220, `the catalog has ${tasks.length} tasks`)
  const list = tasks.map((task, index) => {
    const given = task.reference_file_paths.map((path) => path.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase())
    must(given.length === task.reference_file_count && given.every(Boolean), `${short(task.task_id)} has a reference file of no kind`)
    return Object.freeze({
      index, id: short(task.task_id), sector: SECTORS[task.sector], occupation: slugOf(task.occupation),
      given: Object.freeze(given), kind: kindOf(given), asks: Object.freeze(task.deliverable_file_extensions.map((extension) => extension.slice(1).toLowerCase())),
    })
  })
  must(new Set(list.map((task) => task.id)).size === 220, 'two tasks share their first eight characters')
  for (const [sector, jobs] of Object.entries(INDUSTRIES)) for (const job of jobs) must(list.filter((task) => task.sector === sector && task.occupation === job).length === 5, `${job} in ${sector} has other than five tasks`)
  must(Object.values(INDUSTRIES).flat().length * 5 === list.length, 'a job is missing from the fixed order')
  return Object.freeze(list)
}

/** '149m 7s' in minutes. */
const minutesOf = (duration) => { const [, minutes, seconds] = duration?.match(/^(\d+)m (\d+)s$/) ?? []; return minutes ? Number(minutes) + Number(seconds) / 60 : null }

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
  const early = meta.date < RULE_CHANGED
  /** As the run itself recorded it. Before the rule changed, a low score stayed a success. */
  const recorded = (task) => (errors.has(task) ? 'error' : !early && scores.get(task) < PASS_MARK ? 'failed' : 'success')
  /** The same task under one rule for every run: an error, or the model's own score below 5. */
  const byOneRule = (task) => (errors.has(task) ? 'error' : !checked ? 'none' : scores.get(task) < PASS_MARK ? 'failed' : 'success')
  const covered = summary.total_tasks === tasks.length ? tasks.map((task) => task.id) : [...new Set([...scores.keys(), ...errors])]
  must(covered.length === summary.total_tasks, say(`${covered.length} of ${summary.total_tasks} tasks can be named`))
  must(!checked || covered.every((task) => errors.has(task) || scores.has(task)), say('a finished task has no score'))
  const won = covered.filter((task) => recorded(task) === 'success').length
  must(won === summary.success_count, say(`${won} successes by task, ${summary.success_count} in the summary`))
  const parts = meta.parts?.map((part) => Object.freeze({
    id: part.experiment_id.split('_')[0], date: part.date, total: part.task_count, success: part.success_count, error: part.error_count, retry: part.role !== 'first_attempt',
  }))
  must(!parts || parts.filter((part) => !part.retry).reduce((sum, part) => sum + part.total, 0) === summary.total_tasks, say('its parts do not add up to it'))

  return Object.freeze({
    id, date: meta.date, written: entry.generated_at?.slice(0, 10) ?? null, minutes: minutesOf(meta.duration), model: meta.model, place: meta.execution_mode, total: summary.total_tasks,
    success: won, error: errors.size, failed: covered.length - won - errors.size, again: summary.retried_count, checked, early,
    seconds: summary.avg_latency_ms / 1000, parts: parts ? Object.freeze(parts) : null,
    covered: Object.freeze(covered), recorded, byOneRule,
    score: (task) => scores.get(task) ?? null,
  })
}

/**
 * The task table of a report.md, row by row. `again` is the mark the report
 * sets on a task that was run again. It misses some: a task that one session
 * handed to the next is taken off the list and written down again at its end,
 * without a mark. The table keeps the common order up to that place, so every
 * row from the first step back on was `takenOver`. `rerun` is either of the
 * two: 66 marks are 86 reruns in exp025, and 105 are 159 in exp026. A task that
 * is not `rerun` ended the way its first try did.
 */
function readTable(text, run, order) {
  const rows = [...text.matchAll(/^\| (\d+) \| `([0-9a-f]{8})…` \|[^|]*\|[^|]*\| \S+ (success|error|qa_failed) \| (Yes|-) \| (\d+) \| (?:(\d+)\/10|-) \| (?:(\d+)ms|-) \|/gm)]
    .map(([, place, id, status, again, files, score, ms]) => ({ place: Number(place), id, status: status === 'qa_failed' ? 'failed' : status, again: again === 'Yes', files: Number(files), score: score ? Number(score) : null, seconds: ms ? Number(ms) / 1000 : null }))
  must(rows.length === run.total && rows.every((row, index) => row.place === index + 1), `${run.id}: the report table has ${rows.length} rows`)
  for (const row of rows) must(row.status === run.recorded(row.id) && row.score === run.score(row.id), `${run.id}: the table and the index differ on ${row.id}`)
  must(rows.filter((row) => row.again).length === run.again, `${run.id}: ${rows.filter((row) => row.again).length} rows are marked as run again, ${run.again} in the summary`)
  // Only a run of all tasks keeps the common order. exp027 and the runs of September and later never had it.
  const inOrder = order && run.total === order.size && run.checked
  const back = inOrder ? rows.findIndex((row, index) => index > 0 && order.get(row.id) < order.get(rows[index - 1].id)) : -1
  const list = rows.map((row, index) => {
    const takenOver = back >= 0 && index >= back
    return Object.freeze({ ...row, takenOver, rerun: row.again || takenOver })
  })
  const byTask = new Map(list.map((row) => [row.id, row]))
  return Object.freeze({ rows: Object.freeze(list), row: (task) => byTask.get(task) ?? null })
}

/** One of these words in a note means that the model could not see or confirm something. Counted for exp026: 128 of its 200 successes. */
const UNCONFIRMED = /truncat|unverified|unconfirmed|no (?:\w+ )?(?:evidence|confirmation)\b|(?:cannot|can't) (?:be )?(?:\w+ )?verif|not (?:\w+ )?(?:verified|verifiable|confirm(?:ed)?\b|evidenced|evident|inspectable|previewed|verify)|n't (?:\w+ )?(?:confirm|verify|prove|evidenced)|lacks (?:clear )?(?:evidence|confirmation)|content preview is missing/i
/** Material from the internet is missing or stood in for. Fitted to the notes of exp026, all of which were read: 37 tasks. For another run it is a guess. */
const NO_INTERNET = /\boffline\b|\blive\b|\binternet\b|\bonline\b|\bweb(?:site| search|-sourced)\b|network limitation|stock (?:smoke )?footage|\bproxy\b|Drugs\.com|no source access|source link|placeholders?(?: instead|, not)|estimates instead|did not source|placeholder (?:concept|photo)|unverified candidate|locally generated/i

/** What the model wrote down when it checked its results ("## QA Issues" of a report.md), as codes: the sentences stay here. */
function readSelfCheck(text, run) {
  const start = text.indexOf('\n## QA Issues')
  must(start > 0, `${run.id}: the report has no notes of the self-check`)
  const end = text.indexOf('\n## ', start + 5)
  const notes = new Map([...text.slice(start, end < 0 ? undefined : end).matchAll(/^### \S+ `([0-9a-f]{8})…` — score (\d+)\/10\n((?:- .*\n)*)/gm)]
    .map(([, id, score, lines]) => { must(run.score(id) === Number(score), `${run.id}: the notes and the index differ on ${id}`); return [id, lines.split('\n').filter(Boolean)] }))
  const has = (rule) => (task) => (notes.get(task) ?? []).some((line) => rule.test(line))
  return Object.freeze({
    /** How many problems it noted, at most three. Null for a task that was never checked. */
    count: (task) => (run.score(task) === null ? null : notes.get(task)?.length ?? 0),
    unconfirmed: has(UNCONFIRMED),
    internet: (task) => { must(run.id === 'exp026', `the rule for missing internet material was only checked against exp026, not ${run.id}`); return has(NO_INTERNET)(task) },
  })
}

/**
 * The grade of a run: another model's score for each task, by a rubric. The
 * three headline grades do not count the same tasks: exp003 counts a task
 * without a usable file as 0, so all 220 have a score, while exp035 (142) and
 * exp042 (213) leave such a task out. `read` says whether a judge read the
 * task's result at all. A 0 that nobody read is no grade: 23 of exp003's 220
 * are such zeros (9 without a file, and 14 whose file the grading program took
 * for the wrong kind). Never draw one as a score; `unread` counts them. The
 * index rounds a score of 99 or more up to 100 and one of 1 or less down to 0
 * for the dashboard's badges; `pct_exact` keeps what the judge gave, and that
 * is the score here.
 */
function readGrade(entry, average = entry.summary.avg_score_pct, headline = true) {
  const rows = new Map(entry.tasks.map((task) => [short(task.task_id), {
    score: task.avg_score === null ? null : Number((task.pct_exact ?? task.avg_score * 100).toFixed(2)), read: task.reached_judge === true,
  }]))
  const graded = [...rows.values()].filter((row) => row.score !== null)
  must(rows.size === 220 && graded.length === entry.summary.graded_tasks, `${entry.id}: ${graded.length} graded rows, ${entry.summary.graded_tasks} in the summary`)
  // The second grade has one such row: a placeholder was scored where the run had left no file. `read` says so.
  must(!headline || graded.every((row) => row.read || row.score === 0), `${entry.id}: a score that no judge gave`)
  const mean = graded.reduce((sum, row) => sum + row.score, 0) / graded.length
  must(Math.abs(mean - average) < 0.006, `${entry.id}: the rows average ${mean.toFixed(2)}, the summary says ${average}`)
  const read = (task) => { const row = rows.get(task); return Boolean(row?.read && row.score !== null) }
  return Object.freeze({
    id: entry.id, judge: entry.judge_model, average, graded: graded.length, total: 220, unread: graded.filter((row) => !row.read).length,
    score: (task) => rows.get(task)?.score ?? null, read,
  })
}

/** The headline grades a chart may use, by their exact names. Another grade of the same run moves no chart: its texts have to be read again first. */
export const HEADLINE_GRADES = {
  exp003: 'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_6-sol__regrade_exp003_v2_sol_max_score_excluded__cfg_71c325eee0e48c13__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_9c639f506b8dfd5c0bb8675cb1e0c2a938a3905f__src_595c7254caf8fbd7__v2.2',
  exp035: 'exp035_codex_foundry_full220__judge_gpt-5_6-sol__exp035_codex_foundry_full220_v2_sol_max__cfg_89820de9d9c4e2e3__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_dc36d6837a8f0899f8bfa4d32aae9a9f6805f3b0__src_fd0db9d9d78d6d54__v2.2',
  exp042: 'exp042_sol_full220',
}

/** The one second grade a chart may use: exp003 graded by GPT-5.4. Its rows are used, not its published average, which counts other tasks. */
export const SECOND_GRADES = { exp003: 'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_4__rubric_v2_tools' }

const SOUNDS = {
  'drums alone': 'drums', 'bass alone': 'bass', 'organ alone': 'organ', 'saxophone alone': 'saxophone', 'acoustic guitars alone': 'guitars', 'energetic rock music': 'rock',
  'full band mix': 'band', 'band mix with saxophone': 'band-with-saxophone', 'band mix without saxophone': 'band-without-saxophone',
}
/**
 * The test of December 22, 2026: which sound was played to the listening model,
 * how loud it really is every ten seconds (null for silence), and what the model
 * said about it each time it was asked. `own` is a whole file of the task; the
 * others are clips of 30 seconds. File names stay here.
 */
function readListening(report) {
  const asked = report.results.filter((result) => ['clips', 'clips_repeat', 'control'].includes(result.arm))
  must(asked.length === 6 && asked.every((result) => result.accepted && result.clips.length === 5), 'the listening test has other requests')
  const sounds = Object.entries(report.clips).flatMap(([task, clips]) => clips.map((clip) => {
    const silent = task === 'control'
    const answers = asked.filter((result) => (silent ? result.arm === 'control' : result.arm !== 'control' && result.task === task)).map((result) => {
      const answer = result.clips.find((one) => one.label === clip.label && one.own === clip.own)
      must(answer?.seconds === clip.seconds && answer.right === (answer.says_it_is === clip.label), 'an answer of the listening test does not fit its sound')
      return Object.freeze({ ends: answer.says_it_ends_at, named: SOUNDS[answer.says_it_is], right: answer.right, hears: answer.can_hear })
    })
    must(answers.length && SOUNDS[clip.label] && answers.every((answer) => answer.named), 'the listening test has a sound without a name')
    return Object.freeze({ task: silent ? null : task, sound: SOUNDS[clip.label], own: clip.own && !silent, silent, seconds: clip.seconds, loudness: Object.freeze(clip.dbfs_per_10_seconds), answers: Object.freeze(answers) })
  }))
  const heard = sounds.filter((sound) => !sound.silent).flatMap((sound) => sound.answers)
  must(heard.length === 25, `${heard.length} answers about a sound`)
  return Object.freeze(sounds)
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
  const withFile = new Set(tasks.filter((task) => task.given.length > 0).map((task) => task.id))
  /** Each file is read and checked once, however many charts ask for it. */
  const kept = new Map()
  const once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key) }
  const run = (id) => once(`run ${id}`, () => {
    const found = index.reports.filter((entry) => entry.short_id === id)
    must(found.length === 1, `${id} is in the report index ${found.length} times`)
    return { entry: found[0], run: readRun(found[0], tasks) }
  })
  const report = (id) => once(`report ${id}`, () => text(`batch-runner/results/${run(id).entry.meta.experiment_id}/report/report.md`))
  /** The order exp008's table has, and with it every other run of March. */
  const order = () => once('order', async () => {
    const { rows } = readTable(await report('exp008'), run('exp008').run, null)
    const occupation = new Map(tasks.map((task) => [task.id, task.occupation]))
    must(rows.every((row, place) => occupation.get(row.id) === occupation.get(rows[place - (place % 5)].id)), 'the tasks do not stand five of one occupation in a row')
    return Object.freeze(rows.map((row) => row.id))
  })
  const grade = (id, wanted, ...rest) => once(`grade ${wanted}`, () => {
    const found = grades.filter((entry) => entry.id === wanted)
    must(found.length === 1, `${id} has ${found.length} grades of this name`)
    return readGrade(found[0], ...rest.map((from) => from(found[0])))
  })

  /** What one chart may ask for. `used` fills with every file it was given something from. */
  return {
    tasks,
    forChart: () => {
      const used = new Set()
      /** Set as soon as a low score of a run before May 17 is called 'failed': that run recorded a success, so no word of the chart may say that it failed a check. */
      const told = { ownScoreOnly: false }
      const note = (source, value) => { used.add(source); return value }
      const given = (known) => (known.early
        ? Object.freeze({ ...known, byOneRule: (task) => { const state = known.byOneRule(task); if (state === 'failed') told.ownScoreOnly = true; return state } })
        : known)
      return {
        used,
        told,
        tasks: () => note('tasks', tasks),
        order: async () => note('report:exp008', await order()),
        run: (id) => note(`report:${id}`, given(run(id).run)),
        causes: async (id) => {
          const { entry, run: known } = run(id)
          const service = id === 'exp035'
          must(service || known.checked, `${id} recorded no reasons`)
          const causes = await once(`causes ${id}`, async () => {
            if (!service) return new Map(entry.error_tasks.map((task) => [short(task.task_id), causeOf(short(task.task_id), task.error, withFile.has(short(task.task_id)))]))
            const rows = (await json('batch-runner/docs/run_records/exp035_run34685779030_partial/outcomes.json')).filter((row) => row.status !== 'success')
            return new Map(rows.map((row) => [short(row.task_id), serviceCauseOf(row)]))
          })
          must(causes.size === known.error && known.covered.every((task) => causes.has(task) === (known.recorded(task) === 'error')), `${id}: the reasons are of other tasks than the errors`)
          if (service) note('record:september-errors')
          return note(`report:${id}`, (task) => causes.get(task) ?? null)
        },
        /** Asynchronous from here on: these files are only read when a chart needs them. */
        table: async (id) => note(`report:${id}`, await once(`table ${id}`, async () => readTable(await report(id), run(id).run, new Map((await order()).map((task, place) => [task, place]))))),
        selfCheck: async (id) => note(`report:${id}`, await once(`self-check ${id}`, async () => readSelfCheck(await report(id), run(id).run))),
        grade: (id) => {
          must(HEADLINE_GRADES[id], `${id} has no headline grade a chart may use`)
          return note(`grade:${id}`, grade(id, HEADLINE_GRADES[id]))
        },
        secondGrade: (id) => {
          must(SECOND_GRADES[id], `${id} has no second grade a chart may use`)
          return note(`second-grade:${id}`, grade(id, SECOND_GRADES[id], (entry) => entry.summary.headline_support.avg_score_pct_from_rows, () => false))
        },
        firstRun: async () => note('facts:exp004-first-run', await once('first run', async () => readFirstRun(YAML.parse(await text(FIRST_RUN_FILE)), tasks, run('exp004').run))),
        listening: async () => note('record:listening-test', await once('listening', async () => readListening(await json('batch-runner/docs/run_records/audio_listening_test_20261222/report.json')))),
        // Without the time it was written, and without the list of all grade files in it: both change with every new grade, and a chart may rest on neither.
        note: async (name) => note(`note:${name}`, await once(`note ${name}`, async () => { const { _generated: _, grade_inventory: __, ...rest } = await json(`public/generated/${name}-note.json`); return frozen(rest) })),
        settings: async (id) => note(`settings:${id}`, await once(`settings ${id}`, async () => frozen(YAML.parse(await text(`batch-runner/experiments/${run(id).entry.meta.experiment_id}.yaml`))))),
        recordsIn: (repository, folder) => { must(/^[\w./-]+$/.test(folder), `${folder} is no folder`); note(`records:${repository}/${folder}`) },
        facts: async (slug) => note(`facts:${slug}`, await once(`facts ${slug}`, async () => frozen(YAML.parse(await text(`data/notes/charts/${slug}.yaml`))))),
      }
    },
  }
}
