/**
 * How the published average of a grading was counted, said beside it.
 *
 * `summary.avg_score_pct` averages the rows that carry no error
 * (`summary.graded_tasks` of them), and what that leaves in or out differs by
 * run. exp003's 57.30 averages all 220 rows, 23 of them tasks the judge never
 * saw (format_unmet, inference_failed, no_deliverable) at 0. exp035's 81.07
 * averages its 142 scored rows and leaves 78 out; on exp003's base it reads
 * 52.32, so the two numbers reverse once the denominators match. A page that
 * says neither invites a ranking its numbers do not support.
 *
 * Plain JavaScript so the deploy-gating tests can import it; the types are in
 * scoreBasis.d.ts.
 */

/**
 * Whether a task counts as 0 although no judge read an answer to it. In the two
 * gradings of May the judge did mark the tasks called `unclassified`, line by
 * line, so their points are its own. The build scripts ask here. readGrade.ts, which
 * loads nothing, has the same rule, and gradings-data.test.mjs compares the two.
 *
 * @param {{ error?: unknown, reached_judge?: boolean, outcome?: string }} task
 */
export const isUnreadZero = (task) => !task.error && task.reached_judge === false && task.outcome !== 'unclassified'

/**
 * One line on how the average was counted, or `null` when the grading has
 * no score or no tasks.
 *
 * @param {{ summary?: { avg_score_pct?: number | null, graded_tasks?: number, total_tasks?: number } | null,
 *           tasks?: ReadonlyArray<{ error?: unknown, reached_judge?: boolean, outcome?: string }> | null }} grade
 * @returns {string | null}
 */
export function scoreBasisNote(grade) {
  const s = grade?.summary
  if (!s || s.avg_score_pct == null) return null
  const total = s.total_tasks
  const counted = s.graded_tasks
  if (!Number.isInteger(total) || !Number.isInteger(counted) || total <= 0) return null
  const left = total - counted
  const every = countsEveryTask(grade)
  const base = left === 0
    ? `Average over all ${total} tasks.`
    : every
    ? `Average over all ${total} tasks. The ${left === 1 ? 'one without a score counts' : `${left} without a score count`} as 0.`
    : `Average over ${counted} of the ${total} tasks. The other ${left === 1 ? 'one has' : `${left} have`} no score and ${left === 1 ? 'is' : 'are'} left out.`
  const tasks = Array.isArray(grade.tasks) ? grade.tasks : []
  const zeroUnjudged = tasks.filter(isUnreadZero).length
  if (zeroUnjudged === 0) return base
  return `${base} No judge saw an answer to ${zeroUnjudged} of the ${every ? 'other ' : ''}${counted}: ${zeroUnjudged === 1 ? 'it counts' : 'they count'} as 0.`
}

/**
 * The average over every task of a run, a task without a score as 0, or `null`
 * where the headline already counts them all. exp035's record gives 52.32 for it,
 * and the composed grades publish the same sum (83.71 and 78.73).
 *
 * @param {{ summary?: { avg_score_pct?: number | null, graded_tasks?: number, total_tasks?: number } | null,
 *           tasks?: ReadonlyArray<{ error?: unknown, avg_score?: number | null, pct_exact?: number | null }> | null }} grade
 * @returns {number | null}
 */
export function averageOverAll(grade) {
  const s = grade?.summary
  if (!s || s.avg_score_pct == null || !(s.total_tasks > 0) || s.graded_tasks >= s.total_tasks) return null
  const scored = (Array.isArray(grade.tasks) ? grade.tasks : []).filter((t) => !t.error)
  // Without the rows of all scored tasks there is nothing to add up.
  if (scored.length !== s.graded_tasks) return null
  return scored.reduce((sum, t) => sum + (t.pct_exact ?? (t.avg_score ?? 0) * 100), 0) / s.total_tasks
}

/**
 * Whether the published average counts every task without a score as 0, as four old
 * grades of exp003 do. It then stands on all tasks, and there is no second average.
 *
 * @param {Parameters<typeof averageOverAll>[0]} grade
 */
export function countsEveryTask(grade) {
  const all = averageOverAll(grade)
  return all !== null && Math.abs(all - grade.summary.avg_score_pct) < 0.01
}

/** `a`, `a and b`, `a, b and c`. */
const listed = (names) => (names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

/**
 * What a mistake in our own setup did to published scores. While a model worked,
 * the answer key (the checklists, which the pages call rubrics, and our judge's
 * quotes from the official answers) lay on the machine, and its commands could
 * read it. Nothing told a model not to. Seven answers of gpt-5.6-sol hold content
 * of it. No score was changed: the pages say so instead. The record has the
 * evidence and the limits, and score-basis.test.mjs works the figures out again
 * from the published grades.
 */
const ANSWER_KEY_RECORD =
  'https://github.com/hyeonsangjeon/gdpval-realworks/blob/main/batch-runner/docs/run_records/answer_key_on_runner_20261225.md'

const DATED = 'Note of 2026-12-25: '
const CARD_START =
  `${DATED}by our own mistake the rubrics and quotes from the expert answers lay where the model could read them, and nothing told it not to.`
const TEXT_START =
  `${DATED}by a mistake in our own setup, the answer key (the rubrics that answers are marked by, and quotes from the expert answers that OpenAI published) lay on the machine that the model worked on. Its commands could read it, and nothing told it not to.`
const SHORT_START = `${DATED}by a mistake in our own setup, the model could read the answer key while it worked.`
const MORE = "The grade's page says more."

/**
 * The note on a run with marked answers. It counts tasks, as the averages do: a
 * task can end without an answer. `more` is what else the page has to say.
 * `short` stands on a page at first: what changes how its number is read. The
 * whole `text` is one click away.
 */
function marked(taskCount, tasks, averages, more = '') {
  const one = tasks.length === 1
  const list = listed(tasks)
  return {
    tasks,
    short: `${SHORT_START} We found content of it in the model's answers to ${tasks.length} of these ${taskCount} tasks: ${list}. Do not compare ${one ? 'that score' : 'those scores'} with any other run's. Without ${one ? 'it' : 'them'} the average is ${averages}.`,
    card: `${CARD_START} The model's answer${one ? '' : 's'} to ${one ? 'task' : 'tasks'} ${list} hold${one ? 's' : ''} content of them. Do not compare ${one ? 'its score' : 'their scores'}. The average above still counts ${one ? 'it' : 'them'}. ${MORE}`,
    text: `${TEXT_START} We found content of it in the model's answers to ${tasks.length} of these ${taskCount} tasks: ${list}. That the model read it there is very likely, but we did not see it. Do not compare ${one ? 'that score' : 'those scores'} with any other run's, of this model or of another. No published score was changed. Without ${one ? 'it' : 'them'} the average is ${averages}.${more}`,
  }
}

/** The note on a run without any, whose scores stand beside marked ones of gpt-5.6-sol. */
function unmarked(found, text, more = '') {
  return {
    tasks: [],
    short: `${SHORT_START} We found none of its content in these answers, but ${found} it.`,
    card: `${CARD_START} We found none of their content in these answers, but ${found} it. ${MORE}`,
    text: `${TEXT_START} ${text} That gpt-5.6-sol read it there is very likely, but we did not see it.${more}`,
  }
}

const NOVEMBER = ['0353ee0c', '02aa1805', '1d4672c8', 'f2986c1f']

/**
 * The note on exp063: the six marked tasks once more, with our copy of the answer
 * key closed. Its card and pages print an average, which says nothing about the
 * model (docs/astra-preregistration-amendment-17.md, section 5). `found` is what
 * the search of the new answers found, and `tasks` the new answers that are marked
 * too, by the first eight characters of their task. The link leads to the record.
 */
const SIX_MARKED_TASKS =
  'https://github.com/hyeonsangjeon/gdpval-realworks/blob/main/batch-runner/docs/run_records/marked6_readout_20261227.md'

function onceMore(dated, tasks, found) {
  const why = `${dated}we picked these six tasks because earlier answers of gpt-5.6-sol to them held content of the answer key (the rubrics, and quotes from the expert answers), which by our own mistake lay where the model could read it. Here it got them once more with our copy of the key closed.`
  return {
    tasks,
    short: `${dated}the average here says nothing about the model, because of how the six tasks were picked: earlier answers of gpt-5.6-sol to them held content of the answer key. Here it got them once more with our copy of the key closed. Read the scores task by task.`,
    card: `${why} Because of how the tasks were picked, the average above says nothing about the model. Read the scores task by task. ${MORE}`,
    text: `${why} Their average says nothing about the model, because of how the tasks were picked. One solve says little about one task either: on 42 other tasks this model's score moved by up to 14.84 points between two solves, and a larger difference is no measure of the key. ${found} No published score was changed: the new ones stand beside them.`,
    link: { label: 'What was found and how it is read', href: SIX_MARKED_TASKS },
  }
}

/**
 * The note on exp061 and exp062, the two runs that finish gpt-6.2-astra's 220
 * tasks, solved with our copy of the answer key closed. Each prints an average of
 * about 40% of the tasks, and docs/astra62-preregistration-amendment-2.md (section
 * 10) concludes nothing from one of them. `found` is what the search before the
 * judging found, and `tasks` the marked answers. The link leads to that record.
 */
const OTHER_175_TASKS =
  'https://github.com/hyeonsangjeon/gdpval-realworks/blob/main/batch-runner/docs/run_records/astra62_rest175_search_20261229.md'

function half(dated, taskCount, tasks, found) {
  const why = `${dated}this run covers ${taskCount} of the 220 tasks, and two others cover the rest. gpt-6.2-astra worked on these ${taskCount} with our copy of the answer key (the rubrics, and quotes from the expert answers) closed. When gpt-6-astra (exp059) and gpt-5.6-sol (exp042) worked on the same tasks, the key lay within their reach.`
  return {
    tasks,
    short: `${dated}this run covers ${taskCount} of the 220 tasks, and by our rules nothing is concluded from its average alone. gpt-6.2-astra worked with our copy of the answer key closed. When gpt-6-astra (exp059) and gpt-5.6-sol (exp042) worked on the same tasks, the key lay within their reach.`,
    card: `${why} By our rules nothing is concluded from the average of one run alone. ${MORE}`,
    text: `${why} The closed key is more likely to have cost gpt-6.2-astra points than to have helped it. By our rules nothing is concluded from the average of one run alone: the 220 are read together, after one retry round for what Azure or our setup lost. ${found}`,
    link: { label: 'What was searched before the grade, and what was found', href: OTHER_175_TASKS },
  }
}

/**
 * The note on exp064, the one retry round for the tasks that exp060, exp061 and
 * exp062 lost through Azure or the connection to it. It prints an average of 3
 * tasks, which says nothing about the model. What its scores count for stands in
 * docs/astra62-preregistration-amendment-3.md. The link leads to its record.
 */
const THREE_RETRIED_TASKS =
  'https://github.com/hyeonsangjeon/gdpval-realworks/blob/main/batch-runner/docs/run_records/astra62_retry_search_20270101.md'

function retryRound(dated, tasks, found) {
  const why = `${dated}this run holds only the 3 tasks that the three runs over gpt-6.2-astra's 220 tasks (exp060, exp061 and exp062) lost because the connection to Azure broke or Azure was overloaded. The model got them once more, with our copy of the answer key (the rubrics, and quotes from the expert answers) closed. An average of 3 tasks says nothing about the model.`
  return {
    tasks,
    short: `${dated}this run holds only 3 of gpt-6.2-astra's 220 tasks, the ones that were lost through Azure, once more and with our copy of the answer key closed. An average of 3 tasks says nothing about the model. What a task scores here counts among the 220.`,
    card: `${why} ${MORE}`,
    text: `${why} What a task scores here counts among the 220, in place of the lost attempt, and not in the average of the run that lost it. There is no second retry round. ${found}`,
    link: { label: 'What was searched before the grade, and what was found', href: THREE_RETRIED_TASKS },
  }
}

/**
 * The note on exp065, gpt-6.2-astra's 220 tasks: 45 done while the key lay within
 * reach, and 175 with our copy closed. Section 3 of docs/astra62-preregistration-amendment-2.md
 * wants the two averages apart in every text with an average of the 220, and section 6
 * wants `gap` in the same sentence as every gap. `beside` stands on the first page.
 */
const A62_220 =
  'https://github.com/hyeonsangjeon/gdpval-realworks/blob/main/batch-runner/docs/run_records/astra62_220_readout_20270102.md'

function partlyClosed(dated, { first, rest, closed, named }, found) {
  const apart = `Its average is ${first} of the 45 and ${rest} of the 175. The 45 are the harder tasks, so this says nothing about the key.`
  const why = `${dated}gpt-6.2-astra did the first 45 tasks while our copy of the answer key (the rubrics, and quotes from the expert answers) lay within its reach, and the other 175 with the key closed. ${apart} The other models had the key within reach on all 220.`
  return {
    tasks: [],
    closed,
    beside: `gpt-6.2-astra did the first 45 tasks while our copy of the answer key lay within its reach, and the other 175 with the key closed. (One of the 45 was done again with the key closed, and that answer counts.) ${apart} No other model here worked with the key closed. On ${named} of the tasks done with the key closed, the commands of gpt-6.2-astra named the folder where copies of the checklists lay. It was closed. This shows that its commands go there, and not what they looked for.`,
    gap: 'on the 175 tasks after the first 45 only gpt-6.2-astra worked with the answer key closed, which is more likely to have cost it points than to have helped it',
    short: `${dated}gpt-6.2-astra did the first 45 tasks while our copy of the answer key lay within its reach, and the other 175 with the key closed. ${apart} On ${named} tasks its commands named the closed folder with the rubrics. So they go there, but this does not show what they looked for.`,
    card: `${why} On ${named} of the tasks done with the key closed, its commands named the folder where copies of the rubrics lay. It was closed. That shows that its commands go there, and not what they looked for. ${MORE}`,
    text: `${why} That the key was closed is more likely to have cost gpt-6.2-astra points than to have helped it. ${found}`,
    link: { label: 'The record of these 220 tasks', href: A62_220 },
  }
}

const ANSWER_KEY_NOTES = new Map(Object.entries({
  exp035_codex_foundry_full220: unmarked("4 of exp042's hold",
    `We found none of its content in gpt-5.4's answers, but 4 of gpt-5.6-sol's in exp042, on the same 220 tasks, hold it: the ones to tasks ${listed(NOVEMBER)}.`),
  // Its page exists twice: the newer grade replaced an older one with another average.
  exp036_sol_fixed5: marked(5, ['02aa1805'], "89.73 over 3 tasks, not 90.83 over 4 (in the newer of this run's two grades)"),
  exp037_sol_first25: marked(25, ['0353ee0c', '02aa1805', '1d4672c8'], '88.29 over 21 tasks, not 88.55 over 24',
    ' We did not look at the answer to task 0818571f.'),
  exp041_sol_retry10: marked(10, ['f2986c1f'], '88.62 over 9 tasks, not 89.57 over 10'),
  exp042_sol_full220: marked(220, NOVEMBER, '86.34 over 209 tasks, not 86.46 over 213',
    ' For the answer to task 2696757c we cannot tell, and we did not look at the one to task 0818571f.'),
  exp049_sol_ctl20: unmarked("2 of exp051's hold",
    'We found none of its content in these 20 answers. In exp051, the other part of the same test, two answers hold it.'),
  exp051_sol_ctl25: marked(25, ['6dcae3f5', 'a74ead3b'], '74.87 over 22 tasks, not 76.48 over 24'),
  exp059_astra_full220: unmarked("4 of exp042's, which they are compared with, hold",
    `We found none of its content in gpt-6-astra's answers (we did not look at the one to task 0818571f), but 4 of gpt-5.6-sol's in exp042 hold it, the ones to tasks ${listed(NOVEMBER)}.`,
    ' No published score was changed. Without these tasks gpt-6-astra minus gpt-5.6-sol is -1.31 over 198 tasks, not -2.04 over 202.'),
  exp060_a62_head45: unmarked("2 of exp051's, which they are compared with, hold",
    "We found none of its content in gpt-6.2-astra's answers, but 2 of gpt-5.6-sol's in exp051 hold it, the ones to tasks 6dcae3f5 and a74ead3b.",
    ' No published score was changed. Without these tasks gpt-6.2-astra minus gpt-5.6-sol is +0.90 over 41 tasks, not -0.13 over 43. Either way these tasks show no gap between the two.'),
  exp063_sol_marked6: onceMore('Note of 2026-12-27: ', [],
    'We searched the five new answers for content of the key before they were graded, and none holds enough of it to reach the limits in our rules. On four tasks the commands of the model named places where files of ours can lie, by our rules a sign that it had read them for the earlier answers. That is no proof, and neither is the result of the search. One task, f2986c1f, has no answer: the model had opened 52 pictures, and Azure takes at most 50 in one request. Added after the grade: task 02aa1805 asks for a list of real water wells in Illinois. The answer got 90.17, but none of its 30 wells has the ID or the depth of a well that the expert answer lists for the same town. The answer calls its list provisional and asks for every row to be checked, and we think that the model made the wells up. The rubric mostly asks how the workbook and the e-mail are built.'),
  exp061_a62_rest88: half('Note of 2026-12-29: ', 88, [],
    "We searched the 86 answers for content of the key before they were graded, and none holds enough of it to reach the limits in our rules. That proves little, because the search mostly finds copied words. One of them, the guide for veterans (0353ee0c), would be marked by a looser reading of one rule. The average here counts it. On 5 of the 88 tasks the model's commands named the folder where copies of the table with all rubrics lay. It was closed. That shows that commands of this model go there while it works, and not what they looked for. Two tasks have no answer. Azure's content filter stopped one. By our rules that is the model's loss, and it is not solved again. The other was lost to an overload of Azure's and goes into the one retry round. What it scores there counts among the 220, not in the average here."),
  exp062_a62_rest87: half('Note of 2026-12-29: ', 87, [],
    "We searched 83 of the 84 answers for content of the key before they were graded, and none holds enough of it to reach the limits in our rules. That proves little, because the search mostly finds copied words. The one to task 0818571f was not searched: by a rule of ours neither a person nor Claude Code opens the answers to it. Its score counts all the same. One answer, the list of pills (f2986c1f), would be marked by a looser reading of one rule. The average here counts it too. On 4 of the 87 tasks the model's commands named the folder where copies of the table with all rubrics lay. It was closed. That shows that commands of this model go there while it works, and not what they looked for. Three tasks have no answer. Azure's content filter stopped two. By our rules that is the model's loss, and they are not solved again. The third was lost when the connection to Azure broke and goes into the one retry round. What it scores there counts among the 220, not in the average here."),
  exp064_a62_retry: retryRound('Note of 2027-01-01: ', [],
    "We searched the 3 answers for content of the key before they were graded, and none holds enough of it to reach the limits in our rules. That proves little, because the search mostly finds copied words. On 1 of the 3 tasks, the reports on five schools (94925f49), the model's commands named the folder where a copy of the table with all rubrics lay. It was closed. That shows that commands of this model go there while it works, and not what they looked for."),
  exp065_a62_full220: partlyClosed('Note of 2027-01-02: ', { first: '77.94 over 44', rest: '84.86 over 171', closed: 176, named: 10 },
    "One of the 45, be830ca0, was lost when the connection to Azure broke. The model solved it again with the key closed, and that answer counts. So 176 of the 220 tasks were done with the key closed. On 10 of these 176 tasks the model's commands named the folder where copies of the table with all rubrics lay. It was closed. That shows that commands of this model go there while it works, and not what they looked for. We cannot tell whether they also went there on the other 44, when it was open. We searched the answers for content of the key, all but the one to task 0818571f, which we do not open. None holds enough of it to reach the limits in our rules. That proves little, because the search mostly finds copied words. Two of the answers, to 0353ee0c and f2986c1f, would be marked by a looser reading of one rule each. Without them the average is 83.57 over 213 tasks, not 83.44 over 215."),
}))

/**
 * The dated note about the answer key for an experiment: `card` for its card,
 * `short` and `text` for its pages, and `tasks`, the marked answers by the first
 * eight characters of their task. `null` where there is nothing to say.
 *
 * @param {string | null | undefined} experimentId
 */
export function answerKeyNote(experimentId) {
  const note = ANSWER_KEY_NOTES.get(experimentId ?? '')
  return note ? { link: { label: 'The evidence and its limits', href: ANSWER_KEY_RECORD }, ...note } : null
}
