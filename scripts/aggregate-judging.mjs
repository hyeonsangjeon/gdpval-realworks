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
import { composedEntryOfGradeId, OFFICIAL_TASK_COUNT } from '../src/lib/officialExperimentScope.js'
import { hiddenGradeReason } from '../src/lib/officialFilter.ts'
import { answerKeyNote, countsEveryTask } from '../src/lib/scoreBasis.js'
import { scoreOf, stateOf } from './aggregate-results.mjs'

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
 * all 220 tasks. The 1,500 characters are `deliverable_extract_max_chars` of the May version.
 */
const EXP003 = 'exp003_GPT52Chat_baseline_runner_exec'
const REGRADE = `${EXP003}__judge_gpt-5_6-sol__regrade_exp003_v2_sol_max_score_excluded__cfg_71c325eee0e48c13__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_9c639f506b8dfd5c0bb8675cb1e0c2a938a3905f__src`
export const AGAIN = [
  { grade: `${EXP003}__gpt-5_4-hybrid__11e7900__v1`, by: 'gpt-5.4 with two others', changed: 'The judge got the first 1,500 characters of every file.' },
  { grade: `${EXP003}__gpt-5_4-mini__11e7900__v1`, changed: 'Only the judge changed.' },
  { grade: `${EXP003}__judge_gpt-5_4-mini__rubric_v2_tools_mini`, changed: 'The same judge. Now it opens the files itself, and it has new instructions.' },
  { grade: `${EXP003}__judge_gpt-5_4__rubric_v2_tools`, changed: 'Only the judge changed.' },
  { grade: `${REGRADE}_1c967673eb8081a6__v2.2`, changed: 'The judge changed, and so did much of our program.' },
  { grade: `${REGRADE}_595c7254caf8fbd7__v2.2`, changed: 'The same judge, after small repairs to our program.' },
]

/** Runs whose average must not be read on its own. Their notes in src/lib/scoreBasis.js say why, and a test holds the two together. */
export const NOT_ALONE = { exp061: 'part', exp062: 'part', exp063: 'picked' }

/** The facts file has its scores beside those of the first judge. Only the note names it. */
const SECOND_JUDGE = 'gpt-6.3-astra'

const must = (condition, message) => { if (!condition) throw new Error(`judging: ${message}`) }
const warn = (message) => console.warn(`⚠️  judging: ${message}`)
const round = (value, digits) => Number(value.toFixed(digits))
const sum = (list, of = (one) => one) => list.reduce((all, one) => all + of(one), 0)
const mean = (list) => sum(list) / list.length
export const middle = (list) => { const sorted = [...list].sort((a, b) => a - b); const half = sorted.length >> 1; return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2 }
const shortId = (id) => /^exp\d+[a-z]*/.exec(id)?.[0] ?? id
const idOf = (task) => task.task_id.slice(0, 8)

/** A line that the judge could not mark. It stands neither in the points given nor in the points there are. */
export const isOpen = (line) => line.verdict === 'judge_error' || Boolean(line.score_excluded)
const MARK = { pass: 'met', partial: 'partly', fail: 'not' }

/** Everything about a checklist that decides a score, as one text to compare. */
const printOf = (items) => items.map((line) => `${line.rubric_item_id}:${line.max_score}:${line.criterion}`).sort().join('\n')

/** The rows of a grading with the marks of every line. A composed one has them in the files of its parts. */
const marked = (grade, fileOf) => grade.tasks.map((task) => ({ task, row: fileOf(grade.composite ? grade.composite.parts.find(({ experiment_id: id }) => id === task.part).grade_id : grade.id).get(idOf(task)) }))

/** What stands beside the name in the list, so that nobody reads the average for more than it is. */
function marksOf(grade, open, lines) {
  const key = answerKeyNote(grade.experiment_id)?.tasks.length
  return [
    ...(routeProvenanceNotice(grade.source_azure_ai_provenance_status, grade.experiment_id)?.kind === 'unverified' ? [['origin']] : []),
    ...(key ? [['key', key]] : []),
    ...(NOT_ALONE[shortId(grade.experiment_id)] ? [[NOT_ALONE[shortId(grade.experiment_id)]]] : []),
    ...(open * 10 >= lines && open ? [['open', open, lines]] : []),
  ]
}

function rowOf(grade, fileOf, runs) {
  const run = shortId(grade.experiment_id)
  const why = hiddenGradeReason(grade)
  const states = grade.tasks.map(stateOf)
  const [read, zero, none] = ['judged', 'zero', 'none'].map((state) => states.filter((one) => one === state).length)
  const { avg_score_pct: published, graded_tasks: counted, total_tasks: tasks } = grade.summary
  const scores = grade.tasks.map(scoreOf).filter((score) => score !== null)
  const [from, date] = (grade.composite ? [grade.composite.graded_at_range?.first, grade.composite.graded_at_range?.last] : [grade.graded_at, grade.graded_at]).map((at) => at?.slice(0, 10) ?? '')
  const row = { grade: grade.id, run, model: grade.inference_model ?? grade.label, judge: grade.judge_model ?? '', from, date, tasks: grade.tasks.length, read, zero, none, average: published ?? null, base: countsEveryTask(grade) ? tasks : counted ?? 0 }
  // Nobody judged the made-up example, so its rows say nothing about a judge.
  if (why === 'demo') Object.assign(row, { read: read + zero, zero: 0 })
  if (why) return { ...row, why, ...(composedEntryOfGradeId(grade.id) ? { part: shortId(composedEntryOfGradeId(grade.id)) } : {}) }

  must(read + zero + none === tasks && scores.length === counted, `${run}: ${read} read, ${zero} as 0 and ${none} without a score are not its ${tasks} tasks`)
  must(!scores.length || Math.abs(mean(scores) - published) < 0.011, `${run}: its rows give an average of ${mean(scores)}, and it says ${published}`)
  if (!date) warn(`${run}: no record says when it was judged, so the list has a dash`)
  const listed = runs.find((one) => one.run === run)
  must(listed, `${run} is not in the list of runs`)
  if (listed.grade === grade.id) must(listed.score === (scores.length ? published : null) && (listed.counted ?? 0) === counted, `${run}: the list of runs has ${listed.score} over ${listed.counted}, and the grading ${published} over ${counted}`)
  const rows = marked(grade, fileOf).filter(({ task }) => stateOf(task) === 'judged').map(({ row: one }) => one)
  const lines = rows.flatMap(({ items }) => items)
  const open = lines.filter(isOpen).length
  const marks = marksOf(grade, open, lines.length)
  return {
    ...row,
    // Not rounded twice: the published average has two digits, and the page shows one.
    average: scores.length ? round(mean(scores), 4) : null,
    different: listed.different,
    marks,
    // The same average with every line that has no mark as not met.
    ...(marks.some(([kind]) => kind === 'open') ? { unmarkedAsZero: round(sum(rows, ({ pct_full_denominator: pct }) => pct) / counted, 2) } : {}),
  }
}

/** All marks that the judge gave in the gradings of the list, over the answers that it read. */
function countMarks(grades, fileOf) {
  const count = { lines: 0, met: 0, partly: 0, not: 0, open: 0, taking: 0 }
  for (const grade of grades) for (const { task, row } of marked(grade, fileOf)) {
    if (stateOf(task) !== 'judged') continue
    for (const line of row.items) {
      count.lines += 1
      count[isOpen(line) ? 'open' : line.max_score < 0 ? 'taking' : MARK[line.verdict]] += 1
    }
  }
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

/**
 * The same answers in all six gradings, on the lines that give points and that an AI
 * model marked every time. `wanted` are the answers of the note. The others are
 * counted by why they are missing.
 */
function judgedAgain(grades, fileOf, wanted, run) {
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
  const noFile = others.filter((id) => stateOf(last.get(id)) === 'zero')
  const aside = others.filter((id) => !noFile.includes(id) && scoresOf(id))
  return {
    run: shortId(EXP003),
    model: six[0].inference_model,
    done: run.date,
    lines,
    left: { noFile: noFile.length, gap: others.length - noFile.length - aside.length, aside: aside.length },
    gradings: six.map((grade, at) => {
      const scores = answers.map(([, all]) => all[at])
      return {
        grade: grade.id, day: grade.graded_at.slice(0, 10), judge: AGAIN[at].by ?? grade.judge_model, changed: AGAIN[at].changed,
        average: round(mean(scores), 4), middle: round(middle(scores), 4),
        moved: at ? answers.filter(([, all]) => Math.abs(all[at] - all[at - 1]) > 10).length : null,
      }
    }),
    answers: answers.map(([id, scores]) => [id, ...scores.map((score) => round(score, 1))]),
  }
}

/** A pair of gradings of the facts file: how many lines got another mark, and how far the scores moved. */
function changeOf({ moved, verdicts }, pair) {
  const moves = moved[pair].map(([, one, other]) => other - one)
  const [lines, changed] = verdicts[pair]
  return { pair, answers: moves.length, lines, changed, average: round(mean(moves), 2), middle: round(middle(moves.map(Math.abs)), 2), largest: round(Math.max(...moves.map(Math.abs)), 2) }
}

/** By how many points the second judge gave less than the first. `own` are the answers of the first judge's own model. */
function secondJudge(rows, own) {
  const some = rows.filter((row) => row[3] === (own ? 1 : 0))
  return { answers: some.length, less: round(mean(some.map(([, first, second]) => first - second)), 2) }
}

export function buildJudging({ index, results, runs, facts, fileOf }) {
  must(new Set(index.map(({ id }) => id)).size === index.length, 'a grading stands in the index twice')
  const open = index.filter((grade) => !hiddenGradeReason(grade))
  const gradings = index.map((grade) => rowOf(grade, fileOf, runs)).sort((a, b) => b.date.localeCompare(a.date) || b.run.localeCompare(a.run, 'en') || a.grade.localeCompare(b.grade, 'en'))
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
  return {
    schema: 'judging-v1',
    all: OFFICIAL_TASK_COUNT,
    sectors: results.sectors,
    oneChecklist: !others.length,
    checklists,
    marks: countMarks(open, fileOf),
    example: exampleOf(open, fileOf, (id) => jobs.get(id)),
    again: judgedAgain(index, fileOf, facts.moved['four-days'].map(([id]) => id), runs.find(({ run }) => run === shortId(EXP003))),
    changes: ['same-day', 'four-days', 'weeks', 'mini-larger', 'larger-sol', 'excerpt-files'].map((pair) => changeOf(facts, pair)),
    experts: { day: expertDay, scores: facts.expert },
    second: { judge: SECOND_JUDGE, own: secondJudge(facts.second_grader, true), other: secondJudge(facts.second_grader, false) },
    // Answers in which the judge called a file missing that our program had put aside, and all answers that were searched for it.
    setAside: [facts.called_missing.length, sum(facts.tally, ([, , , whole, part]) => whole + part)],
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
  return { index, results, runs, facts, fileOf: (id) => files.get(id) }
}

async function main() {
  const file = buildJudging(await readSources())
  const text = `${JSON.stringify(file)}\n`
  await writeFile(join(ROOT, 'public', 'generated', 'judging.json'), text)
  const hidden = file.gradings.filter(({ why }) => why).length
  console.log(`✅ judging.json: ${file.gradings.length - hidden} gradings in the list, ${hidden} more with ?debug=1, ${file.marks.lines} marks (${Math.round(text.length / 1024)} KB)`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
