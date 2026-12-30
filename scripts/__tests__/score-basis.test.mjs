import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { answerKeyNote, averageOverAll, foldedPartnerNotes, scoreBasisNote, sharedTaskSetNotes } from '../../src/lib/scoreBasis.js'
import { isComposedPartGradeId } from '../../src/lib/officialExperimentScope.js'

// The Grading Analysis cards print `summary.avg_score_pct`, which averages the
// rows without an error. exp003's 57.30 counts all 220 rows, 23 of them at 0
// because the judge never saw them; exp035's 81.07 counts 142 rows and leaves
// 78 out. On one base the order reverses (52.32 vs 57.30). The cards now say
// how each score was counted, and which cards grade the same tasks but count
// different ones.

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

const row = (task_id, over = {}) => ({ task_id, error: null, reached_judge: true, ...over })

test('a score over every row says so, with the rows the judge never saw', () => {
  const tasks = [
    row('a'),
    row('b'),
    row('c', { reached_judge: false }),
    row('d', { reached_judge: false }),
  ]
  const note = scoreBasisNote({ summary: { avg_score_pct: 40, graded_tasks: 4, total_tasks: 4 }, tasks })
  assert.equal(note, 'Average over all 4 tasks. No judge saw an answer to 2 of the 4: they count as 0.')
})

test('a score over the scored rows only says how many were left out', () => {
  const tasks = [row('a'), row('b'), row('c', { error: 'no_deliverable' })]
  assert.equal(
    scoreBasisNote({ summary: { avg_score_pct: 90, graded_tasks: 2, total_tasks: 3 }, tasks }),
    'Average over 2 of the 3 tasks. The other one has no score and is left out.',
  )
})

test('both clauses together, and a summary-only row still gets the count', () => {
  const tasks = [row('a'), row('b', { reached_judge: false }), row('c', { error: 'grading_error' })]
  assert.equal(
    scoreBasisNote({ summary: { avg_score_pct: 50, graded_tasks: 2, total_tasks: 3 }, tasks }),
    'Average over 2 of the 3 tasks. The other one has no score and is left out. No judge saw an answer to 1 of the 2: it counts as 0.',
  )
  assert.equal(
    scoreBasisNote({ summary: { avg_score_pct: 50, graded_tasks: 2, total_tasks: 3 } }),
    'Average over 2 of the 3 tasks. The other one has no score and is left out.',
  )
})

test('the average over every task is the published one where a grade publishes it', () => {
  const index = JSON.parse(readFileSync(join(ROOT, 'public', 'generated', 'grades-index.json'), 'utf8'))
  const composed = index.filter((g) => g.composite?.with_retry?.avg_score_pct_fixed_denominator != null)
  assert.ok(composed.length >= 2)
  for (const g of composed) assert.equal(averageOverAll(g).toFixed(2), g.composite.with_retry.avg_score_pct_fixed_denominator.toFixed(2), g.id)
  assert.equal(averageOverAll(index.find((g) => g.experiment_id === 'exp035_codex_foundry_full220')).toFixed(2), '52.32')
  // Every task counts already, or the rows are missing: nothing to add.
  assert.equal(averageOverAll({ summary: { avg_score_pct: 40, graded_tasks: 2, total_tasks: 2 }, tasks: [] }), null)
  assert.equal(averageOverAll({ summary: { avg_score_pct: 40, graded_tasks: 2, total_tasks: 3 }, tasks: [row('a')] }), null)
})

test('no score, no note', () => {
  assert.equal(scoreBasisNote({ summary: { avg_score_pct: null, graded_tasks: 0, total_tasks: 5 } }), null)
  assert.equal(scoreBasisNote({ summary: { avg_score_pct: 10, graded_tasks: 0, total_tasks: 0 } }), null)
  assert.equal(scoreBasisNote({}), null)
})

test('cards over the same tasks that count different ones are marked; others are not', () => {
  const five = ['t1', 't2', 't3', 't4', 't5']
  const dropping = (id, dropped) => ({
    id,
    tasks: five.map((t) => row(t, t === dropped ? { error: 'no_deliverable' } : {})),
  })
  const grades = [
    dropping('exp036', 't5'),
    dropping('exp043', 't1'),
    dropping('exp044', 't1'),
    { id: 'exp003', tasks: ['x', 'y'].map((t) => row(t)) },
    { id: 'exp003-twin', tasks: ['y', 'x'].map((t) => row(t)) },
    { id: 'summary-only' },
  ]
  const notes = sharedTaskSetNotes(grades)
  assert.deepEqual([...notes.keys()].sort(), ['exp036', 'exp043', 'exp044'])
  assert.equal(
    notes.get('exp043'),
    'Same 5 tasks as 2 other cards here, but they do not all count the same ones: compare task by task, not as a ranking.',
  )
})

test('beside a marked answer the cards say which tasks to leave out', () => {
  const grades = JSON.parse(readFileSync(join(ROOT, 'public', 'generated', 'grades-index.json'), 'utf8'))
  const visible = grades.filter((g) => !isComposedPartGradeId(g.id))
  const notes = sharedTaskSetNotes(visible)
  const five = ' Leave out 02aa1805: exp036\'s answer to it holds content of the answer key.'
  const all = ' Leave out 0353ee0c, 02aa1805, 1d4672c8 and f2986c1f: exp042\'s answers to them hold content of the answer key.'
  // Said once, although exp036 has two cards, and on no card whose tasks no marked run shares.
  for (const { id, experiment_id: run } of visible.filter((g) => notes.has(g.id))) {
    const size = Number(notes.get(id).match(/^Same (\d+) tasks/)[1])
    assert.equal(notes.get(id).split('not as a ranking.')[1], { 5: five, 220: all }[size] ?? '', run)
  }
  const runs = new Set(visible.filter((g) => notes.has(g.id)).map((g) => g.experiment_id.split('_')[0]))
  for (const run of ['exp003', 'exp035', 'exp036', 'exp042', 'exp043', 'exp044', 'exp045', 'exp046', 'exp047', 'exp059']) assert.ok(runs.has(run), run)
})

test('a card whose partner is folded into a composed card names it', () => {
  const card = (id, tasks, over = {}) => ({
    id, experiment_id: `${id}_x`, inference_model: 'model-a', tasks: tasks.map((t) => row(t)), ...over,
  })
  const part = card('exp048', ['t1', 't2'])
  const owner = card('exp059', ['t1', 't2', 't3'], { composite: { parts: [{ grade_id: 'exp048' }, { grade_id: 'gone' }] } })
  const control = card('exp049', ['t2', 't1'], { inference_model: 'model-b' })
  const other = card('exp051', ['t1', 't3'])
  assert.deepEqual([...foldedPartnerNotes([owner, control, other], [part, owner, control, other])], [
    ['exp049', "Same 2 tasks as model-a's exp048, now part of that model's 3-task card. Compare task by task, not the two averages."],
  ])
  // A card over the tasks of two folded runs names both; a third run that overlaps them is no partner of it.
  const wide = card('exp059', ['t1', 't2', 't3', 't4'], {
    composite: { parts: [{ grade_id: 'exp048' }, { grade_id: 'exp050' }, { grade_id: 'exp056' }] },
  })
  const both = card('exp060', ['t3', 't1', 't2'], { inference_model: 'model-c' })
  const folded = [part, card('exp050', ['t3']), card('exp056', ['t1', 't4'])]
  assert.deepEqual([...foldedPartnerNotes([wide, both, other], [...folded, wide, both, other])], [
    ['exp060', "Same 3 tasks as model-a's exp048 and exp050, now part of that model's 4-task card. Compare task by task, not the two averages."],
  ])
  // With the folded card on screen (`?debug=1`) the reader sees the partner itself.
  assert.equal(foldedPartnerNotes([part, owner, control], [part, owner, control]).size, 0)
})

test('on the published cards, exp049, exp051 and exp060 name the runs on the same tasks', () => {
  const grades = JSON.parse(readFileSync(join(ROOT, 'public', 'generated', 'grades-index.json'), 'utf8'))
  const visible = grades.filter((g) => !isComposedPartGradeId(g.id))
  const notes = new Map([...foldedPartnerNotes(visible, grades)].map(([id, note]) => [id.split('__')[0], note]))
  const end = "now part of that model's 220-task card. Compare task by task, not the two averages."
  assert.equal(notes.get('exp049_sol_ctl20'), `Same 20 tasks as gpt-6-astra's exp048, ${end}`)
  assert.equal(notes.get('exp051_sol_ctl25'), `Same 25 tasks as gpt-6-astra's exp050, ${end}`)
  assert.equal(notes.get('exp060_a62_head45'), `Same 45 tasks as gpt-6-astra's exp048 and exp050, ${end}`)
})

// ── the answer key (batch-runner/docs/run_records/answer_key_on_runner_20261225.md) ──

const RECORD = 'batch-runner/docs/run_records/answer_key_on_runner_20261225.md'
const SOL = ['exp036_sol_fixed5', 'exp037_sol_first25', 'exp041_sol_retry10', 'exp042_sol_full220', 'exp051_sol_ctl25']
/** Task and run of every marked answer, from the table of the record's section 3. */
const marked = () => [...readFileSync(join(ROOT, RECORD), 'utf8').split('## 3. The seven answers')[1].split('## 4.')[0]
  .matchAll(/^\| ([0-9a-f]{8}), [^|]+\| (exp\d+) \|/gm)].map(([, task, run]) => ({ task, run }))
/** What every card and every page says first: the mistake was ours, and nothing told the model not to read the key. */
const CARD_START = 'Note of 2026-12-25: by our own mistake the rubrics and quotes from the expert answers lay where the model could read them, and nothing told it not to.'
const TEXT_START = 'Note of 2026-12-25: by a mistake in our own setup, the answer key (the rubrics that answers are marked by, and quotes from the expert answers that OpenAI published) lay on the machine that the model worked on. Its commands could read it, and nothing told it not to.'
const twoDecimals = (value) => (Math.round(value * 100 + 1e-7) / 100).toFixed(2)
/** The tasks with a score of one run, from its published grade: [task, score]. */
function scored(experiment) {
  const folder = join(ROOT, 'data', 'grades')
  if (experiment === 'exp042_sol_full220') {
    const readout = join(ROOT, 'batch-runner/docs/run_records/sol220_readout_20261128/with_retry.json')
    return JSON.parse(readFileSync(readout, 'utf8')).tasks.filter((t) => t.cause === 'judged').map((t) => [t.task_id.slice(0, 8), t.pct])
  }
  // exp036 has an older grade file, which the current one replaced.
  const [file, ...more] = readdirSync(folder).filter((name) => name.startsWith(`${experiment}__`) && name.endsWith('__v2.2.json')
    && !name.includes('src_814d56797e9fc3dc'))
  assert.equal(more.length, 0, experiment)
  return JSON.parse(readFileSync(join(folder, file), 'utf8')).tasks.filter((t) => !t.error).map((t) => [t.task_id.slice(0, 8), t.pct])
}
const average = (rows) => twoDecimals(rows.reduce((sum, [, pct]) => sum + pct, 0) / rows.length)

test('the note about the answer key names the marked answers and gives the average without them', () => {
  assert.deepEqual(marked().map(({ task, run }) => `${run} ${task}`), [
    'exp036 02aa1805', 'exp037 02aa1805', 'exp037 1d4672c8', 'exp037 0353ee0c', 'exp041 f2986c1f', 'exp051 a74ead3b',
    'exp051 6dcae3f5',
  ])
  const sizes = { exp036: 5, exp037: 25, exp041: 10, exp042: 220, exp051: 25 }
  for (const experiment of SOL) {
    const runs = experiment.startsWith('exp042') ? ['exp037', 'exp039', 'exp040', 'exp041'] : [experiment.slice(0, 6)]
    const found = marked().filter(({ run }) => runs.includes(run)).map(({ task }) => task).sort()
    const { card, text, tasks, link } = answerKeyNote(experiment)
    assert.deepEqual(tasks.toSorted(), found, experiment)
    assert.ok(card.startsWith(CARD_START), card)
    assert.ok(text.startsWith(TEXT_START), text)
    // The card stands under the average, which still counts them.
    assert.match(card, /told it not to\. The model's answers? to tasks? .+ holds? content of them\. Do not compare (?:its score\. The average above still counts it|their scores\. The average above still counts them)\. The grade's page says more\.$/)
    const named = (words) => [...words.matchAll(/\b(?=[0-9a-f]*[a-f])[0-9a-f]{8}\b/g)].map(([task]) => task).sort()
    assert.deepEqual(named(card), found, experiment)
    // It counts tasks and not answers: a task can end without one.
    assert.ok(text.includes(`We found content of it in the model's answers to ${found.length} of these ${sizes[experiment.slice(0, 6)]} tasks: `), text)
    assert.ok(text.includes('That the model read it there is very likely, but we did not see it.'), text)
    // Which answers the search leaves open: section 5 of the record, and 0818571f where the run has a score for it.
    const all = scored(experiment)
    const unseen = [...(experiment.startsWith('exp042') ? ['2696757c'] : []), ...(all.some(([task]) => task === '0818571f') ? ['0818571f'] : [])]
    assert.deepEqual(named(text.replace(/2696757c|0818571f/g, '')), found, experiment)
    for (const task of ['2696757c', '0818571f']) assert.equal(text.split('the average is')[1].includes(`to task ${task}`), unseen.includes(task), `${experiment} ${task}`)
    const left = all.filter(([task]) => !found.includes(task))
    assert.equal(all.length - left.length, found.length, `${experiment}: a marked answer without a score`)
    assert.ok(text.includes(`the average is ${average(left)} over ${left.length} tasks, not ${average(all)} over ${all.length}`), text)
    assert.ok(text.includes("with any other run's, of this model or of another. No published score was changed."), text)
    assert.equal(link.href.split('/blob/main/')[1], RECORD, experiment)
  }
})

test('beside a marked answer the note gives the comparison without it, as the record has it', () => {
  const record = readFileSync(join(ROOT, RECORD), 'utf8')
  const row = (start) => record.split('\n').find((line) => line.startsWith(`| ${start}`)).split('|').map((cell) => cell.trim()).slice(2, 4)
  for (const [experiment, start] of [
    ['exp059_astra_full220', 'exp059: gpt-6-astra minus gpt-5.6-sol'], ['exp060_a62_head45', 'exp060: gpt-6.2-astra minus gpt-5.6-sol'],
  ]) {
    const [published, without] = row(start).map((cell) => cell.match(/^([-+][\d.]+) \((\d+) tasks\)$/).slice(1))
    const { text } = answerKeyNote(experiment)
    assert.ok(text.includes(`minus gpt-5.6-sol is ${without[0]} over ${without[1]} tasks, not ${published[0]} over ${published[1]}.`), text)
    assert.ok(text.includes('We found none of its content in gpt-6'))
  }
  assert.ok(answerKeyNote('exp060_a62_head45').text.endsWith('Either way these tasks show no gap between the two.'))
  const unmarked = ['exp035_codex_foundry_full220', 'exp049_sol_ctl20', 'exp059_astra_full220', 'exp060_a62_head45']
  for (const experiment of unmarked) {
    const { card, text, tasks, link } = answerKeyNote(experiment)
    assert.equal(link.href.split('/blob/main/')[1], RECORD, experiment)
    assert.deepEqual(tasks, [])
    assert.ok(card.startsWith(`${CARD_START} We found none of their content in these answers, but `), card)
    assert.ok(text.startsWith(TEXT_START), text)
    assert.ok(text.includes('That gpt-5.6-sol read it there is very likely, but we did not see it.'), text)
  }
  assert.ok(answerKeyNote('exp060_a62_head45').text.includes("2 of gpt-5.6-sol's in exp051 hold it, the ones to tasks 6dcae3f5 and a74ead3b."))
  // Nothing was found in exp049, and its page says so, because exp051 is the other half of the same test.
  assert.match(answerKeyNote('exp049_sol_ctl20').text, /We found none of its content in these 20 answers\. In exp051/)
  // exp035 has the same 220 tasks as exp042, whose four marked answers it names.
  assert.match(answerKeyNote('exp035_codex_foundry_full220').text, /none of its content in gpt-5\.4's answers.+ 0353ee0c, 02aa1805, 1d4672c8 and f2986c1f\./)
  // The GitHub Copilot runs could not read the key, and gpt-6-astra's own runs are folded into exp059.
  for (const other of ['exp043_ghcp_fixed5', 'exp048_astra_head20', 'toString', '', null, undefined]) assert.equal(answerKeyNote(other), null)
  // The record's section 7 lists the runs with a note, and it lists these.
  const listed = record.replace(/\s+/g, ' ').match(/The dashboard pages of (.+?) carry a dated note\./)[1].match(/exp\d+/g)
  assert.deepEqual(listed, [...SOL, ...unmarked].map((id) => id.slice(0, 6)).sort())
})

test('the note on the six marked tasks once more says what its record says', () => {
  const { card, text, tasks, link } = answerKeyNote('exp063_sol_marked6')
  const path = link.href.split('/blob/main/')[1]
  const record = readFileSync(join(ROOT, path), 'utf8')
  assert.equal(path, 'batch-runner/docs/run_records/marked6_readout_20261227.md')
  const rows = [...record.split('| Task | What the rules say | Marked? |')[1].split('\n\n')[0].matchAll(/^\| ([0-9a-f]{8}) \| .+ \| (.+?) \|$/gm)]
    .map(([, task, result]) => ({ task, result }))
  // The six are the tasks of the seven marked answers.
  assert.deepEqual(rows.map(({ task }) => task).sort(), [...new Set(marked().map(({ task }) => task))].sort())
  assert.deepEqual(tasks, rows.filter(({ result }) => result === 'yes').map(({ task }) => task))
  assert.deepEqual(rows.filter(({ result }) => result === 'no answer').map(({ task }) => task), ['f2986c1f'])
  assert.equal(rows.filter(({ result }) => result === 'no').length, 5)
  const flat = record.replace(/\s+/g, ' ')
  assert.ok(flat.includes('none holds enough content of the key to reach the limits in our rules.'))
  assert.match(text, / We searched the five new answers for content of the key before they were graded, and none holds enough of it to reach the limits in our rules\. /)
  // The finding that points the other way stands beside it, as in the record.
  const [, tasksWithPlaces] = flat.match(/\*\*Downloads above 0, on (\w+) tasks:\*\*/)
  assert.ok(text.includes(`On ${tasksWithPlaces} tasks the commands of the model named places where files of ours can lie, by our rules a sign that it had read them for the earlier answers. That is no proof, and neither is the result of the search.`), text)
  const [, opened, most] = flat.match(/the model opened (\d+) pictures, and Azure, the cloud that runs it, takes at most (\d+) in one request/)
  assert.ok(text.includes(`One task, f2986c1f, has no answer: the model had opened ${opened} pictures, and Azure takes at most ${most} in one request.`), text)
  // A high score for data that the model probably made up needs a word where the score is shown.
  const [, score, wells] = flat.match(/\*\*02aa1805: ([\d.]+) does not mean that the wells are real\.\*\* We think that the model made them up, and none of the (\d+) has the ID or the depth of a well that the official answer lists for the same town/)
  assert.ok(text.includes(`Added after the grade: task 02aa1805 asks for a list of real water wells in Illinois. The answer got ${score}, but none of its ${wells} wells has the ID or the depth of a well that the expert answer lists for the same town. The answer calls its list provisional and asks for every row to be checked, and we think that the model made the wells up. The rubric mostly asks how the workbook and the e-mail are built.`), text)
  // How far one score moves between two solves is amendment 17's figure, and so is what a larger difference means.
  const rules = readFileSync(join(ROOT, 'docs/astra-preregistration-amendment-17.md'), 'utf8').replace(/\s+/g, ' ')
  const [moves] = rules.match(/on \d+ other tasks this model's score moved by up to [\d.]+ points between two solves/i)
  assert.ok(text.toLowerCase().includes(`${moves.toLowerCase()}, and a larger difference is no measure of the key.`), text)
  assert.match(rules, /and a larger one we do not call an effect of the key either\./)
  // The card and the pages print an average of these tasks. Amendment 17 wants it said that it says nothing.
  assert.match(card, /Because of how the tasks were picked, the average above says nothing about the model\. Read the scores task by task\. The grade's page says more\.$/)
  assert.match(text, /Their average says nothing about the model, because of how the tasks were picked\./)
  assert.match(text, /No published score was changed: the new ones stand beside them\.$/)
  for (const words of [card, text]) {
    assert.ok(words.startsWith('Note of 2026-12-27: we picked these six tasks because earlier answers of gpt-5.6-sol to them held content of the answer key'), words)
    assert.ok(words.includes(', which by our own mistake lay where the model could read it. Here it got them once more with our copy of the key closed. '), words)
  }
})

test('the note on a run that is one half of 175 tasks says what its record says', () => {
  const { card, text, tasks, link } = answerKeyNote('exp061_a62_rest88')
  const path = link.href.split('/blob/main/')[1]
  assert.equal(path, 'batch-runner/docs/run_records/astra62_rest175_search_20261229.md')
  const flat = readFileSync(join(ROOT, path), 'utf8').replace(/\s+/g, ' ')
  const start = 'Note of 2026-12-29: this run covers 88 of the 220 tasks, and two others cover the rest. gpt-6.2-astra worked on these 88 with our copy of the answer key (the rubrics, and quotes from the expert answers) closed. When gpt-6-astra (exp059) and gpt-5.6-sol (exp042) worked on the same tasks, the key lay within their reach.'
  const alone = 'By our rules nothing is concluded from the average of one run alone'
  assert.equal(card, `${start} ${alone}. The grade's page says more.`)
  assert.ok(text.startsWith(`${start} The closed key is more likely to have cost gpt-6.2-astra points than to have helped it. ${alone}: the 220 are read together`), text)
  const rules = readFileSync(join(ROOT, 'docs/astra62-preregistration-amendment-2.md'), 'utf8').replace(/\s+/g, ' ')
  assert.ok(rules.includes('**Each run is about 40% of the tasks, and nothing is concluded from one of them.**'))
  assert.ok(rules.includes('only gpt-6.2-astra worked with the key closed'))
  assert.ok(rules.includes('more likely to have cost it points than to have helped it'))
  // What was found, and what points the other way.
  assert.deepEqual(tasks, [])
  const [, answers] = flat.match(/(\d+) of the 88 tasks have an answer/)
  assert.ok(flat.includes('**No new answer is marked: none holds enough content of the key to reach the limits in our rules.**'))
  assert.ok(text.includes(`We searched the ${answers} answers for content of the key before they were graded, and none holds enough of it to reach the limits in our rules. That proves little`), text)
  assert.ok(flat.includes('a guide for veterans (0353ee0c), would be marked by a looser reading of one rule**'))
  assert.ok(text.includes('One of them, the guide for veterans (0353ee0c), would be marked by a looser reading of one rule. The average here counts it.'), text)
  const [, named] = flat.match(/\*\*On (\d+) of the 88 tasks the model's commands named the folder where copies of the table with all checklists lay\.\*\* It was closed\./)
  assert.ok(text.includes(`On ${named} of the 88 tasks the model's commands named the folder where copies of the table with all rubrics lay. It was closed.`), text)
  assert.ok(text.includes("Two tasks have no answer. Azure's content filter stopped one. By our rules that is the model's loss, and it is not solved again. The other was lost to an overload of Azure's and goes into the one retry round."), text)
})

test('the note on the other half says what its part of the record says', () => {
  const { card, text, tasks, link } = answerKeyNote('exp062_a62_rest87')
  const first = answerKeyNote('exp061_a62_rest88')
  assert.deepEqual(link, first.link)
  // The same words for both halves, but for the number of tasks and what was found.
  assert.equal(card, first.card.replace('this run covers 88 of', 'this run covers 87 of').replace('worked on these 88 with', 'worked on these 87 with'))
  assert.ok(text.startsWith(card.split(' By our rules')[0]), text)
  assert.deepEqual(tasks, [])
  const flat = readFileSync(join(ROOT, link.href.split('/blob/main/')[1]), 'utf8').replace(/\s+/g, ' ')
  const [, answers, searched] = flat.match(/(\d+) of the 87 tasks have an answer, and (\d+) of them were searched\. The one to 0818571f was left out/)
  assert.ok(text.includes(`We searched ${searched} of the ${answers} answers for content of the key before they were graded, and none holds enough of it to reach the limits in our rules. That proves little, because the search mostly finds copied words. The one to task 0818571f was not searched: by a rule of ours neither a person nor Claude Code opens the answers to it. Its score counts all the same. One answer, the list`), text)
  assert.ok(flat.includes('a list of pills from a photo (f2986c1f), would be marked by a looser reading of one rule**'))
  assert.ok(text.includes('One answer, the list of pills (f2986c1f), would be marked by a looser reading of one rule. The average here counts it too.'), text)
  const [, named] = flat.match(/\*\*On (\d+) of the 87 tasks the model's commands named the folder where copies of the table with all checklists lay\.\*\* It was closed\./)
  assert.ok(text.includes(`On ${named} of the 87 tasks the model's commands named the folder where copies of the table with all rubrics lay. It was closed. That shows that commands of this model go there while it works, and not what they looked for. Three tasks`), text)
  assert.ok(flat.includes("**Three tasks have no answer.** Two were stopped by Azure's content filter"))
  assert.ok(text.includes("Three tasks have no answer. Azure's content filter stopped two. By our rules that is the model's loss, and they are not solved again. The third was lost when the connection to Azure broke and goes into the one retry round. What it scores there counts among the 220, not in the average here."), text)
})

test('what a page says at first about the answer key is short, and says nothing that the whole note does not say', () => {
  const ids = [...SOL, 'exp059_astra_full220', 'exp063_sol_marked6', 'exp061_a62_rest88', 'exp062_a62_rest87']
  for (const id of ids) {
    const { short, text, tasks } = answerKeyNote(id)
    assert.ok(short.length <= 420 && short.length < text.length * 0.7, `${id}: ${short.length} of ${text.length} characters`)
    assert.equal(short.slice(0, 20), text.slice(0, 20), id)
    // The marked answers, and what the average is without them, are what changes how the number is read.
    for (const task of tasks) assert.ok(short.includes(task), `${id}: ${task}`)
    for (const [figure] of short.matchAll(/\d+\.\d+(?= over|\.$)/g)) assert.ok(text.includes(figure), `${id}: ${figure}`)
    if (tasks.length) assert.match(short, /Do not compare .+ Without .+ the average is \d+\.\d+/, id)
  }
  assert.match(answerKeyNote('exp063_sol_marked6').short, /the average here says nothing about the model/)
  assert.match(answerKeyNote('exp061_a62_rest88').short, /nothing is concluded from its average alone/)
})

test('the cards, the grade page and the experiment page print the note about the answer key', () => {
  const source = (...path) => readFileSync(join(ROOT, 'src', ...path), 'utf8')
  const card = source('components', 'dashboard', 'GradingAnalysisView.tsx')
  // Not on a replaced grade: exp036's older one has no score for the marked answer.
  assert.match(card, /isSupersededGrade\(grade\) \? null : answerKeyNote\(grade\.experiment_id\)/)
  assert.match(card, /data-testid="grade-card-answer-key">\{answerKey\.card\}/)
  // By the id alone and at the top, so it stands on a composed entry's pages too, whatever else loads.
  assert.match(source('pages', 'GradeDetail.tsx'), /<AnswerKeyNote experimentId=\{grade\.experiment_id\}/)
  assert.match(source('components', 'run', 'Run.tsx'), /<AnswerKeyNote experimentId=\{[a-z.]*experiment_id\}/)
  // The short note at first, and the whole one with a click.
  assert.match(source('components', 'AnswerKeyNote.tsx'), /aria-expanded=\{whole\}/)
  assert.match(source('components', 'AnswerKeyNote.tsx'), /whole \? note\.text : note\.short/)
  for (const table of [['components', 'grade', 'TaskTable.tsx'], ['components', 'run', 'RunTasks.tsx']]) assert.match(source(...table), /<AnswerKeyMark experimentId=/)
})

test('the Grading Analysis cards print the notes', () => {
  const view = readFileSync(join(ROOT, 'src', 'components', 'dashboard', 'GradingAnalysisView.tsx'), 'utf8')
  assert.match(view, /scoreBasisNote\(grade\)/)
  assert.match(view, /sharedTaskSetNotes\(grades\)/)
  assert.match(view, /foldedPartnerNotes\(grades, allGrades\)/)
  assert.match(view, /data-testid="grade-card-score-basis"/)
  assert.match(view, /data-testid="grade-card-subset-note"/)
})

test('this test runs in the deploy gate', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
  assert.match(pkg.scripts['test:aggregate:prepared'], /score-basis\.test\.mjs/)
})
