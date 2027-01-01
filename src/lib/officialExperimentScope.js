/** Canonical GDPVal benchmark size used by the official dashboard view. */
export const OFFICIAL_TASK_COUNT = 220

/** Curated diagnostic reports excluded from the default cross-run dashboard. */
export const HIDDEN_DIAGNOSTIC_EXPERIMENT_IDS = new Set([
  'exp027',
  'exp028', // Agentic Sandbox canary
  'exp029', // Hardened current-sandbox baseline
  'exp030', // Agentic Sandbox treatment
])

/** Match a short id or a derived full experiment/grade id. */
export function isHiddenDiagnosticExperimentId(value) {
  if (!value) return false
  return (
    Array.from(HIDDEN_DIAGNOSTIC_EXPERIMENT_IDS).some((shortId) => (
      value === shortId || value.startsWith(`${shortId}_`)
    ))
  )
}

/** Smoke/test identifier shared by report and grade display filters. */
export function isSmokeExperimentId(value) {
  if (!value) return false
  return /(^|[_-])exp99\d/i.test(value) || /smoke/i.test(value)
}

/**
 * A grading run that covered only part of the inference corpus it graded —
 * a preflight or cohort trial, not a result. `coverage` is computed in
 * aggregate-grades.mjs against the inference run's own published task count.
 *
 * Unknown coverage is never treated as partial: a grade whose experiment has
 * no report yields `corpus_tasks: null`, and staying visible on ignorance is
 * the safer failure. A small experiment graded end to end (17 of 17) is
 * complete, so this rule cannot mistake "small" for "unfinished".
 */
export function isPartialCorpusGrade(grade) {
  return grade?.coverage?.is_partial_corpus === true
}

// ── curated baselines ───────────────────────────────────────────────────────
// The two sets below are hand-picked, not patterns. Every other rule in this
// file decides from measured properties; which finished run represents the
// benchmark is a publication decision and has to be written down by a person.

/**
 * Grade ids published as official baselines — badged, and never hidden by any
 * rule.
 *
 * The rule (owner, 2026-12-15): OFFICIAL marks the current grade of a run that
 * attempted all 220 benchmark tasks, and nothing else. A 5-task comparison, a
 * partial cohort or a retired grade is never official. Official is not a
 * ranking: each card says how its score was counted (src/lib/scoreBasis.js),
 * and the four below count different sets of tasks. Add an id here when a
 * new full-220 run is graded; the index test checks each one is a visible
 * 220-task grade.
 */
export const OFFICIAL_GRADE_IDS = new Set([
  // gpt-5.6-sol judge, 220 tasks, grader src_595c7254caf8fbd7 — the exp003
  // result. Same judge and same rubric as its retired predecessor
  // src_1c967673eb8081a6 (see SUPERSEDED_GRADE_IDS); what changed is the
  // harness that decides what the judge is shown, which took judge_error from
  // 3.19% to 0.31% (311 harness-caused failures down to 8).
  'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_6-sol__regrade_exp003_v2_sol_max_score_excluded__cfg_71c325eee0e48c13__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_9c639f506b8dfd5c0bb8675cb1e0c2a938a3905f__src_595c7254caf8fbd7__v2.2',
  // gpt-5.6-sol judge, 220 tasks — exp035, gpt-5.4 through the Codex
  // command-line tool on Foundry. Graded in nine shards (data/grades/_shards/);
  // 142 of 220 tasks have a scored result. Official since 2026-12-15.
  'exp035_codex_foundry_full220__judge_gpt-5_6-sol__exp035_codex_foundry_full220_v2_sol_max__cfg_89820de9d9c4e2e3__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_dc36d6837a8f0899f8bfa4d32aae9a9f6805f3b0__src_fd0db9d9d78d6d54__v2.2',
  // the composed GPT-5.6 Sol card: exp037 + exp039 + exp040, with exp041's
  // retry of 10 tasks, read as one 220-task measurement (see
  // COMPOSED_PART_GRADE_IDS below). 213 of 220 scored. Official since
  // 2026-12-15.
  'exp042_sol_full220',
  // the composed GPT-6 Astra card: exp048 + exp050 + exp052 + exp053, with
  // exp056's retry of 12 tasks. 205 of 220 scored. Official since 2026-12-30.
  'exp059_astra_full220',
  // the composed GPT-6.2 Astra card: exp060 + exp061 + exp062, with exp064's
  // retry of 3 tasks. 215 of 220 scored. Official since 2027-01-02.
  'exp065_a62_full220',
])

/**
 * Full-corpus runs retired in favour of a newer one. This is not the
 * partial-corpus rule — each covered its whole inference run — but a results
 * page that keeps every generation becomes a changelog, and readers compare
 * whatever is on screen. For exp003 the dashboard therefore shows the current
 * result only, and retires every older run.
 *
 * Until 2026-12-15 it also kept one older run on screen as an A/B comparator
 * (#205). The slot went to the run that varied the fewest things at once: the
 * two exp003 `gpt-5.6-sol` runs share a judge, a rubric, and an inference
 * corpus, and differ only in `grader_source_hash`, so the gap between them is
 * attributable to the harness and to nothing else. Both `gpt-5.4` runs vary
 * the judge as well and were retired first. The sol-vs-sol comparator was
 * retired too, at the owner's request, because the two cards carried the same
 * title and the same OFFICIAL badge and read as one result shown twice. Its
 * 0.19pp headline gap is inside judge re-run noise; the harness facts it
 * showed are recorded in CHANGELOG.md.
 *
 * A grade can also be retired because a regrade with the same judge, rubric,
 * config and inference replaced it after a grader-side fix; its own entry
 * below says what was wrong.
 *
 * Retirement is display-only. The grade JSON is untouched, the card is one
 * `?debug=1` away, and its own page still resolves by direct URL.
 */
export const SUPERSEDED_GRADE_IDS = new Set([
  // gpt-5.4-mini judge, 220 tasks — superseded; see above for why this one
  'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_4-mini__rubric_v2_tools_mini',
  // gpt-5.4 judge, 220 tasks — was the A/B comparator until a same-judge
  // predecessor existed to take the slot
  'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_4__rubric_v2_tools',
  // gpt-5.6-sol judge, 220 tasks, grader src_1c967673eb8081a6 (2026-08-19).
  // Was the A/B comparator for the OFFICIAL exp003 result from #205 until
  // 2026-12-15. Same judge, rubric, config and inference as that result; the
  // grader fixes #189/#190/#195 that followed scored the 5 tasks this run
  // refused (215/220). Retired like exp036's pre-fix grade below.
  'exp003_GPT52Chat_baseline_runner_exec__judge_gpt-5_6-sol__regrade_exp003_v2_sol_max_score_excluded__cfg_71c325eee0e48c13__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_9c639f506b8dfd5c0bb8675cb1e0c2a938a3905f__src_1c967673eb8081a6__v2.2',
  // gpt-5.6-sol judge, exp036's 5 tasks, graded with the pre-fix deliverable
  // selector: two of the five (02aa1805, 0112fc9b) were refused before the
  // judge saw them. Superseded by the complete regrade with the same judge,
  // rubric, config and inference, src_6f8811acb9de0b81
  // (batch-runner/docs/run_records/exp036_sol_fixed5_regrade_20261109.md).
  'exp036_sol_fixed5__judge_gpt-5_6-sol__exp036_v2_sol_max__cfg_1794403983325602__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_8708d9206ce4c9c9ba96f8bfba0745e12e597777__src_814d56797e9fc3dc__v2.2',
])

/**
 * Grade cards folded into a composed entry. Display-only, like retirement: the
 * grade JSON is untouched, the card is one `?debug=1` away and its page
 * resolves by URL. Not `SUPERSEDED_GRADE_IDS`: nothing replaced these runs —
 * the composed card reads them. Keys are exact top-level stems; the value is
 * the composed card that holds them, whose parts file
 * `data/grades/_composite/<value>.json` lists the same stems. exp036's pilot is
 * not a part of the 220 and is not listed.
 */
export const COMPOSED_PART_GRADE_IDS = new Map([
  // GPT-5.6 Sol, first attempt: the first 25 of 220
  ['exp037_sol_first25__judge_gpt-5_6-sol__exp037_v2_sol_max__cfg_762dc4040b4b5ba8__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a996421bd618fbc3ccb200b9486423c6be91de4f__src_87edec6c804a433a__v2.2', 'exp042_sol_full220'],
  // first attempt: exp038's 195, first 98
  ['exp039_sol_next98__judge_gpt-5_6-sol__exp039_v2_sol_max__cfg_b1d01ade7e210fe7__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06__src_f5fce752e314d028__v2.2', 'exp042_sol_full220'],
  // first attempt: exp038's 195, last 97
  ['exp040_sol_last97__judge_gpt-5_6-sol__exp040_v2_sol_max__cfg_6d64eb6f39edb1cd__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_e8048ec75f0c582bce29c0f7263c76e6926bbbc9__src_ee5c88d4c83496a7__v2.2', 'exp042_sol_full220'],
  // the 10 Azure-side failures of exp039/exp040, solved and graded again; their rows replace the parents' in exp042
  ['exp041_sol_retry10__judge_gpt-5_6-sol__exp041_v2_sol_max__cfg_44d3801699c0582d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_08ac4b300b78c0c7f56a20a23d3e6746adacf377__src_e9595b1e599952d5__v2.2', 'exp042_sol_full220'],
  // gpt-6-astra, first attempt: the 20 tasks of the headroom panel
  ['exp048_astra_head20__judge_gpt-5_6-sol__exp048_v2_sol_max__cfg_fe5bab30c916773d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_3194c699e9805305dfec291a6bab265d4a985d68__src_bbfc8a0b15eba1c4__v2.2', 'exp059_astra_full220'],
  // first attempt: the 25 tasks that extended the panel
  ['exp050_astra_ext25__judge_gpt-5_6-sol__exp050_v2_sol_max__cfg_e89a5f79593da0b3__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_785f585902754e710c289525b10973a41a46c3f0__src_c16b60c598dce88a__v2.2', 'exp059_astra_full220'],
  // first attempt: the other 175, first 88
  ['exp052_astra_rest88__judge_gpt-5_6-sol__exp052_v2_sol_max__cfg_054fde8e3c5df2f8__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_0a8cb3983277105dd40d705a1baaf36d383da51d__src_89f07c374a15e51f__v2.2', 'exp059_astra_full220'],
  // first attempt: the other 175, last 87
  ['exp053_astra_rest87__judge_gpt-5_6-sol__exp053_v2_sol_max__cfg_50e3bbc186f4bc22__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_0db02c769faefc0276d100f74b443e8594c08782__src_a2ebd82f22241b95__v2.2', 'exp059_astra_full220'],
  // the 12 Azure-side failures of these four runs, solved and graded again; their rows replace the first ones in exp059
  ['exp056_astra_retry__judge_gpt-5_6-sol__exp056_v2_sol_max__cfg_2b530b55bd8fb0e8__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_b67b8d01b0ffb536e1ad4bb6777eaafa491d3df9__src_c62f3b73cceaeb0f__v2.2', 'exp059_astra_full220'],
  // GPT-6.2 Astra, first attempt: the 45 tasks of the two panels
  ['exp060_a62_head45__judge_gpt-5_6-sol__exp060_v2_sol_max__cfg_74835e89642db6a1__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_3f64fae3af18e638082a04907a8263018f6834eb__src_071963eaba940b21__v2.2', 'exp065_a62_full220'],
  // first attempt: the other 175, first 88
  ['exp061_a62_rest88__judge_gpt-5_6-sol__exp061_v2_sol_max__cfg_dd15d10f1c01532d__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_286d88c789d577c49940ae2aa27147c4de417cbf__src_4e7728ff524599b5__v2.2', 'exp065_a62_full220'],
  // first attempt: the other 175, last 87
  ['exp062_a62_rest87__judge_gpt-5_6-sol__exp062_v2_sol_max__cfg_9224357fc7edf008__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_9c0807f73c5ca2e30d39e0008b0857f3ea251a57__src_091f3a53d61036e1__v2.2', 'exp065_a62_full220'],
  // the 3 Azure-side failures of these three runs, solved and graded again; their rows replace the first ones in exp065
  ['exp064_a62_retry__judge_gpt-5_6-sol__exp064_v2_sol_max__cfg_9f3f835409e94021__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_19195e677684c539c78292dc81bfa146ee0d4d45__src_c0f924d160610e63__v2.2', 'exp065_a62_full220'],
])

/** A grade card that is one part of a composed entry (hidden by default). */
export function isComposedPartGradeId(id) {
  return typeof id === 'string' && COMPOSED_PART_GRADE_IDS.has(id)
}

/** The composed card that holds this part, or null. */
export function composedEntryOfGradeId(id) {
  return isComposedPartGradeId(id) ? COMPOSED_PART_GRADE_IDS.get(id) : null
}

/** Curated official baseline: exempt from every hide rule. */
export function isOfficialGradeId(id) {
  return typeof id === 'string' && OFFICIAL_GRADE_IDS.has(id)
}

/** Curated retirement: a complete run kept out of the default comparison set. */
export function isSupersededGradeId(id) {
  return typeof id === 'string' && SUPERSEDED_GRADE_IDS.has(id)
}


/** Default dashboard exclusion rule for inference reports. */
export function isHiddenOfficialExperiment(experiment) {
  return (
    isSmokeExperimentId(experiment.short_id) ||
    isSmokeExperimentId(experiment.experiment_name) ||
    isHiddenDiagnosticExperimentId(experiment.short_id)
  )
}

/** Apply the dashboard's debug scope without mutating source data. */
export function filterDashboardExperiments(experiments, options = {}) {
  const { debug = false } = options
  let filtered = [...experiments]
  if (!debug) {
    filtered = filtered.filter((experiment) => !isHiddenOfficialExperiment(experiment))
  }
  return filtered
}
