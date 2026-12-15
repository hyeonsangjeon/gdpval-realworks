// Tests of scripts/check-grading-analysis.mjs, the warn-only Grading Analysis
// check. They run in grading-analysis-check.yml, not in the deploy gate: the
// owner decided on 2026-12-15 that this check may warn but never stop a deploy.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import {
  checkEvidence,
  checkIndex,
  checkSubfolders,
  checkTopLevelFiles,
  hideRulesOf,
  renderSummary,
} from '../check-grading-analysis.mjs'
import {
  derivedSourceFor,
  experimentGradeFor,
  hiddenGradeReason,
  isHiddenGrade,
  successorGradeFor,
} from '../../src/lib/officialFilter.ts'

const OFFICIAL_EXP003 =
  'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_6-sol__regrade_exp003_v2_sol_max_score_excluded__cfg_71c325eee0e48c13__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_9c639f506b8dfd5c0bb8675cb1e0c2a938a3905f__src_595c7254caf8fbd7__v2.2'
const RETIRED_EXP003 =
  'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_6-sol__regrade_exp003_v2_sol_max_score_excluded__cfg_71c325eee0e48c13__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_9c639f506b8dfd5c0bb8675cb1e0c2a938a3905f__src_1c967673eb8081a6__v2.2'
const EXP003 = 'exp003_GPT52Chat_baseline_runner_exec'

const grade = (id, extra = {}) => ({ id, experiment_id: id.split('__')[0], label: id.split('__')[0], ...extra })

test('the rule list agrees with isHiddenGrade on every kind of entry', () => {
  const entries = [
    grade('dummy_gpt5_baseline', { is_dummy: true, grade_status: 'legacy_dummy' }),
    grade('exp998_smoke_baseline_sample__judge_gpt-5_4__rubric_v2_tools'),
    grade('exp028_canary__judge_x'),
    grade(RETIRED_EXP003),
    grade('exp037_sol_first25__judge_gpt-5_6-sol__exp037_v2_sol_max__cfg_762dc4040b4b5ba8__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a996421bd618fbc3ccb200b9486423c6be91de4f__src_87edec6c804a433a__v2.2'),
    grade('exp050_x__judge_y', { coverage: { is_partial_corpus: true } }),
    grade(`${EXP003}__gpt-5_4-mini__11e7900__v1`),
    grade(OFFICIAL_EXP003),
    grade('exp050_x__judge_y__complete'),
  ]
  for (const g of entries) {
    assert.equal(hideRulesOf(g).length > 0, isHiddenGrade(g), g.id)
  }
  const { warnings } = checkIndex(entries)
  assert.deepEqual(warnings.filter((w) => w.check === 'A'), [])
})

test('the exp003 comparator retired on 2026-12-15 is hidden as superseded', () => {
  assert.deepEqual(hideRulesOf(grade(RETIRED_EXP003)), ['superseded'])
  assert.deepEqual(hideRulesOf(grade(OFFICIAL_EXP003)), [])
})

test('two visible cards with one label are a warning', () => {
  const { warnings } = checkIndex([
    grade('exp050_x__judge_a', { label: 'Same title' }),
    grade('exp051_y__judge_b', { label: 'Same title' }),
  ])
  assert.equal(warnings.length, 1)
  assert.equal(warnings[0].check, 'B')
  assert.match(warnings[0].message, /share the label "Same title"/)
})

test('two visible cards for one experiment are a warning, a retired one is not', () => {
  const twoVisible = checkIndex([
    grade('exp050_x__judge_a', { label: 'A' }),
    grade('exp050_x__judge_b', { label: 'B' }),
  ])
  const b = twoVisible.warnings.filter((w) => w.check === 'B')
  assert.equal(b.length, 1)
  assert.match(b[0].message, /share the experiment "exp050_x"/)

  const oneRetired = checkIndex([grade(OFFICIAL_EXP003), grade(RETIRED_EXP003)])
  assert.deepEqual(oneRetired.warnings.filter((w) => w.check === 'B'), [])
})

test('the experiment page reads the visible grade, wherever it sits in file order', () => {
  // A hidden grade first in file order used to be what the page read (F).
  assert.deepEqual(checkIndex([grade(RETIRED_EXP003), grade(OFFICIAL_EXP003)]).warnings, [])
  assert.deepEqual(checkIndex([grade(OFFICIAL_EXP003), grade(RETIRED_EXP003)]).warnings, [])
  // Two visible grades for one experiment: the page can read only one of them.
  const { warnings } = checkIndex([
    grade('exp050_x__judge_a', { label: 'A' }),
    grade('exp050_x__judge_b', { label: 'B' }),
  ])
  assert.deepEqual(warnings.map((w) => w.check), ['B', 'F'])
  assert.match(warnings[1].message, /reads exp050_x__judge_a, not the card the tab shows, exp050_x__judge_b/)
})

test('experimentGradeFor prefers a visible grade and falls back to the first hidden one', () => {
  const hiddenFirst = [grade(RETIRED_EXP003), grade('exp999_smoke__a'), grade(OFFICIAL_EXP003)]
  assert.equal(experimentGradeFor(hiddenFirst, EXP003)?.id, OFFICIAL_EXP003)
  // Every grade of the experiment hidden: the first one in file order, as before.
  assert.equal(experimentGradeFor([grade(RETIRED_EXP003)], EXP003)?.id, RETIRED_EXP003)
  // Exact experiment id, never a prefix.
  assert.equal(experimentGradeFor(hiddenFirst, 'exp003'), undefined)
  assert.equal(experimentGradeFor(hiddenFirst, undefined), undefined)
  assert.equal(experimentGradeFor([], EXP003), undefined)
})

test('the grade page names the rule that hides a grade, and only for hidden grades', () => {
  const V1 = `${EXP003}__gpt-5_4-hybrid__11e7900__v1`
  const entries = [
    grade('dummy_gpt5_baseline', { is_dummy: true, grade_status: 'legacy_dummy' }),
    grade('exp998_smoke_baseline_sample__judge_gpt-5_4__rubric_v2_tools'),
    grade(RETIRED_EXP003),
    grade('exp037_sol_first25__judge_gpt-5_6-sol__exp037_v2_sol_max__cfg_762dc4040b4b5ba8__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a996421bd618fbc3ccb200b9486423c6be91de4f__src_87edec6c804a433a__v2.2'),
    grade('exp050_x__judge_y', { coverage: { grade_tasks: 3, corpus_tasks: 220, is_partial_corpus: true } }),
    grade(V1),
    grade(`${V1}__v2sm`),
    grade(OFFICIAL_EXP003),
    grade('exp050_x__judge_y__complete'),
  ]
  assert.deepEqual(entries.map(hiddenGradeReason), [
    'demo', 'smoke', 'superseded', 'composed_part', 'partial', 'legacy', 'derived', null, null,
  ])
  for (const g of entries) assert.equal(hiddenGradeReason(g) !== null, isHiddenGrade(g), g.id)
})

test('a superseded grade links its visible successor; a derived one its source', () => {
  const V1 = `${EXP003}__gpt-5_4-hybrid__11e7900__v1`
  const entries = [grade(RETIRED_EXP003), grade(OFFICIAL_EXP003), grade(V1), grade(`${V1}__v2sm`)]
  assert.equal(successorGradeFor(entries[0], entries)?.id, OFFICIAL_EXP003)
  // Only a visible grade can be the successor, and a grade is not its own.
  assert.equal(successorGradeFor(entries[0], [entries[0]]), undefined)
  assert.equal(successorGradeFor(entries[1], entries), undefined)
  // No `__src_` part, no same-run successor.
  assert.equal(successorGradeFor(entries[2], entries), undefined)
  assert.equal(derivedSourceFor(entries[3], entries)?.id, V1)
  assert.equal(derivedSourceFor(entries[2], entries), undefined)
})

test('analyses and ledgers must belong to a grade, by stem or by the sha256 fallback', () => {
  const longJson = `${'x'.repeat(250)}.json`
  const digest = createHash('sha256').update(longJson, 'utf8').digest('hex')
  const files = [
    'a.json', 'a.analysis.md', 'a.cost_ledger.jsonl',
    longJson, `grade__${digest}.analysis.md`,
    'README.md',
  ]
  assert.deepEqual(checkTopLevelFiles(files), [])

  const orphans = checkTopLevelFiles(['a.json', 'b.analysis.md', `grade__${'0'.repeat(64)}.analysis.md`, 'notes.txt'])
  assert.equal(orphans.length, 3)
  assert.ok(orphans.every((w) => w.check === 'C'))
})

test('only the known subfolders are quiet', () => {
  const known = ['_combined_usd', '_composite', '_diagnostic', '_repeats', '_shards', '_validation']
  assert.deepEqual(checkSubfolders(known), [])
  const warnings = checkSubfolders([...known, '_archive'])
  assert.equal(warnings.length, 1)
  assert.match(warnings[0].message, /_archive/)
})

test('missing pinned evidence is a warning; present evidence is not', () => {
  const dir = mkdtempSync(join(tmpdir(), 'grading-analysis-check-'))
  mkdirSync(join(dir, '_shards', 'run__src_abc__v2.2'), { recursive: true })
  writeFileSync(join(dir, 'kept.json'), '{}')
  const evidence = [
    { path: 'kept.json', tests: 'test_a.py' },
    { path: '_shards', dirContaining: 'src_abc', tests: 'test_b.py' },
    { path: 'gone.json', tests: 'test_c.py' },
    { path: '_shards', dirContaining: 'src_def', tests: 'test_d.py' },
  ]
  const warnings = checkEvidence(dir, evidence)
  assert.equal(warnings.length, 2)
  assert.match(warnings[0].message, /gone\.json.*test_c\.py/)
  assert.match(warnings[1].message, /src_def.*test_d\.py/)
})

test('the summary escapes table cells and says it never fails', () => {
  const { rows } = checkIndex([grade('exp050_x__judge_a', { label: 'a | b' })])
  const text = renderSummary(rows, [{ check: 'B', message: 'x | y' }])
  assert.match(text, /never fails a run/)
  assert.match(text, /a \\\| b/)
  assert.match(text, /x \\\| y/)
})
