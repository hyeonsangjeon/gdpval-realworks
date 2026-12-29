import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  COMPOSED_PART_GRADE_IDS,
  composedEntryOfGradeId,
  filterDashboardExperiments,
  filterDashboardReports,
  getDashboardDisplayData,
  gradesForAggregate,
  HIDDEN_DIAGNOSTIC_EXPERIMENT_IDS,
  isHiddenDiagnosticExperimentId,
  isComposedPartGradeId,
  isHiddenOfficialExperiment,
  isOfficialGradeId,
  isPartialCorpusGrade,
  isSmokeExperimentId,
  isSupersededGradeId,
  OFFICIAL_GRADE_IDS,
  OFFICIAL_TASK_COUNT,
  SUPERSEDED_GRADE_IDS,
} from '../../src/lib/officialExperimentScope.js'

test('official 220-task experiments remain visible', () => {
  assert.equal(OFFICIAL_TASK_COUNT, 220)
  assert.equal(isHiddenOfficialExperiment({
    short_id: 'exp026',
    experiment_name: 'Official 220',
    total_tasks: 220,
  }), false)
})

test('registered diagnostic experiments are hidden from the default view', () => {
  assert.equal(HIDDEN_DIAGNOSTIC_EXPERIMENT_IDS.has('exp027'), true)
  assert.equal(isHiddenOfficialExperiment({
    short_id: 'exp027',
    experiment_name: 'Subprocess Bridge 50',
    total_tasks: 50,
  }), true)
  assert.equal(
    isHiddenDiagnosticExperimentId('exp027_GPT54_default_subprocess_bridge50'),
    true,
  )
  assert.equal(
    isHiddenDiagnosticExperimentId('exp027_GPT54_default_subprocess_bridge50__judge_v2'),
    true,
  )
})

test('existing non-diagnostic subsets remain visible', () => {
  assert.equal(isHiddenOfficialExperiment({
    short_id: 'exp012',
    experiment_name: 'Audio Multi-Agent Information Sector',
    total_tasks: 17,
  }), false)
})

test('all preregistered agentic experiment IDs are hidden by default', () => {
  for (const id of ['exp028', 'exp029', 'exp030']) {
    assert.equal(HIDDEN_DIAGNOSTIC_EXPERIMENT_IDS.has(id), true)
    assert.equal(isHiddenDiagnosticExperimentId(id), true)
    assert.equal(isHiddenOfficialExperiment({
      short_id: id,
      experiment_name: id,
      total_tasks: id === 'exp028' ? 5 : 20,
    }), true)
  }
})

test('debug mode restores subsets and smoke reports', () => {
  const experiments = [
    { short_id: 'exp026', experiment_name: 'Official', total_tasks: 220, report_scope: 'self_assessed_pre_grading' },
    { short_id: 'exp027', experiment_name: 'Bridge 50', total_tasks: 50, report_scope: 'self_assessed_pre_grading' },
    { short_id: 'exp999', experiment_name: 'Smoke', total_tasks: 3, report_scope: 'self_assessed_pre_grading' },
    { short_id: 'exp028', experiment_name: 'Agentic canary', total_tasks: 5, report_scope: 'self_assessed_pre_grading' },
  ]

  assert.deepEqual(
    filterDashboardExperiments(experiments).map((experiment) => experiment.short_id),
    ['exp026'],
  )
  assert.deepEqual(
    filterDashboardExperiments(experiments, { debug: true }).map((experiment) => experiment.short_id),
    ['exp026', 'exp027', 'exp999', 'exp028'],
  )
})

test('reports use the exact visible experiment ID set', () => {
  const reports = [
    { short_id: 'exp026', narrative: 'official' },
    { short_id: 'exp027', narrative: 'diagnostic' },
  ]

  assert.deepEqual(filterDashboardReports(reports, ['exp026']), [reports[0]])
  assert.deepEqual(filterDashboardReports(reports, ['exp026', 'exp027']), reports)
})

test('Dashboard display data keeps default and debug reports aligned', () => {
  const experiments = [
    { short_id: 'exp026', experiment_name: 'Official', total_tasks: 220, report_scope: 'self_assessed_pre_grading' },
    { short_id: 'exp027', experiment_name: 'Bridge 50', total_tasks: 50, report_scope: 'self_assessed_pre_grading' },
  ]
  const reports = [
    { short_id: 'exp026', narrative: 'official errors' },
    { short_id: 'exp027', narrative: 'diagnostic errors' },
  ]

  assert.deepEqual(getDashboardDisplayData(experiments, reports), {
    experiments: [experiments[0]],
    reports: [reports[0]],
  })
  assert.deepEqual(getDashboardDisplayData(experiments, reports, { debug: true }), {
    experiments,
    reports,
  })
})
// ── Phase 3: partial-corpus grades ────────────────────────────────────────
// The dashboard used to hide preflight grades by name (`_tight`), which only
// worked for the one that happened to be named that way. Coverage is measured
// instead: a grade over 3 of an experiment's 220 tasks is a preflight whatever
// its config was called.

test('a grade covering part of its corpus is a preflight, not a result', () => {
  assert.equal(isPartialCorpusGrade({
    coverage: { grade_tasks: 3, corpus_tasks: 220, is_partial_corpus: true },
  }), true)
})

test('a grade covering the whole corpus is kept', () => {
  assert.equal(isPartialCorpusGrade({
    coverage: { grade_tasks: 220, corpus_tasks: 220, is_partial_corpus: false },
  }), false)
})

test('a small experiment graded end to end is complete, not partial', () => {
  // 17 of 17 is the entire corpus. Hiding it would confuse "small" with
  // "unfinished" and drop a legitimate result.
  assert.equal(isPartialCorpusGrade({
    coverage: { grade_tasks: 17, corpus_tasks: 17, is_partial_corpus: false },
  }), false)
})

test('unknown coverage is never treated as partial', () => {
  // No report for the source experiment ⇒ no denominator. Staying visible on
  // ignorance is the safer failure: the alternative silently drops real runs.
  assert.equal(isPartialCorpusGrade({
    coverage: { grade_tasks: 220, corpus_tasks: null, is_partial_corpus: false },
  }), false)
  assert.equal(isPartialCorpusGrade({}), false)
  assert.equal(isPartialCorpusGrade({ coverage: null }), false)
  assert.equal(isPartialCorpusGrade(null), false)
  assert.equal(isPartialCorpusGrade(undefined), false)
})

// ── Phase 4/5/7: curated baselines ──────────────────────────────────────────
// Phase 4 established the shape — one current result plus one A/B comparator.
// Phase 5 recurated which two runs fill those slots after the harness rebuild.
// Phase 7 (2026-12-15) retired the comparator: exp003 shows one card.

const SOL_220_R1 =
  'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_6-sol__regrade_exp003_v2_sol_max_score_excluded__cfg_71c325eee0e48c13__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_9c639f506b8dfd5c0bb8675cb1e0c2a938a3905f__src_595c7254caf8fbd7__v2.2'
const SOL_220_LEGACY =
  'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_6-sol__regrade_exp003_v2_sol_max_score_excluded__cfg_71c325eee0e48c13__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_9c639f506b8dfd5c0bb8675cb1e0c2a938a3905f__src_1c967673eb8081a6__v2.2'
const GPT54_220 = 'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_4__rubric_v2_tools'
const GPT54_MINI_220 =
  'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_4-mini__rubric_v2_tools_mini'

test('the rebuilt-harness sol 220 regrade is the current official result', () => {
  assert.equal(isOfficialGradeId(SOL_220_R1), true)
})

test('the former A/B comparator is retired, not deleted', () => {
  // It was kept on screen from #205 until 2026-12-15. Its card is one
  // `?debug=1` away and its page still resolves by URL.
  assert.equal(isSupersededGradeId(SOL_220_LEGACY), true)
  assert.equal(isOfficialGradeId(SOL_220_LEGACY), false)
  // exp003 has one official id: the current result, with no comparator.
  assert.deepEqual(
    [...OFFICIAL_GRADE_IDS].filter((id) => id.startsWith('exp003_')),
    [SOL_220_R1],
  )
})

// ── what OFFICIAL means (owner, 2026-12-15) ────────────────────────────────
// The current grade of each run that attempted all 220 tasks, and nothing
// else. The built index checks each id is a visible 220-task grade
// (an-index-row-is-not-the-whole-grade.test.mjs); this pins the list itself.

const EXP035_FULL220 =
  'exp035_codex_foundry_full220__judge_gpt-5_6-sol__exp035_codex_foundry_full220_v2_sol_max__cfg_89820de9d9c4e2e3__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_dc36d6837a8f0899f8bfa4d32aae9a9f6805f3b0__src_fd0db9d9d78d6d54__v2.2'

test('OFFICIAL is the four full-220 runs, and no 5-task comparison', () => {
  assert.deepEqual([...OFFICIAL_GRADE_IDS], [SOL_220_R1, EXP035_FULL220, 'exp042_sol_full220', 'exp059_astra_full220'])
  for (const id of OFFICIAL_GRADE_IDS) {
    assert.doesNotMatch(id, /fixed5|_net5|_off5/, `${id} is a 5-task comparison`)
  }
})

test('the retired comparator differs from the result in one variable only', () => {
  // Why retiring it is a same-identity supersede and not a judgement call:
  // same judge, same rubric, same inference corpus, different
  // `grader_source_hash` — exactly the shape of exp036's pre-fix grade below.
  // If this ever stops holding, the retirement comment in
  // officialExperimentScope.js no longer describes the run it retires.
  const strip = (id) => id.replace(/__src_[0-9a-f]+__/, '__src__')
  assert.equal(strip(SOL_220_R1), strip(SOL_220_LEGACY))
  assert.notEqual(SOL_220_R1, SOL_220_LEGACY)
})

test('the mini-judge run is retired, not deleted', () => {
  assert.equal(isSupersededGradeId(GPT54_MINI_220), true)
  assert.equal(isOfficialGradeId(GPT54_MINI_220), false)
})

test('the full-size gpt-5.4 run is retired once a same-judge predecessor exists', () => {
  // It held the comparator slot only because nothing closer was available. A
  // sol-vs-sol pair isolates the harness change; sol-vs-5.4 cannot.
  assert.equal(isSupersededGradeId(GPT54_220), true)
  assert.equal(isOfficialGradeId(GPT54_220), false)
})

test('promotion does not disturb the measured hide rules', () => {
  // The official id and its retired predecessor carry the `__src_<hex>__v2.2`
  // suffix, which is close enough to the legacy `__<7hex>__v<n>` shape to be
  // worth pinning: if `isLegacyExp003` ever widened to match them, the official
  // allowlist would be the only thing keeping the current result on screen.
  for (const id of [SOL_220_R1, SOL_220_LEGACY]) {
    assert.equal(/__[0-9a-f]{7}__v\d/i.test(id), false)
    assert.equal(id.endsWith('_tight'), false)
  }
})

// ── exp036: the pre-fix selector grade is retired by its complete regrade ────
// The grade made before the deliverable-selector fix refused two of exp036's
// five tasks. The regrade after the fix covers all five with the same judge,
// rubric, config and inference, so only the grader source hash differs.

const EXP036_PRE_FIX =
  'exp036_sol_fixed5__judge_gpt-5_6-sol__exp036_v2_sol_max__cfg_1794403983325602__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_8708d9206ce4c9c9ba96f8bfba0745e12e597777__src_814d56797e9fc3dc__v2.2'
const EXP036_REGRADE =
  'exp036_sol_fixed5__judge_gpt-5_6-sol__exp036_v2_sol_max__cfg_1794403983325602__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_8708d9206ce4c9c9ba96f8bfba0745e12e597777__src_6f8811acb9de0b81__v2.2'

test('the pre-fix exp036 grade is retired, not deleted', () => {
  assert.equal(isSupersededGradeId(EXP036_PRE_FIX), true)
  assert.equal(isOfficialGradeId(EXP036_PRE_FIX), false)
})

test('the complete exp036 regrade stays on screen', () => {
  // Not official, so nothing exempts it from a hide rule: every id-based rule
  // isHiddenGrade applies has to pass it. Partial coverage is the one rule
  // read from the aggregated card rather than the id, so it is not checked
  // here; the test below only checks the grade's own task list is complete.
  assert.equal(isOfficialGradeId(EXP036_REGRADE), false)
  assert.equal(isSupersededGradeId(EXP036_REGRADE), false)
  // Nor is it a part of the composed Sol 220 entry: the five-task pilot is not
  // one of the 220, so hiding it through that list would remove a result.
  assert.equal(isComposedPartGradeId(EXP036_REGRADE), false)
  assert.equal(isComposedPartGradeId(EXP036_PRE_FIX), false)
  // isLegacyExp003 (officialFilter.ts): the `__src_<hex>__v2.2` suffix must not
  // read as the legacy `__<7hex>__v<n>` naming.
  assert.equal(/__[0-9a-f]{7}__v\d/i.test(EXP036_REGRADE), false)
  assert.equal(EXP036_REGRADE.endsWith('_tight'), false)
  for (const id of [EXP036_REGRADE, 'exp036_sol_fixed5']) {
    assert.equal(isHiddenDiagnosticExperimentId(id), false)
    assert.equal(isSmokeExperimentId(id), false)
  }
})

test('the exp036 regrade differs from the retired grade in the grader source only', () => {
  // Same judge, rubric, config and inference: the retirement replaces one
  // measurement with a better one of the same thing, nothing else moved.
  const strip = (id) => id.replace(/__src_[0-9a-f]+__/, '__src__')
  assert.equal(strip(EXP036_PRE_FIX), strip(EXP036_REGRADE))
  assert.notEqual(EXP036_PRE_FIX, EXP036_REGRADE)
})

test('both exp036 ids name complete top-level grades the aggregator reads', () => {
  // The aggregator's card id is the file's basename, so a typo here would
  // retire nothing and leave two exp036 cards on screen. Both files stay
  // committed: retirement never deletes or moves a published grade.
  const grades = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'grades')
  for (const id of [EXP036_PRE_FIX, EXP036_REGRADE]) {
    const payload = JSON.parse(readFileSync(join(grades, `${id}.json`), 'utf8'))
    assert.equal(payload.experiment_id, 'exp036_sol_fixed5')
    assert.equal(payload.run_status, 'final')
    assert.equal(payload.tasks.length, payload.expected_task_count)
  }
})

test('no id can be both official and superseded', () => {
  // The official guard runs first in isHiddenGrade, so an id in both sets would
  // stay visible while reading as retired — a silent contradiction. Assert the
  // sets are disjoint rather than relying on evaluation order.
  const overlap = [...OFFICIAL_GRADE_IDS].filter((id) => SUPERSEDED_GRADE_IDS.has(id))
  assert.deepEqual(overlap, [])
})

test('curation predicates reject non-string input', () => {
  for (const bad of [null, undefined, 0, {}, []]) {
    assert.equal(isOfficialGradeId(bad), false)
    assert.equal(isSupersededGradeId(bad), false)
    assert.equal(isComposedPartGradeId(bad), false)
    assert.equal(composedEntryOfGradeId(bad), null)
  }
})

test('retirement is curated, never inferred from the judge name', () => {
  // A future gpt-5.4 run must not be swept up by a pattern match on the model
  // name; retirement is a hand-written decision about one specific run.
  assert.equal(isSupersededGradeId('exp_future_unlisted__judge_gpt-5_4-mini__rubric_v3'), false)
  assert.equal(isSupersededGradeId('exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_4-mini'), false)
})

// ── exp042: the four Sol stage cards are parts of one composed card ─────────
// GPT-5.6 Sol's 220 tasks were solved and graded in four stages. The composed
// card exp042_sol_full220 reads them as one measurement, and the stage cards
// leave the default view through a list of their own: nothing replaced those
// runs, so they are not retired, and they are not official either.

const SOL_STAGE_PARTS = [
  'exp037_sol_first25__judge_gpt-5_6-sol__exp037_v2_sol_max__cfg_762dc4040b4b5ba8__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a996421bd618fbc3ccb200b9486423c6be91de4f__src_87edec6c804a433a__v2.2',
  'exp039_sol_next98__judge_gpt-5_6-sol__exp039_v2_sol_max__cfg_b1d01ade7e210fe7__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06__src_f5fce752e314d028__v2.2',
  'exp040_sol_last97__judge_gpt-5_6-sol__exp040_v2_sol_max__cfg_6d64eb6f39edb1cd__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_e8048ec75f0c582bce29c0f7263c76e6926bbbc9__src_ee5c88d4c83496a7__v2.2',
  'exp041_sol_retry10__judge_gpt-5_6-sol__exp041_v2_sol_max__cfg_44d3801699c0582d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_08ac4b300b78c0c7f56a20a23d3e6746adacf377__src_e9595b1e599952d5__v2.2',
]
const SOL_COMPOSED = 'exp042_sol_full220'

test('the four Sol stage cards are parts of exp042, hidden by a list of their own', () => {
  const parts = [...COMPOSED_PART_GRADE_IDS].filter(([, owner]) => owner === SOL_COMPOSED).map(([id]) => id)
  assert.deepEqual(parts, SOL_STAGE_PARTS)
  for (const id of SOL_STAGE_PARTS) {
    assert.equal(COMPOSED_PART_GRADE_IDS.get(id), SOL_COMPOSED)
    assert.equal(isComposedPartGradeId(id), true)
    assert.equal(composedEntryOfGradeId(id), SOL_COMPOSED)
    assert.equal(isSupersededGradeId(id), false)
    assert.equal(isOfficialGradeId(id), false)
  }
  // The composed card itself is not one of its own parts.
  assert.equal(isComposedPartGradeId(SOL_COMPOSED), false)
})

test('no id is both a composed part and official or superseded', () => {
  for (const id of COMPOSED_PART_GRADE_IDS.keys()) {
    assert.equal(OFFICIAL_GRADE_IDS.has(id), false, `${id} is also official`)
    assert.equal(SUPERSEDED_GRADE_IDS.has(id), false, `${id} is also superseded`)
  }
})

test('a part is counted once when its composed card is on screen', () => {
  const parts = SOL_STAGE_PARTS.map((id) => ({ id }))
  const other = { id: EXP036_REGRADE }
  const composite = { id: SOL_COMPOSED }
  assert.deepEqual(
    gradesForAggregate([...parts, other, composite]).map((g) => g.id),
    [EXP036_REGRADE, SOL_COMPOSED],
  )
  // Without the composed card nothing holds their rows, so all four stay.
  assert.deepEqual(gradesForAggregate([...parts, other]).map((g) => g.id), [...SOL_STAGE_PARTS, EXP036_REGRADE])
})

test('isHiddenGrade applies the composed-part list', () => {
  const source = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'lib', 'officialFilter.ts'),
    'utf8',
  )
  const start = source.indexOf('export function isHiddenGrade(')
  assert.ok(start >= 0, 'isHiddenGrade is gone from officialFilter.ts')
  const body = source.slice(start, source.indexOf('\n}\n', start))
  assert.match(body, /isComposedPartGrade\(g\)/)
})

test('isHiddenGrade keeps every hide rule, and hiddenGradeReason names each one', () => {
  // idx 1-4 of the index (the exp003 gpt-5.4 v1 grades) stay hidden by
  // isLegacyExp003's name pattern alone, the demo sample by isDemoGrade alone,
  // and the 1-, 3- and 10-task preflights by isPartialCorpusGrade alone.
  // Dropping one of those calls would put the grade back on the default tab
  // with nothing else to catch it. The grade page names the rule through
  // hiddenGradeReason, which has to apply the same rules, so every predicate
  // call in isHiddenGrade must also appear there.
  const source = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'lib', 'officialFilter.ts'),
    'utf8',
  )
  const bodyOf = (signature) => {
    const start = source.indexOf(signature)
    assert.ok(start >= 0, `${signature} is gone from officialFilter.ts`)
    // From the opening brace, so the signature's own name is not a "call".
    return source.slice(source.indexOf('{', start), source.indexOf('\n}\n', start))
  }
  const hidden = bodyOf('export function isHiddenGrade(')
  for (const rule of [
    'isDemoGrade(g)',
    'isPartialCorpusGrade(g)',
    'isLegacyExp003(g)',
    'isSupersededGrade(g)',
    'isComposedPartGrade(g)',
  ]) {
    assert.ok(hidden.includes(rule), `isHiddenGrade no longer calls ${rule}`)
  }
  const reason = bodyOf('export function hiddenGradeReason(')
  const calls = new Set(hidden.match(/\bis[A-Z]\w*\([^)]*\)/g))
  assert.ok(calls.size >= 9, `expected the nine hide-rule calls, found ${calls.size}`)
  for (const call of calls) {
    assert.ok(reason.includes(call), `hiddenGradeReason does not apply ${call}`)
  }

  const page = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'pages', 'GradeDetail.tsx'),
    'utf8',
  )
  assert.match(page, /hiddenGradeReason\(grade\)/)
})

test('the composed-entry test runs in CI', () => {
  const pkg = JSON.parse(readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'package.json'),
    'utf8',
  ))
  assert.match(
    pkg.scripts['test:aggregate:prepared'],
    /a-measurement-made-of-four-runs-is-not-one-run\.test\.mjs/,
  )
})

test("the grading on a run's page is the one that experimentGradeFor picks", async () => {
  // Until 2026-12-15 the page took the first grade of its experiment in file
  // order, which for exp003 was a hidden calibration grade, not the result the
  // Grading tab shows. experimentGradeFor (officialFilter.ts) picks the visible
  // grade first; its behaviour is tested in grading-analysis-check.test.mjs.
  // The page reads the pick from a small file of its run, and this compares all
  // of them with the rule.
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
  const read = (...path) => JSON.parse(readFileSync(join(root, 'public', 'generated', ...path), 'utf8'))
  const { loadOfficialFilter } = await import('../aggregate-run-files.mjs')
  const { experimentGradeFor } = await loadOfficialFilter()
  const grades = read('grades-index.json')
  let judged = 0
  for (const report of read('reports-index.json').reports) {
    const file = read('runs', `${report.short_id}.json`)
    assert.deepEqual(file.report, report)
    assert.deepEqual(file.grade, experimentGradeFor(grades, report.meta.experiment_id) ?? null, report.short_id)
    if (file.grade) judged += 1
  }
  assert.ok(judged >= 4, `only ${judged} runs with a grading`)

  const filter = readFileSync(join(root, 'src', 'lib', 'officialFilter.ts'), 'utf8')
  const start = filter.indexOf('export function experimentGradeFor<')
  assert.ok(start >= 0, 'experimentGradeFor is gone from officialFilter.ts')
  const body = filter.slice(start, filter.indexOf('\n}\n', start))
  assert.match(body, /if \(!isHiddenGrade\(g\)\) return g/)
  assert.match(body, /g\.experiment_id !== experimentId/)
})
