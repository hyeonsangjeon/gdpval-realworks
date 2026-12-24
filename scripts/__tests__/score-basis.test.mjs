import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { foldedPartnerNotes, scoreBasisNote, sharedTaskSetNotes } from '../../src/lib/scoreBasis.js'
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
  assert.equal(note, 'Average over all 4 tasks; 2 the judge never saw counted as 0.')
})

test('a score over the scored rows only says how many were left out', () => {
  const tasks = [row('a'), row('b'), row('c', { error: 'no_deliverable' })]
  assert.equal(
    scoreBasisNote({ summary: { avg_score_pct: 90, graded_tasks: 2, total_tasks: 3 }, tasks }),
    'Average over 2 of 3 tasks; 1 with no scored result left out.',
  )
})

test('both clauses together, and a summary-only row still gets the count', () => {
  const tasks = [row('a'), row('b', { reached_judge: false }), row('c', { error: 'grading_error' })]
  assert.equal(
    scoreBasisNote({ summary: { avg_score_pct: 50, graded_tasks: 2, total_tasks: 3 }, tasks }),
    'Average over 2 of 3 tasks; 1 with no scored result left out; 1 the judge never saw counted as 0.',
  )
  assert.equal(
    scoreBasisNote({ summary: { avg_score_pct: 50, graded_tasks: 2, total_tasks: 3 } }),
    'Average over 2 of 3 tasks; 1 with no scored result left out.',
  )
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
