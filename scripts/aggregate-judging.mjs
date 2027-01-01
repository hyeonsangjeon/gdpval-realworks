#!/usr/bin/env node

// aggregate-judging.mjs
// The page "Grading": how the answers were judged, how far a score can be trusted,
// and every grading in one list, in one small file, public/generated/judging.json.
//
// Joins the index of the gradings with the grade files themselves, with the list of
// runs, and with the facts file of the note on how far a grade can be trusted. Of a
// checklist only the points and the marks are taken, never what a line says. The
// build stops when two of our own published files contradict each other. A grading
// that brings something new never stops it: the console names it, and the page says
// less.

import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { routeProvenanceNotice } from '../src/lib/gradeProvenance.js'
import { mean, middle, sum } from '../src/lib/numbers.js'
import { composedEntryOfGradeId, OFFICIAL_TASK_COUNT } from '../src/lib/officialExperimentScope.js'
import { answerKeyNote, countsEveryTask } from '../src/lib/scoreBasis.js'
import { scoreOf, stateOf } from './aggregate-results.mjs'
import { loadOfficialFilter } from './load-official-filter.mjs'
import { AGAIN as FIVE, EXPERTS, LATER, RUNS, SECOND_GRADER } from './note-charts/extracts/how-far-to-trust-an-ai-grade.mjs'

const { hiddenGradeReason } = await loadOfficialFilter()
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const FACTS = 'data/notes/charts/how-far-to-trust-an-ai-grade.yaml'

/** The answer in "What does a score of 80 look like?": every line of its checklist has a mark, and no line takes points away. */
export const EXAMPLE = { run: 'exp059', task: '045aba2e' }

/**
 * The answers of exp003, judged six times, and what had changed since the time before.
 *
 * "Only the judge changed" holds twice. In May both gradings ran the same version of
 * the program (grading_configs/_archive_v1). In June default_v2_mini.yaml and
 * default_v2.yaml differ in nothing but the model, and the same files were picked for
 * all 220 tasks. The 1,500 characters are `deliverable_extract_max_chars` of the May
 * version. Until then the judge got every file in the folder, and since 3 June our
 * program picks those that are the answer. `with` are the two other models of the first
 * grading, as its settings name them, and `by` is the short name for the three.
 */
const EXP003 = 'exp003_GPT52Chat_baseline_runner_exec'
const REGRADE = `${EXP003}__judge_gpt-5_6-sol__regrade_exp003_v2_sol_max_score_excluded__cfg_71c325eee0e48c13__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_9c639f506b8dfd5c0bb8675cb1e0c2a938a3905f__src`
export const AGAIN = [
  { grade: `${EXP003}__gpt-5_4-hybrid__11e7900__v1`, by: 'gpt-5.4 with two others', with: 'gpt-5.4-pro for the lines worth 4 points or more, and gpt-5.4-mini for some simple ones', changed: 'The judge got the first 1,500 characters of every file.' },
  { grade: `${EXP003}__gpt-5_4-mini__11e7900__v1`, changed: 'Only the judge changed.' },
  { grade: `${EXP003}__judge_gpt-5_4-mini__rubric_v2_tools_mini`, changed: "The same judge. Our program now picks the answer's files, the judge opens them itself, and it has new instructions." },
  { grade: `${EXP003}__judge_gpt-5_4__rubric_v2_tools`, changed: 'Only the judge changed.' },
  { grade: `${REGRADE}_1c967673eb8081a6__v2.2`, changed: 'The judge changed, and so did much of our program.' },
  { grade: `${REGRADE}_595c7254caf8fbd7__v2.2`, changed: 'The same judge, after small repairs to our program.' },
]

/** Runs whose average must not be read on its own. Their notes in src/lib/scoreBasis.js say why, and a test holds the two together. exp064 is the retry round for the few tasks that exp060 to exp062 lost. */
export const NOT_ALONE = { exp061: 'part', exp062: 'part', exp063: 'picked', exp064: 'part' }

/**
 * The gradings behind every pair of the facts file, the first ones and the second
 * ones, as the script names them that made that file. It has no days, so the grade
 * files say them.
 */
const TWICE = {
  'same-day': [[EXPERTS.first], [EXPERTS.second]],
  'four-days': [[FIVE.sol], [FIVE.solAgain]],
  weeks: [Object.keys(LATER).map((run) => RUNS[run]), Object.values(LATER)],
  repaired: [[EXPERTS.before], [EXPERTS.first]],
  'program-changed': [[EXPERTS.third], [EXPERTS.all]],
  'excerpt-files': [[FIVE.excerpt], [FIVE.mini]],
  'mini-larger': [[FIVE.mini], [FIVE.larger]],
  'larger-sol': [[FIVE.larger], [FIVE.solAgain]],
}
/** The facts file has the scores of a second judge beside those of the first one, for answers of these two runs. Only the note names it, and the log of the record has its days. */
const SECOND_JUDGE = { name: 'gpt-6.3-astra', runs: ['exp048', 'exp049'] }

const must = (condition, message) => { if (!condition) throw new Error(`judging: ${message}`) }
const warn = (message) => console.warn(`⚠️  judging: ${message}`)
const round = (value, digits) => Number(value.toFixed(digits))
const shortId = (id) => /^exp\d+[a-z]*/.exec(id)?.[0] ?? id
const idOf = (task) => task.task_id.slice(0, 8)

/** A line that the judge could not mark. It stands neither in the points given nor in the points there are. */
export const isOpen = (line) => line.verdict === 'judge_error' || Boolean(line.score_excluded)
const MARK = { pass: 'met', partial: 'partly', fail: 'not' }
/** What a line came to. A mark that this script does not know is no mark, and the console names it. */
const markOf = (line) => (isOpen(line) ? 'open' : line.max_score < 0 ? 'taking' : MARK[line.verdict] ?? 'open')

/** Everything about a checklist that decides a score, as one text to compare. */
const printOf = (items) => items.map((line) => `${line.rubric_item_id}:${line.max_score}:${line.criterion}`).sort().join('\n')

/** The rows of a grading with the marks of every line. A composed one has them in the files of its parts. */
const marked = (grade, fileOf) => grade.tasks.map((task) => ({ task, row: fileOf(grade.composite ? grade.composite.parts.find(({ experiment_id: id }) => id === task.part).grade_id : grade.id).get(idOf(task)) }))

/** The judge of a grading. A recount of the first one of exp003 has the marks of the same three models. */
const judgeOf = ({ id, judge_model: judge }) => AGAIN.find(({ grade }) => id === grade || id === `${grade}__v2sm`)?.by ?? judge ?? ''

/** What stands beside the name in the list, so that nobody reads the average for more than it is. */
function marksOf(grade, open, lines, same) {
  const key = answerKeyNote(grade.experiment_id)?.tasks.length
  return [
    ...(routeProvenanceNotice(grade.source_azure_ai_provenance_status, grade.experiment_id)?.kind === 'unverified' ? [['origin']] : []),
    ...(key ? [['key', key]] : []),
    ...(NOT_ALONE[shortId(grade.experiment_id)] ? [[NOT_ALONE[shortId(grade.experiment_id)]]] : []),
    ...(same ? [['same', ...same]] : []),
    ...(open * 10 >= lines && open ? [['open', open, lines]] : []),
  ]
}

const setOf = (tasks) => tasks.map(idOf).sort().join(' ')
/** The gradings of the same few tasks whose averages do not all count the same ones: how many tasks they have, and how many other gradings have them too. */
function sameTasks(grades, all) {
  const groups = new Map()
  for (const grade of grades) if (grade.tasks.length < all) groups.set(setOf(grade.tasks), [...(groups.get(setOf(grade.tasks)) ?? []), grade])
  const mixed = [...groups.values()].filter((group) => new Set(group.map(({ tasks }) => setOf(tasks.filter((task) => scoreOf(task) !== null)))).size > 1)
  return new Map(mixed.flatMap((group) => group.map(({ id, tasks }) => [id, [tasks.length, group.length - 1]])))
}

/** The gradings of fewer tasks that another model also did, as parts of a run over all of them: that run and its model. The list does not show those parts. */
function alsoDone(grades, index, all) {
  const tasksOf = (id) => index.find((grade) => grade.id === id)?.tasks.map(idOf) ?? []
  const owners = grades.filter(({ composite }) => composite).map((owner) => ({ run: shortId(owner.experiment_id), model: owner.inference_model, parts: owner.composite.parts.map(({ grade_id: id }) => tasksOf(id)).filter((ids) => ids.length) }))
  return new Map(grades.filter(({ tasks }) => tasks.length < all).flatMap(({ id, tasks, inference_model: model }) => {
    const ids = new Set(tasks.map(idOf))
    const owner = owners.find((one) => one.model !== model && new Set(one.parts.filter((part) => part.every((task) => ids.has(task))).flat()).size === ids.size)
    return owner ? [[id, [owner.run, owner.model]]] : []
  }))
}

function rowOf(grade, fileOf, runs, { same, also }) {
  const run = shortId(grade.experiment_id)
  const why = hiddenGradeReason(grade)
  const states = grade.tasks.map(stateOf)
  const [read, zero, none] = ['judged', 'zero', 'none'].map((state) => states.filter((one) => one === state).length)
  const { avg_score_pct: published, graded_tasks: counted, total_tasks: tasks } = grade.summary
  const scores = grade.tasks.map(scoreOf).filter((score) => score !== null)
  const base = countsEveryTask(grade) ? tasks : counted ?? 0
  // Not rounded twice: the published average has two digits, and the page shows one.
  const average = scores.length ? round(sum(scores) / (countsEveryTask(grade) ? tasks : scores.length), 4) : null
  const fits = scores.length === (counted ?? 0) && (average === null || Math.abs(average - published) < 0.05)
  const [from, date] = (grade.composite ? [grade.composite.graded_at_range?.first, grade.composite.graded_at_range?.last] : [grade.graded_at, grade.graded_at]).map((at) => at?.slice(0, 10) ?? '')
  const row = { grade: grade.id, run, model: grade.inference_model ?? grade.label, judge: judgeOf(grade), from, date, tasks: grade.tasks.length, read, zero, none, average, base }
  if (why) {
    if (!fits) warn(`${grade.id}: its rows give ${average} over ${scores.length}, and it says ${published} over ${counted}. The list has what it says`)
    return { ...row, ...(fits ? {} : { average: published ?? null }), why, ...(composedEntryOfGradeId(grade.id) ? { part: shortId(composedEntryOfGradeId(grade.id)) } : {}) }
  }

  must(read + zero + none === tasks && scores.length === counted, `${run}: ${read} read, ${zero} as 0 and ${none} without a score are not its ${tasks} tasks`)
  must(average === null || Math.abs(average - published) < 0.011, `${run}: its rows give an average of ${average}, and it says ${published}`)
  if (!date) warn(`${run}: no record says when it was judged, so the list has a dash`)
  const listed = runs.find((one) => one.run === run)
  must(listed, `${run} is not in the list of runs`)
  if (listed.grade === grade.id) must(listed.score === average && (listed.counted ?? 0) === counted, `${run}: the list of runs has ${listed.score} over ${listed.counted}, and the grading ${average} over ${counted}`)
  const rows = marked(grade, fileOf).filter(({ task }) => stateOf(task) === 'judged').map(({ row: one }) => one)
  const lines = rows.flatMap(({ items }) => items)
  const marks = marksOf(grade, lines.filter((line) => markOf(line) === 'open').length, lines.length, same.get(grade.id))
  return {
    ...row,
    different: listed.different,
    marks,
    ...(also.has(grade.id) ? { also: also.get(grade.id) } : {}),
    // The same average with every line that has no mark as not met.
    ...(marks.some(([kind]) => kind === 'open') ? { unmarkedAsZero: round(sum(rows, ({ pct_full_denominator: pct }) => pct) / counted, 2) } : {}),
  }
}

/** All marks that the judge gave in the gradings of the list, over the answers that it read. */
function countMarks(grades, fileOf) {
  const count = { lines: 0, met: 0, partly: 0, not: 0, open: 0, taking: 0 }
  const unknown = new Set()
  for (const grade of grades) for (const { task, row } of marked(grade, fileOf)) {
    if (stateOf(task) !== 'judged') continue
    for (const line of row.items) {
      count.lines += 1
      count[markOf(line)] += 1
      if (!isOpen(line) && !(line.verdict in MARK)) unknown.add(line.verdict)
    }
  }
  if (unknown.size) warn(`the judge gave marks that nobody has explained yet: ${[...unknown].join(', ')}. Their lines count as lines without a mark`)
  return count
}

/** One real answer, line by line: what each line was worth and how much of it was given. */
function exampleOf(grades, fileOf, jobOf) {
  const grade = grades.find(({ experiment_id: id }) => shortId(id) === EXAMPLE.run)
  const found = grade && marked(grade, fileOf).find(({ task }) => idOf(task) === EXAMPLE.task)
  const score = found && scoreOf(found.task)
  const lines = found?.row?.items ?? []
  if (!lines.length || lines.some((line) => isOpen(line) || line.max_score <= 0) || score < 79.5 || score > 80.5) {
    warn(`the answer of ${EXAMPLE.run} to ${EXAMPLE.task} is no longer a whole checklist with a score near 80, so the page leaves that card out`)
    return null
  }
  const boxes = lines.map((line) => [line.max_score, round(line.awarded_score, 2)])
  must(Math.abs((100 * sum(boxes, ([, given]) => given)) / sum(boxes, ([worth]) => worth) - score) < 0.05, `the lines of ${EXAMPLE.task} do not give its score of ${score}`)
  return { ...EXAMPLE, grade: grade.id, model: grade.inference_model, job: jobOf(EXAMPLE.task), score: round(score, 4), lines: boxes }
}

/** The answers of a run that our program put aside although their files fitted the task, as the page Results counts them. */
function wrongly({ runs, reasons, causes, tasks }, run) {
  const at = runs.findIndex((one) => one.run === run)
  const name = reasons.find(({ id }) => id === 'type')?.name
  return at < 0 || !name ? [] : tasks.flatMap(([id, , , , , why]) => (why[at] !== '-' && causes[parseInt(why[at], 36)].startsWith(name) ? [id] : []))
}

/**
 * The same answers in all six gradings, on the lines that give points and that an AI
 * model marked every time. `wanted` are the answers of the note. The others are
 * counted by why they are missing.
 */
function judgedAgain(grades, fileOf, wanted, run, fitted) {
  const six = AGAIN.map(({ grade: id }) => { const grade = grades.find((one) => one.id === id); must(grade, `${id} is missing, and the page compares it`); return grade })
  const later = grades.filter((grade) => grade.experiment_id === EXP003 && grade.tasks.length === OFFICIAL_TASK_COUNT && grade.graded_at > six.at(-1).graded_at)
  if (later.length) warn(`the answers of exp003 were judged again (${later.map(({ id }) => id).join(', ')}). The page still compares ${AGAIN.length} gradings and says so in words`)
  const used = [0, 0]
  const scoresOf = (id) => {
    const lines = six.map((grade) => new Map((fileOf(grade.id).get(id)?.items ?? []).map((line) => [line.rubric_item_id, line])))
    const giving = [...lines[0].values()].filter((line) => line.max_score > 0)
    const common = giving.filter(({ rubric_item_id: line }) => lines.every((one) => one.get(line)?.decided_by === 'judge' && !isOpen(one.get(line))))
    if (!common.length) return null
    used[0] += common.length
    used[1] += giving.length
    return lines.map((one) => (100 * sum(common, ({ rubric_item_id: line }) => one.get(line).awarded_score)) / sum(common, (line) => line.max_score))
  }
  const answers = wanted.map((id) => [id, scoresOf(id)])
  must(answers.every(([, scores]) => scores), 'an answer of the note has no line that was marked in all six gradings')
  const lines = [...used]
  const last = new Map(six.at(-1).tasks.map((task) => [idOf(task), task]))
  const others = [...last.keys()].filter((id) => !wanted.includes(id))
  const notRead = others.filter((id) => stateOf(last.get(id)) === 'zero')
  const aside = others.filter((id) => !notRead.includes(id) && scoresOf(id))
  must(fitted.every((id) => notRead.includes(id)), 'Results names a task of exp003 that our program put aside, and it does not count as 0')
  // Before our program put them aside, the judge read these answers. What it gave them then is on the pages of those gradings.
  const before = six.map(({ graded_at: at, tasks }) => ({ day: at.slice(0, 10), rows: tasks.filter((task) => fitted.includes(idOf(task))) })).filter(({ rows }) => rows.length && rows.every((task) => stateOf(task) === 'judged'))
  const given = before.flatMap(({ rows }) => rows.map(scoreOf))
  return {
    run: shortId(EXP003),
    model: six[0].inference_model,
    done: run.date,
    lines,
    left: { notRead: notRead.length, gap: others.length - notRead.length - aside.length, aside: aside.length },
    ...(given.length ? { fitted: { answers: fitted.length, days: before.map(({ day }) => day), least: round(Math.min(...given), 1), most: round(Math.max(...given), 1) } } : {}),
    gradings: six.map((grade, at) => {
      const scores = answers.map(([, all]) => all[at])
      return {
        grade: grade.id, day: grade.graded_at.slice(0, 10), judge: judgeOf(grade), ...(AGAIN[at].with ? { with: AGAIN[at].with } : {}), changed: AGAIN[at].changed,
        average: round(mean(scores), 4), middle: round(middle(scores), 4),
        moved: at ? answers.filter(([, all]) => Math.abs(all[at] - all[at - 1]) > 10).length : null,
      }
    }),
    answers: answers.map(([id, scores]) => [id, ...scores.map((score) => round(score, 1))]),
  }
}

/** So many points a score may move and still count as near, in the chart of the moves. */
export const NEAR = [2, 5, 10]
/** How far scores moved between two gradings of the same answers. `days` are the first and the last day of the first gradings and of the second ones, and `lines` how many lines were marked both times and how many of them otherwise. */
function changeOf(pair, scores, days, lines) {
  const moves = scores.map(([, one, other]) => round(other - one, 2))
  const far = moves.map(Math.abs)
  return { pair, days: days.map((some) => { const sorted = [...some].sort(); return [sorted[0], sorted.at(-1)] }), answers: moves.length, average: round(mean(moves), 2), middle: round(middle(far), 2), largest: Math.max(...far), near: NEAR.map((most) => far.filter((one) => one <= most).length), ...(lines ? { lines: lines[0], changed: lines[1] } : {}) }
}

/** By how many points the second judge gave less than the first. `own` are the answers of the first judge's own model. */
function secondJudge(rows, own) {
  const some = rows.filter((row) => row[3] === (own ? 1 : 0))
  return { answers: some.length, less: round(mean(some.map(([, first, second]) => first - second)), 2) }
}

export function buildJudging({ index, results, runs, facts, fileOf, dayOf, secondDays }) {
  must(new Set(index.map(({ id }) => id)).size === index.length, 'a grading stands in the index twice')
  const open = index.filter((grade) => !hiddenGradeReason(grade))
  const shared = { same: sameTasks(open, OFFICIAL_TASK_COUNT), also: alsoDone(open, index, OFFICIAL_TASK_COUNT) }
  const gradings = index.map((grade) => rowOf(grade, fileOf, runs, shared)).sort((a, b) => b.date.localeCompare(a.date) || b.run.localeCompare(a.run, 'en') || a.grade.localeCompare(b.grade, 'en'))
  const listed = gradings.filter(({ why }) => !why)
  for (const { run, grade } of listed) if (listed.some((one) => one.run === run && one.grade < grade)) warn(`${run} has more than one published grading. The list shows them all`)
  const judges = [...new Set(listed.map(({ judge }) => judge))]
  if (judges.length > 1) warn(`the gradings have more than one judge: ${judges.join(', ')}. Look at the sentence about the judge`)

  const jobs = new Map(results.tasks.map(([id, , job]) => [id, job]))
  must(results.tasks.length === OFFICIAL_TASK_COUNT, `${results.tasks.length} tasks in the results`)
  const base = index.find(({ id }) => id === AGAIN.at(-1).grade)
  must(base, 'the last grading of exp003 is missing, and the page takes the checklists from it')
  const checklists = results.tasks.map(([id, sector, job]) => {
    const { items } = fileOf(base.id).get(id)
    return [id, sector, job, items.length, sum(items, (line) => Math.max(0, line.max_score)), items.filter((line) => line.max_score < 0).length]
  })
  const prints = new Map([...fileOf(base.id)].map(([id, { items }]) => [id, printOf(items)]))
  const versionOf = ({ rubric }) => rubric?.commit_sha
  const others = open.filter((grade) => versionOf(grade) !== versionOf(base))
  if (others.length) warn(`${others.map(({ experiment_id: id }) => shortId(id)).join(', ')}: judged against another version of the checklists, so the page no longer calls them the same for every model`)
  for (const grade of open) {
    if (others.includes(grade)) continue
    for (const { task, row } of marked(grade, fileOf)) must(!row?.items.length || printOf(row.items) === prints.get(idOf(task)), `${shortId(grade.experiment_id)}: another checklist for ${idOf(task)}, although it names the same version of the data set`)
  }

  const expertDay = facts.tally.find(([of]) => of === 'expert')?.[1]
  must(facts.expert.length && facts.moved['four-days'].length && expertDay, `${FACTS} has no scores of the experts or no answers that were judged again`)
  must(Object.keys(facts.moved).sort().join() === Object.keys(TWICE).sort().join(), `${FACTS} has other pairs of gradings than this script`)
  const twice = Object.entries(TWICE).map(([pair, sides]) => changeOf(pair, facts.moved[pair], sides.map((files) => files.map(dayOf)), facts.verdicts[pair]))
  const firstDays = SECOND_JUDGE.runs.map((run) => index.find((grade) => shortId(grade.experiment_id) === run)?.graded_at.slice(0, 10))
  const redone = facts.done_twice.map(([, one, other]) => Math.abs(round(other - one, 2)))
  const tallied = facts.tally.map(([, day]) => day).sort()
  return {
    schema: 'judging-v1',
    all: OFFICIAL_TASK_COUNT,
    sectors: results.sectors,
    oneChecklist: !others.length,
    checklists,
    marks: countMarks(open, fileOf),
    example: exampleOf(open, fileOf, (id) => jobs.get(id)),
    again: judgedAgain(index, fileOf, facts.moved['four-days'].map(([id]) => id), runs.find(({ run }) => run === shortId(EXP003)), wrongly(results, shortId(EXP003))),
    // The second judge had whole answers, and no record has its marks line by line.
    changes: [...twice, changeOf('second-judge', facts.second_grader, [firstDays, secondDays])],
    // One model did the same tasks twice, and the same judge marked both answers.
    redone: { model: index.find((grade) => shortId(grade.experiment_id) === 'exp049').inference_model, tasks: redone.length, middle: middle(redone), far: redone.filter((one) => one > NEAR.at(-1)).length },
    experts: { day: expertDay, scores: facts.expert },
    second: { judge: SECOND_JUDGE.name, own: secondJudge(facts.second_grader, true), other: secondJudge(facts.second_grader, false) },
    // Answers in which the judge called a file missing that our program had put aside, all answers that were searched for it, and the days of their gradings.
    setAside: { files: facts.called_missing.length, answers: sum(facts.tally, ([, , , whole, part]) => whole + part), from: tallied[0], to: tallied.at(-1) },
    gradings,
  }
}

const json = async (path) => JSON.parse(await readFile(path, 'utf8'))

export async function readSources(root = ROOT) {
  const generated = (name) => json(join(root, 'public', 'generated', `${name}.json`))
  const [index, results, { runs }, facts] = await Promise.all([generated('grades-index'), generated('results'), generated('runs'), readFile(join(root, FACTS), 'utf8').then(parse)])
  // A grade file has up to 15 MB, so one is read when it is needed, and only what the page counts is kept.
  const wanted = new Set([...AGAIN.map(({ grade }) => grade), ...index.filter((grade) => !hiddenGradeReason(grade)).flatMap((grade) => grade.composite?.parts.map((part) => part.grade_id) ?? [grade.id])])
  const files = new Map()
  for (const id of wanted) {
    const { tasks } = await json(join(root, 'data', 'grades', `${id}.json`)).catch((failure) => { throw new Error(`judging: ${id} cannot be read (${failure.message})`) })
    files.set(id, new Map(tasks.map((task) => [idOf(task), { pct_full_denominator: task.pct_full_denominator, items: task.items.map(({ rubric_item_id, criterion, max_score, awarded_score, verdict, score_excluded, decided_by }) => ({ rubric_item_id, criterion, max_score, awarded_score, verdict, score_excluded, decided_by })) }])))
  }
  const days = new Map(index.map(({ id, graded_at: at }) => [join('data', 'grades', `${id}.json`), at]))
  for (const path of new Set(Object.values(TWICE).flat(2))) if (!days.has(path)) days.set(path, (await json(join(root, path))).graded_at)
  const dayOf = (path) => { const at = days.get(path); must(at, `${path} does not say when it was judged`); return at.slice(0, 10) }
  // Every line of these logs begins with its time.
  const { logs } = (await json(join(root, SECOND_GRADER))).second_judge
  const secondDays = Object.values(logs).flatMap(({ rows }) => rows.map(({ line }) => line.slice(0, 10)))
  return { index, results, runs, facts, fileOf: (id) => files.get(id), dayOf, secondDays }
}

async function main() {
  const file = buildJudging(await readSources())
  const text = `${JSON.stringify(file)}\n`
  await writeFile(join(ROOT, 'public', 'generated', 'judging.json'), text)
  const hidden = file.gradings.filter(({ why }) => why).length
  console.log(`✅ judging.json: ${file.gradings.length - hidden} gradings in the list, ${hidden} more with ?debug=1, ${file.marks.lines} marks (${Math.round(text.length / 1024)} KB)`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
