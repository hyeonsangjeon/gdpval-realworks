# data/grades

Published grade payloads and the evidence behind them.

`scripts/aggregate-grades.mjs` reads only the top-level `*.json` files and `_composite/*.json`.
It writes `public/generated/grades-index.json`, which the dashboard reads. No other subfolder
reaches the dashboard.

## The rule: never delete, never move

- A published grade, its parts and its evidence are never deleted or moved. Tests, seals and
  docs read these files by path. A move breaks them the same way a delete does.
- A seal is a tracked document that states a file's SHA-256. `documents_asserting` in
  `scripts/backfill_summary_wow.py` refuses to rewrite a sealed file.
- A replaced grade is hidden, not removed. Add its id to `SUPERSEDED_GRADE_IDS` in
  `src/lib/officialExperimentScope.js`. The JSON stays as it is.
- Hidden grades can still be seen. Add `?debug=1` to the Grading tab, or open
  `/grades/<grade id>`. The grade page says which rule hides it.
- The Grading tab compares six gradings of exp003 by name (`AGAIN` in `scripts/aggregate-judging.mjs`), five of them
  retired. It also reads the days of some gradings under `_diagnostic/`. The build of the site stops if one is missing.
- Some tests skip, rather than fail, when their evidence is missing. Check E of
  `scripts/check-grading-analysis.mjs` (`PINNED_EVIDENCE`) warns about those files.

## Top-level files

The grade id is the file name without `.json`.

| File | Written by | Read by |
| --- | --- | --- |
| `<grade id>.json` | `batch-runner/step8_grade.py`, or `batch-runner/step9_merge_shards.py` for a sharded run. `.github/workflows/grade-run.yml` commits it. | `scripts/aggregate-grades.mjs` (dashboard), `scripts/aggregate-judging.mjs` (the Grading tab), and the tests that count files here. |
| `<grade id>.analysis.md` | `scripts/analyze_grade_run.py --auto-out`, run and committed by `grade-run.yml` (step "Commit analysis"). | People. Check C of `scripts/check-grading-analysis.mjs` ties it to its grade. |
| `<grade id>.cost_ledger.jsonl` | `step8_grade.py` exports its call ledger beside the grade (line 2900). | `batch-runner/scripts/verify_cost_ledger.py`; `aggregate-grades.mjs` through the grade's `cost_ledger` pointer; `batch-runner/tests/test_every_published_receipt_bundle_is_accounted_for.py`. |
| `dummy_gpt5_baseline.json` | Added with the project on 2026-02-25. | See [the section below](#dummy_gpt5_baselinejson-source-and-licence). |
| `README.md` | This file. | Listed in `STANDALONE_FILES` of `scripts/check-grading-analysis.mjs`. |

### `grade__<sha256>.analysis.md`

A file name may be at most 255 bytes (NAME_MAX). A long grade id leaves no room for the
`.analysis.md` suffix. Then `resolve_analysis_output_path` in `scripts/analyze_grade_run.py`
(constants at lines 49-51, function at lines 97-117) names the analysis
`grade__<sha256>.analysis.md`. The hash is the SHA-256 of the grade JSON's file name, `.json`
included, in UTF-8. The `- file:` line at the top of each analysis also names its grade.

To check which grade a fallback file belongs to:

    printf '%s' '<grade id>.json' | shasum -a 256

| Fallback file | Grade |
| --- | --- |
| `grade__a9906c033751f7a31d4865a7ecd47cebba8fcdcb8d2f5cd7ff581ec8679420c7.analysis.md` | exp003 Sol grade `...__src_1c967673eb8081a6__v2.2.json`, graded 2026-08-18 to 2026-08-19, 215 of 220 tasks. Retired (`SUPERSEDED_GRADE_IDS`). |
| `grade__3e5a32b2733a3602c739ab81f6309a5d8fde44b2451406abda87c1d09e30a134.analysis.md` | exp003 Sol grade `...__src_595c7254caf8fbd7__v2.2.json`, graded 2026-08-22 to 2026-08-23, 220 of 220 tasks. The official exp003 grade (`OFFICIAL_GRADE_IDS`). |

A third one sits under `_diagnostic/29d5623a.../`; `scripts/__tests__/test_analyze_grade_run.py:35` pins it.

## Subfolders

Check D of `scripts/check-grading-analysis.mjs` (`KNOWN_SUBFOLDERS`) warns on a new subfolder. Add it there and here.

### `_combined_usd/`

- Holds: one journal per Sol grading process, `<experiment>/run-<run id>-<attempt>.combined_usd.jsonl`,
  with the combined solve and grade spend in USD.
- Written by: `batch-runner/sol_batch_grading.py` (`JOURNAL_DIR`, line 287) during a Sol grade.
  `grade-run.yml` commits it (step "Commit combined solve+grade USD journal") and uploads a copy.
- Read by: the Sol grading preflight. `prior_grading` in `sol_batch_grading.py` sums every
  committed journal of the experiment before it admits a new grade. Also
  `scripts/sol_stage_readout.py`. Not the dashboard.
- Pinned by: `batch-runner/tests/test_sol_batch_grading_approvals.py:41`,
  `batch-runner/tests/test_sol_batch_tenant_basis.py:60`, `scripts/__tests__/test_sol_stage_readout.py:31`.

### `_composite/`

- Holds: the parts list of a composed card. Today three files. `exp042_sol_full220.json`: the four
  Sol stage grades (exp037, exp039, exp040, exp041) read as one 220-task card.
  `exp059_astra_full220.json`: the five grades of gpt-6-astra's 220 (exp048, exp050, exp052, exp053
  and the retry exp056), read the same way. `exp065_a62_full220.json`: the four grades of gpt-6.2-astra's
  220 (exp060, exp061, exp062 and the retry exp064).
- Written by: `scripts/compose_full220.py`, from the names of the runs. exp042's file names
  `scripts/compose_sol220_report.py`, which hands it exp042's runs and the bytes they were pinned to.
- Each part keeps exactly one grade at the top level: the composer and its `--check` refuse a run that
  has two. New marks for a part go under `_diagnostic/` or `_repeats/`.
- Read by: `aggregate-grades.mjs` (`readCompositeSpecs`, `composeGrades`). The build stops if a
  part is missing, changed or unpublished. The dashboard shows the composed card.
  `COMPOSED_PART_GRADE_IDS` in `src/lib/officialExperimentScope.js` lists the same stems.
- Pinned by: `scripts/__tests__/a-measurement-made-of-four-runs-is-not-one-run.test.mjs`,
  `scripts/__tests__/test_compose_full220.py`, `scripts/__tests__/test_compose_sol220_report.py`,
  `scripts/__tests__/test_astra220_record.py`, `scripts/__tests__/test_astra62_220_record.py`,
  `batch-runner/tests/test_exp042_is_a_composition_not_a_run.py`,
  `batch-runner/tests/test_exp059_is_a_composition_not_a_run.py` and
  `batch-runner/tests/test_exp065_is_a_composition_not_a_run.py` (each number is its entry's, and no run may take it).

### `_diagnostic/`

- Holds: grades with `run_status: diagnostic`: runs selected with `--tasks` or `--limit`, or
  whose scope is not a complete, config-pinned corpus. One folder per sha256 of the ordered task
  ids. Today: gold-answer ceilings, gold audio smokes and repeats, the exp026c cost-receipt smoke,
  the exp003 anchor-4 validation and the exp035 `e35par` regrade. A cohort folder can hold its own
  `_repeats/`, `_shards/` and, for the gold-30 cohort, `_superseded/`.
- Written by: `step8_grade.py:471-472`. See `batch-runner/grading_configs/README.md:66-68`.
- Read by: tests and scripts that walk the tree, for example `collect_grade_files` in
  `scripts/backfill_summary_wow.py`. Not the aggregator, so not the dashboard.
- Pinned by: `scripts/__tests__/test_analyze_grade_run.py:24` (anchor-4 grade and its analysis),
  `scripts/__tests__/aggregate-grades-fail-closed.test.mjs:472`,
  `batch-runner/tests/test_verify_published_grades.py:59` and
  `batch-runner/tests/test_verify_cost_ledger.py:761` (exp026c),
  `batch-runner/tests/test_the_repeat_variation_prereg_matches_its_three_runs.py:128`.
  Seals: `_validation/PR3_REPEAT_VARIATION.md` and `tasks/rebuilding_grading_task/PR3_FULL_GOLD_CORPUS.md`.

### `_repeats/`

- Holds: repeat judge runs of an identical grade, in `run-NNN/`. Run 1 stays at the top level.
  Today `run-002/` holds the second judge run of exp044 (committed 2026-12-09).
- Written by: `step8_grade.py:488` when `run_ordinal` is above 1 (`grade-run.yml` input `run_ordinal`).
- Read by: tests and scripts that walk the tree. Not the aggregator, so it never shows as a card.
- Pinned by: no test names the exp044 repeat. The recursive floors below count it.

### `_shards/`

- Holds: the partial grades of a sharded run, `<grade id>/shard-NNN-of-MMM.json`, and for exp035
  a `.cost_ledger.jsonl` per shard. The merged grade sits at the top level. Today: the two exp003
  Sol grades and exp035.
- Written by: `step8_grade.py:489-508` when `shard_count` is above 1.
- Read by: `batch-runner/step9_merge_shards.py`, which merges them; `.github/workflows/shard-relay-sweep.yml`
  reads their git history. Not the aggregator.
- Pinned by: `batch-runner/tests/test_the_nine_exp035_shards_verify_as_published.py:49`,
  `batch-runner/tests/test_judge_error_breakdown.py:66` (`src_1c967673eb8081a6` shards),
  `batch-runner/tests/test_speech_is_not_charged_at_the_price_of_prose.py:1057` (exactly 38 speech
  rows in the exp035 shard ledgers).

### `_validation/`

- Holds: validation and audit reports: the exp003 hybrid-vs-mini comparison and decision, the
  score-math audit, the exp003 critical-gap stratification, `summary.wow` drift, the PR3
  revalidation and repeat variation, and the required-item definition.
- Written by: hand, in pull requests, often from the printed output of an analysis script such as
  `batch-runner/scripts/summary_wow_drift.py` or `batch-runner/scripts/analyze_required_item_definition.py`.
  No workflow writes here.
- Read by: people. Code comments cite them, for example `batch-runner/step8_grade.py:1703`
  (`SCORE_MATH_AUDIT.md`) and `src/components/wow/HighMagnitudeItemCard.tsx:33`
  (`REQUIRED_ITEM_DEFINITION.md`).
- Pinned by: `batch-runner/tests/test_required_item_definition_pricing.py:48`,
  `batch-runner/tests/test_repeat_variation_report_quotes_its_run.py:31`.

## Hidden grades that stay

`isHiddenGrade` in `src/lib/officialFilter.ts` hides these from the default view. They stay
because tests, seals, fixtures or docs read them.

| Group | Files | Hidden as | Pinned by |
| --- | --- | --- | --- |
| Smoke | five `exp998_smoke_baseline_sample__*.json` (two are `__v2sm`) and one `exp999_smoke_baseline_sample__*.json` | smoke (`isSmokeId`) | All six are legacy zeros at `scripts/__tests__/a-zero-beside-real-tokens-is-not-a-price.test.mjs:242` (room 0). `batch-runner/tests/test_the_cost_budget_gate_measures_the_pipeline_that_runs.py:83` reads `exp998_..._judge_gpt-5_4__rubric_v2_tools` and fails unless exactly one copy exists. `CHANGELOG.md` records the exp998 backfills (the sign-aware `__v2sm` entry and the grade source linkage Phase 2 entry). |
| Legacy exp003 naming | `..._gpt-5_4-hybrid__11e7900__v1`, `..._gpt-5_4-mini__11e7900__v1`, their two `__v2sm` copies, `..._judge_gpt-5_4__rubric_v2_tools_tight` (10 tasks) | legacy (`isLegacyExp003`); the grade page shows `__v2sm` as derived | `scripts/__tests__/aggregate-grades-headline-support.test.mjs:327` expects exactly four flagged 1.0 files; the two v1 grades are two of them. All five are legacy zeros (`a-zero-...test.mjs:242`). `scripts/backfill_sign_aware.py` wrote the `__v2sm` copies; `CHANGELOG.md` records them. The `_validation/COMPARE_*` and `STRATIFY_*` reports analyse the v1 grades. |
| Retired gpt-5.4 runs | `..._judge_gpt-5_4__rubric_v2_tools`, `..._judge_gpt-5_4-mini__rubric_v2_tools_mini` | superseded (`SUPERSEDED_GRADE_IDS`) | The other two flagged files at `aggregate-grades-headline-support.test.mjs:327`. `batch-runner/tests/test_summary_wow_drift.py:41` and `:45`. `scripts/__tests__/test_sol_max_anchor_selection.py:15` reads the mini file and `:46` checks its SHA-256. `_validation/SUMMARY_WOW_DRIFT.md`. |
| Partial exp003 calibrations | `..._default_v2_mini_...` (1 task), `..._validation_v2_mini_cohort3_...` (3), `..._validation_v2_mini_cohort10_...` (10) | partial corpus (`isPartialCorpusGrade`) | All three are legacy zeros (`a-zero-...test.mjs:242`). cohort3 and cohort10 are two of the six files at `batch-runner/tests/test_a_ledger_pointer_names_a_file_that_exists.py:224` (room 0). |
| Demo | `dummy_gpt5_baseline.json` | demo (`isDemoGrade`, `is_dummy: true`) | `aggregate-grades-headline-support.test.mjs:281` and `:324`, and `a-zero-...test.mjs:179` and `:217`, expect this exact file. `scripts/backfill_summary_wow.py:120` excludes it by name. |

## `dummy_gpt5_baseline.json`: source and licence

- A sample in the grade format, not a run of this repository or one of its measurements.
- Source: the Hugging Face dataset `jeqcho/2025-10-16T21-42-02plus00-00_gdpval`,
  <https://huggingface.co/datasets/jeqcho/2025-10-16T21-42-02plus00-00_gdpval>. The dataset holds
  GPT-5 results on the 220-task public GDPval subset, graded by OpenAI's grading server. The file's
  `_meta.dataset_url` names the same dataset.
- Licence: MIT, as the dataset card metadata on the Hub states (checked 2026-12-15). Dataset
  author: `jeqcho`.
- The MIT licence asks that copies keep the copyright notice and the permission notice. This
  README is where that attribution lives for the copy in this repository. The card names the
  author but gives no separate copyright line, so the notice below names the dataset and its
  author.

  > Dataset `jeqcho/2025-10-16T21-42-02plus00-00_gdpval` by jeqcho, licensed under the MIT
  > License.
  >
  > Permission is hereby granted, free of charge, to any person obtaining a copy of this software
  > and associated documentation files (the "Software"), to deal in the Software without
  > restriction, including without limitation the rights to use, copy, modify, merge, publish,
  > distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the
  > Software is furnished to do so, subject to the following conditions:
  >
  > The above copyright notice and this permission notice shall be included in all copies or
  > substantial portions of the Software.
  >
  > THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING
  > BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
  > NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
  > DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
  > OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Test floors over this folder

A floor says that nothing published disappeared. Most of these tests moved from exact counts to
floors on 2026-11-07 (owner decision), so a new grade does not turn them red. Counted on
2026-12-15 at commit `2230a644`.
Room is how many files or rows can go before the test fails. This README changes none of the
counts: each test reads `*.json`, `*.cost_ledger.jsonl` or rows inside them.

| Test file:line | What it counts | Floor | Now | Room |
| --- | --- | ---: | ---: | ---: |
| `scripts/__tests__/aggregate-grades-headline-support.test.mjs:300` | top-level `*.json` | 21 | 30 | 9 |
| `scripts/__tests__/aggregate-grades-headline-support.test.mjs:326` | top-level grades with a measured headline | 20 | 29 | 9 |
| `scripts/__tests__/aggregate-grades-headline-support.test.mjs:379` | schema 1.3/1.4 `*.json`, whole tree | 75 | 101 | 26 |
| `scripts/__tests__/a-zero-beside-real-tokens-is-not-a-price.test.mjs:190` | top-level `*.json` | 21 | 30 | 9 |
| `scripts/__tests__/a-zero-beside-real-tokens-is-not-a-price.test.mjs:218` | top-level grades with a cost block | 20 | 29 | 9 |
| `scripts/__tests__/a-zero-beside-real-tokens-is-not-a-price.test.mjs:242` | legacy zeros: schema 1.0-1.2 grades with `estimated_cost_usd` 0 | 16 | 16 | 0 |
| `scripts/__tests__/aggregate-grades-score-exclusion.test.mjs:402` | task rows with a full-denominator score | 200 | 255 | 55 |
| `scripts/__tests__/aggregate-grades-score-exclusion.test.mjs:404` | files with such rows | 10 | 18 | 8 |
| `scripts/__tests__/aggregate-grades-score-exclusion.test.mjs:429` | task rows whose published score is rechecked | 500 | 2158 | 1658 |
| `scripts/__tests__/aggregate-grades-score-exclusion.test.mjs:551` | top-level `*.json` | 21 | 30 | 9 |
| `scripts/__tests__/aggregate-grades-score-exclusion.test.mjs:612` | files with a run-level lift | 14 | 18 | 4 |
| `scripts/__tests__/aggregate-grades-score-exclusion.test.mjs:615` | payloads that state their own full-denominator figure | 2 | 11 | 9 |
| `scripts/__tests__/test_a_denominator_thrown_away_is_still_recoverable.py:1328` | grades whose 0% precheck rate is an absence (whole tree, no `_shards/`) | 20 | 34 | 14 |
| `batch-runner/tests/test_a_ledger_pointer_names_a_file_that_exists.py:224` | `*.json` whose `.cost_ledger.sqlite3` name would pass NAME_MAX | 6 | 6 | 0 |
| `batch-runner/tests/test_every_published_receipt_bundle_is_accounted_for.py:121` (floor at :41) | committed `*.cost_ledger.jsonl` | 42 | 54 | 12 |
| `batch-runner/tests/test_measuring_nothing_is_not_doing_nothing.py:439` | per-task receipt sets, whole tree | 21 | 64 | 43 |
| `batch-runner/tests/test_every_call_belonged_to_a_stage.py:747` | receipt sets that made calls, whole tree | 21 | 64 | 43 |
| `batch-runner/tests/test_the_report_prompt_retires_the_required_item_name.py:468` (floors at :104) | rate state "denominator not recorded" | 431 | 431 | 0 |
| same test | rate state "not measured (0 items)" | 5 | 25 | 20 |
| same test | rate state "too few to read" | 49 | 153 | 104 |
| same test | rate state "readable" | 59 | 101 | 42 |
| `batch-runner/tests/test_catalogue_carries_no_scores.py:136` | result-shaped field names in top-level `*.json` | 40 | 59 | 19 |
| `batch-runner/tests/test_speech_is_not_charged_at_the_price_of_prose.py:1068` | speech rows with `audio_input_tokens`, all ledgers | 38 | 100 | 62 |

Three floors have no room:

- Legacy zeros (16): the six smoke grades and the ten older exp003 grades named above.
- NAME_MAX (6): the two exp003 Sol grades, exp035, cohort3, cohort10, and the anchor-4 grade under
  `_diagnostic/`.
- "Denominator not recorded" (431): 425 are run and sector rows of shard payloads, in `_shards/`
  and in the `_shards/` folders under `_diagnostic/`. The other 6 are run-level rows of other grades.

Some tests pin an exact count, not a floor:
`aggregate-grades-headline-support.test.mjs:327` (four flagged files),
`test_speech_is_not_charged_at_the_price_of_prose.py:998` (165 speech rows from before the audio
split) and `:1065` (38 speech rows in the exp035 shard ledgers).
