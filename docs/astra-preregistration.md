# gpt-6-astra on the Foundry route: pre-registration

Dated 2026-12-17, before P0, the plan's first paid dispatch (the served-model diagnostic, section 11). Nothing
in this file changes after P0's dispatch starts. A later change is a new dated file that names this one.

This file approves no paid step. Each paid step (P0, P1, P2, P2b and later) needs its own owner approval,
recorded in `batch-runner/sol_batch_controls.py` (`RUNS`) and `batch-runner/sol_batch_grading.py`
(`APPROVALS`) by a pull request, after a one-line ask. Until then every run and grade registered here is
refused before anything is started or read.

What this file fixes in advance: the question and hypotheses, the runs and their task lists, the panel rule,
the comparators, the outcome classes, the statistic and its seed, the decision rules and their thresholds,
every stop-rule number, the booking bases and the caps by stage, and what was seen before registration.

## Sources

A bare path is this repository at the first main commit that contains this file (it cannot name its own
merge commit; `git log --diff-filter=A --format=%H -- docs/astra-preregistration.md` on main prints it).
PR-B, the code this file builds on, merged as `1bce9d241804080cefaf86108c86347e405c4330`.

| Name | Source |
|---|---|
| exp035 (gpt-5.4, Sol judge) | `data/grades/exp035_codex_foundry_full220__judge_gpt-5_6-sol__exp035_codex_foundry_full220_v2_sol_max__cfg_89820de9d9c4e2e3__rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_dc36d6837a8f0899f8bfa4d32aae9a9f6805f3b0__src_fd0db9d9d78d6d54__v2.2.json` |
| Sol 220 (exp042) | `data/grades/_composite/exp042_sol_full220.json`, the composite of exp037_sol_first25 (inference `a996421b`), exp039_sol_next98 (`ea9ea042`), exp040_sol_last97 (`e8048ec7`) as first attempts and exp041_sol_retry10 (`08ac4b30`) as `retry_replaces` |
| Held Sol catalog | `batch-runner/codex_catalogs/codex-0.147.0-models-gpt56-sol-1m.json`, sha256 `41e884c807616100cc92c8b734337725d37ecd096586c598f3c389032e8db49e` (exp036-exp041) |
| Held Sol single-slug catalog | `batch-runner/codex_catalogs/codex-0.147.0-models-gpt56-sol-1m-single-slug.json`, sha256 `5877aa56661226e3e54f5b77b68077ff7888fbad1f498a41b44658f9765f1c8a` (exp049) |
| Held Astra catalog | `batch-runner/codex_catalogs/codex-0.147.0-models-astra-1m.json`, sha256 `a26ed4295c7d7e758af8ece3ea34131508f3efb6f87fba973e91fe6001277daa` (exp047, exp048) |
| Astra list rates | `batch-runner/experiments/execution_envelope/astra_list_rates_20261216.json`, sha256 `7b9691ff85229aa1b43316f52dc6ca93d9b4ecf8ae39a990d21a41c335791799` |
| Tenant rates | `batch-runner/experiments/execution_envelope/sol_batch_tenant_rates_20261126.json`, sha256 `11bf182dfb0d9dfa720a788d87e9dc4b89500ed7fae8381e5d7a791cd8c976e2` |
| Judge template | `batch-runner/grading_configs/exp035_codex_foundry_full220_v2_sol_max.yaml`, sha256 `89820de9d9c4e2e3edc1420d3c05fd12c7bb4c3475fd47ad92ed56566a897025` |
| Codex | 0.147.0 (`openai-codex` and `openai-codex-cli-bin`, `batch-runner/requirements.txt`) for every run below |

## 1. Question and purpose

On the Foundry route, through the same harness, judge, rubric, prompt and renderer that produced the Sol 220
(exp042), does gpt-6-astra (2026-09-03) score higher than GPT-5.6 Sol by enough to justify its price? Astra's
list price is 2.5x Sol's on every Azure meter.

Purpose: the Astra 220 runs only if Astra beats Sol on the headroom panel (section 8). The D2 default-model
rule in section 8 applies only if the owner chooses the default-model purpose before P0; the publish rule
beside it applies under either purpose.

### Hypotheses

- **H1 (quality, the decision).** On the 20-task headroom panel, the mean paired judged-only delta, Astra
  minus the same-week Sol re-solve (exp049), is at least +5 pp, with a one-sided 95% paired-bootstrap lower
  bound above 0. Shown false by a panel mean below +1.5 pp (the futility stop), or by the n=45 look failing
  its rule.
- **H2 (volume).** Astra's tokens per task by meter (uncached input, cached input, output) are within 1.5x of
  Sol's baseline (section 11), either way. Shown false by any of those meters outside that band. Tokens per
  task are the parent thread's: a sub-agent thread's usage reaches no ledger row, so for a task with a
  sub-agent thread the figure is a lower bound (section 11 says how that is read). Cache write is reported,
  not tested: Sol's per-task cache-write count was never published, so it has no Sol baseline.
- **H3 (operations).** Astra runs through path A (batch-run.yml `codex_foundry` plus grade-run.yml) at Sol's
  failure rates on its 220 first attempts: content filter on about 2.3% of tasks (5 of 220), Azure-side on
  about 4.5% (10 of 220: 1 `transport_error` and 9 `turn_failed` rows that the parent job logs name as
  provider faults, section 6), no final timeouts. Shown false by the stop numbers in section 11.

## 2. Runs and registration

Every pair below is registered and not approved (`approval=None` in `RUNS`, `approved=None` in
`APPROVALS`). Experiment id plus config name is at most 36 characters for each.

| Stage | Experiment | Config | Model | Tasks | Ordered task ids sha256 | Solve basis | Judge basis | Cap (to be asked for) |
|---|---|---|---|---|---|---|---|---|
| P1 | exp047_astra_fixed5 | exp047_v2_sol_max | gpt-6-astra | exp036's five | `23ede7c52a525584acce5840f69efcb8725ed7523714f5ad92e564cbae7331cd` | astra_list_20261216 | tenant_observed_20261126 | USD 200 |
| P2 | exp048_astra_head20 | exp048_v2_sol_max | gpt-6-astra | the panel (20) | `7605c7d120afdc745c831d072254cfcdca4aec047a0cb1b786947e960ec9906e` | astra_list_20261216 | tenant_observed_20261126 | USD 450 (placeholder) |
| P2 | exp049_sol_ctl20 | exp049_v2_sol_max | gpt-5.6-sol | the panel (20) | `7605c7d120afdc745c831d072254cfcdca4aec047a0cb1b786947e960ec9906e` | tenant_observed_20261126 | tenant_observed_20261126 | USD 200 (placeholder) |
| P2 | exp037_sol_first25, run ordinal 2 | exp037_panel_r2 | (regrade) | 2 panel tasks | `0da865d6d10ce9c3e2a505d9a221f3d609cf4bfb4e5a1fe4d9f99fcf45f7c27e` | none | tenant_observed_20261126 | USD 15 (placeholder) |
| P2 | exp039_sol_next98, run ordinal 2 | exp039_panel_r2 | (regrade) | 7 panel tasks | `fd9233db152d2fa31ad6a6cb75454b9c97b72b4fa8259dbae1a1b1f590498cb8` | none | tenant_observed_20261126 | USD 33 (placeholder) |
| P2 | exp040_sol_last97, run ordinal 2 | exp040_panel_r2 | (regrade) | 10 panel tasks | `705397470d3e2c673e83a3dca6caa28baaba0565011372b5134b4291cad20aea` | none | tenant_observed_20261126 | USD 39 (placeholder) |
| P2 | exp041_sol_retry10, run ordinal 2 | exp041_panel_r2 | (regrade) | 1 panel task | `f81b7bc2b0268c1d015aa5859f4478fe9dfae63073b9c710c86703063ce91c75` | none | tenant_observed_20261126 | USD 13 (placeholder) |

The four regrades grade exp042's existing Sol outputs for the panel tasks, each from the part the composite
uses, at that part's published inference revision (`a996421bd618fbc3ccb200b9486423c6be91de4f`,
`ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06`, `e8048ec75f0c582bce29c0f7263c76e6926bbbc9`,
`08ac4b300b78c0c7f56a20a23d3e6746adacf377`), in the source run's upload order. 46b34f78 is in exp039's list,
but its exp039 attempt was an Azure-side loss and the composite takes exp041's retry, so it is regraded from
exp041. The four subsets partition the panel once. Each lands under
`data/grades/_diagnostic/<ordered task ids sha256>/_repeats/run-002/` and never replaces a published grade;
its journals land under `data/grades/_combined_usd/<run>/_repeats/run-002/`. No run-001 grade exists under
these configs: the November grade under `exp0NN_v2_sol_max` is the comparator.

## 3. Conditions held fixed, and the model axis

Held for all three solve runs, as for exp036-exp041:

- Route: Foundry, batch-run.yml `codex_foundry`, graded by grade-run.yml.
- Codex 0.147.0.
- Reasoning effort max, requested explicitly; never ultra; no service tier.
- `model_context_window` 1,000,000 requested; each held catalog's window is 1,050,000, 100% usable.
- 1800 s per turn, 3 infrastructure retries (four attempts at most), no resume round, 170-minute relay legs.
- `install_libreoffice: true`.
- Prompt: exp033's, byte for byte. Self-QA off.
- Judge gpt-5.6-sol at max with exp035's `TEMPLATE_BLOCKS` byte for byte (schema_version, judge, rubric,
  grader, tpm_guard, prompt, output), rubric commit `11e7900cdcac61bc4daf59e65feb238acda98fbf`, prompt v2.2,
  renderer PyMuPDF 2.1 and LibreOffice 24.2.7.2.
- Model-side zeros (section 6) are never retried. One Azure-side retry stage, Azure-side failures only.

The model axis. Codex sends model-specific instructions from each model's catalog entry. Astra's own
instructions (the GPT-6 template, `model_messages` with its `model_messages.collaboration_modes`, and
usage-instruction flags that are false where Sol's are true) are part of the model axis, as shipped. Every result is Codex+Astra against
Codex+Sol, not the bare model.

exp049 differs from exp036-exp041 in what Codex sends only by the catalog: the held single-slug Sol catalog is
the held Sol entry unchanged with every other model removed, so the one difference is the sub-agent model list
in spawn_agent's description. Its solve books on tenant_observed_20261126, as exp041's.

Other-model sub-agent requests are closed by the single-slug catalogs of exp047, exp048 and exp049: on Codex
0.147.0 with no network, a spawn_agent naming any other model was refused ("Unknown model") and sent no child
request. Same-model children remain possible; the gate books each one at the attempt reserve per thread.

P0 checks plugin-marketplace egress at session start (the loopback showed the same behaviour for Sol and
Astra).

## 4. Panel rule

Fixed before any panel score of Astra exists, and not re-derived:

1. Pool: every task whose published exp035 grade (gpt-5.4, Sol judge; the Sources row) is judged with
   `pct` below 85, that has a judged Sol score in the exp042 composite (exp041's retry rows replace exp039's
   and exp040's), and that is not one of exp036's five fixed tasks. Pool size 63.
2. Order: ascending sha256 of the UTF-8 string `"astra-headroom-v1:" + task_id`, as lowercase hex.
3. Panel: walk that order and take each task unless its sector (the Sol grade row's `sector`) already holds 3
   panel tasks; stop at 20. Sectors: Manufacturing 3, Finance and Insurance 3, Wholesale Trade 3, Retail
   Trade 2, Health Care and Social Assistance 2, Information 2, Government 2, Professional, Scientific, and
   Technical Services 2, Real Estate and Rental and Leasing 1.
4. Extension (P2b only): the first 25 pool tasks in the same order that are not in the panel, with no sector
   cap. It includes the four the sector cap skipped (76418a2c, 87da214f, 4520f882, 11dcc268). It is listed
   here and not registered.

Built at main `d5d8fade1857b94d6738b2a97ca4cfab2b2abbb1`. The seed string was fixed in advance and not
iterated.

Panel, in panel order (also the task order of exp048 and exp049):

| # | Task id |
|---|---|
| 1 | `b7a5912e-0e63-41f5-8c22-9cdb8f46ab01` |
| 2 | `1752cb53-5983-46b6-92ee-58ac85a11283` |
| 3 | `a46d5cd2-55fe-48fa-a4c6-6aaf6b9991b5` |
| 4 | `90edba97-74f0-425a-8ff6-8b93182eb7cb` |
| 5 | `be830ca0-b352-4658-a5bd-57139d6780ba` |
| 6 | `b1a79ce1-86b0-41fb-97dc-9206dfd7b044` |
| 7 | `76d10872-9ffa-4ede-83ee-e0f1ec5e2b8d` |
| 8 | `0ec25916-1b5c-4bfe-93d3-4e103d860f3a` |
| 9 | `46b34f78-6c06-4416-87e2-77b6d8b20ce9` |
| 10 | `ce864f41-8584-49ba-b24f-9c9104b47bf0` |
| 11 | `b39a5aa7-cd1b-47ad-b249-90afd22f8f21` |
| 12 | `ab81b076-e5d8-473a-9bdb-7ea7c38f6ebc` |
| 13 | `bf68f2ad-eac5-490a-adec-d847eb45bd6f` |
| 14 | `4de6a529-4f61-41a1-b2dc-64951ba03457` |
| 15 | `6a900a40-8d2b-4064-a5b1-13a60bc173d8` |
| 16 | `6974adea-8326-43fa-8187-2724b15d9546` |
| 17 | `ee09d943-5a11-430a-b7a2-971b4e9b01b5` |
| 18 | `045aba2e-4093-42aa-ab7f-159cc538278c` |
| 19 | `575f8679-b4c1-47a2-8e96-d570d4ed9269` |
| 20 | `19403010-3e5c-494e-a6d3-13594e99f6af` |

- sha256 of the 20 full ids joined by newlines: `1b2d22d44905b7637c0553d08d76acd934d0dcdfc7d2f10edc72d6c9ae086952`
- ordered task ids sha256 (the registry digest): `7605c7d120afdc745c831d072254cfcdca4aec047a0cb1b786947e960ec9906e`
- 977 rubric items (task catalogue).

Extension, in order:

| # | Task id |
|---|---|
| 1 | `76418a2c-a3c0-4894-b89d-2493369135d9` |
| 2 | `87da214f-fd92-4c58-9854-f4d0d10adce0` |
| 3 | `4520f882-715a-482d-8e87-1cb3cbdfe975` |
| 4 | `11dcc268-cb07-4d3a-a184-c6d7a19349bc` |
| 5 | `c44e9b62-7cd8-4f72-8ad9-f8fbddb94083` |
| 6 | `4b894ae3-1f23-4560-b13d-07ed1132074e` |
| 7 | `7bbfcfe9-132d-4194-82bb-d6f29d001b01` |
| 8 | `0fad6023-767b-42c1-a1b3-027cd4f583cb` |
| 9 | `27e8912c-8bd5-44ba-ad87-64066ea05264` |
| 10 | `a4a9195c-5ebe-4b8d-a0c2-4a6b7a49da8b` |
| 11 | `f9f82549-fdde-4462-aff8-e70fba5b8c66` |
| 12 | `bb863dd9-31c2-4f64-911a-ce11f457143b` |
| 13 | `83d10b06-26d1-4636-a32c-23f92c57f30b` |
| 14 | `a74ead3b-f67d-4b1c-9116-f6bb81b29d4f` |
| 15 | `7d7fc9a7-21a7-4b83-906f-416dea5ad04f` |
| 16 | `61f546a8-c374-467f-95cc-d0d9b5656eb6` |
| 17 | `c2e8f271-7858-412f-b460-472463ad81d9` |
| 18 | `a73fbc98-90d4-4134-a54f-2b1d0c838791` |
| 19 | `c6269101-fdc8-4602-b345-eac7597c0c81` |
| 20 | `c7d83f01-2874-4876-b7fd-52582ec99e1a` |
| 21 | `4c18ebae-dfaa-4b76-b10c-61fcdf26734c` |
| 22 | `b5d2e6f1-62a2-433a-bcdd-95b260cdd860` |
| 23 | `b3573f20-5d3e-4954-948f-9461fda693d2` |
| 24 | `6dcae3f5-bf1c-48e0-8b4b-23e6486a934c` |
| 25 | `ec591973-04d5-48c0-981c-1ab2fcec2dc1` |

- sha256 of the 25 full ids joined by newlines: `c4e0741bb10c4c263058cf118a86b26621e3b4e8da981208da56b60c04ed658e`
- ordered task ids sha256: `fc2546f3db727ead132c900eaa4f741464e6867907ac9697790b243e0958cef7`

## 5. Comparators

- **Primary: exp049_sol_ctl20.** The same 20 tasks, re-solved by Sol in the same week, on the same Codex,
  graded by the same judge config in the same window.
- **Secondary: exp042 (November).** Per task, from the part the composite uses.
- **Judge drift.** The mean, over tasks judged in both, of (regrade at run ordinal 2 minus the November grade)
  on the same outputs. It includes judge drift since November, grader-code change since November (the grader
  source hashes differ by construction) and judge noise.
- **Sol solver noise on headroom tasks.** exp049 minus the regrade, per task, over tasks judged in both.
- **On the 220 (only after GO).** exp042 per task, with the drift figure printed beside the delta. The panel
  is harder than average; the panel delta is not projected onto the 220.

## 6. Outcome classes

Every class `scripts/sol_stage_readout.py --measures` emits, and placement, which it never sees:

| Class | What | Fixed denominator | Judged-only | Retried | Read by |
|---|---|---|---|---|---|
| judged | the grade row has no error | score | score | - | - |
| content_filter | the solve stopped on the content filter (`content_filtered`) | 0 | excluded | never | model-side; content-filter stops |
| timeout | error category `timeout` or `task_deadline_exhausted` | 0 | excluded | never | model-side; timeout stops |
| model_other | any other solve-side zero: a success that left no deliverables, a model mismatch, or no category | 0 | excluded | never | model-side |
| azure_side | the cause table's infrastructure categories (`transport_error`, `rate_limited`, `turn_start_failed`, runtime, session and workspace faults) | 0 until P4 | excluded until P4 | once, in P4 | Azure-side stops, P1 hold |
| unclassified | `turn_failed` or `execution_error`: the runner named no cause | 0 | excluded | as resolved below | resolved below before any rule reads it |
| task_attempt_budget_exhausted | every attempt the run allowed ended on a retryable fault | 0 | excluded | see below | Azure-side stops, P1 hold |
| grader_side | selector refusal, or every item excluded | 0 | excluded | only by a paid regrade with its own ask | - |
| harness_gate | the USD gate or the Sol gate refused the attempt before it started | 0, not an attempt | excluded | never in place | a booking- or gate-rule stop, reported as one |
| placement | AWS runner placement, AADSTS53003 (the job never reached the model) | not an attempt | - | $0 reroll | - |

"Model-side" = content_filter + timeout + model_other (`model_side` in `--measures`), plus every unclassified
row the rule below leaves unresolved. Both denominators (fixed and judged-only) are reported.

**Resolving an unclassified row.** Before a stage's readout is used, each `unclassified` row is looked up in
its parent job log (the step 2 log of the relay leg that ran it). It is azure_side when that log names a
provider or transport fault for the attempt: an HTTP 5xx (507 included), a rate or capacity refusal (429,
"high demand"), a stream disconnect, or a transport or response-body error. This is how the Sol 220's 9
`turn_failed` rows were classed (`batch-runner/docs/run_records/sol220_readout_20261128.md`). Otherwise it
stays unclassified, counts as model-side in every count that reads model-side, and the stage holds and asks.
Each resolution and the log line it rests on are written in the stage's readout record.

**task_attempt_budget_exhausted** counts as Azure-side in every rule. The readout's `--retry-stage` replaces
only `infrastructure` and `unclassified_failure` zeros, so such a task is retried in P4 only after that is
changed and asked for before P4; otherwise it stays 0.

The readout reports unclassified apart from both azure_side and model_side and never resolves it itself; the
cause table it shares with `batch-runner/scripts/merge_parity_regrade.py` is not changed.

## 7. Statistic

Fixed, so the analysis can be checked:

1. `deltas` = Astra `pct` minus comparator `pct` for every task judged for both, in frozen panel order (P2b:
   the panel, then the extension, 45 tasks).
2. `rng = random.Random(20261217)` (Python's `random`). 100,000 resamples. Each resample draws `n = len(deltas)`
   indices with `rng.randrange(n)`, one after another, and takes the mean of those deltas.
3. Sort the 100,000 means ascending. The one-sided 95% lower bound (LB) is the 5,000th smallest (index 4999).
4. Decisions use unrounded values; reports print two decimals.

## 8. Decision rules

**P2 (look 1, n = 20).**
- NO-GO (futility) if the mean delta is below +1.5 pp, or Astra's model-side failures are above 5 of 20.
- GO if the mean delta is at least +5 pp, LB > 0, Astra's model-side failures are at most 3 of 20, and the D1
  projection is within the whole-plan ceiling (section 12).
- Otherwise gray: P2b, asked separately.

**P2b (look 2, n = 45 cumulative).** GO if the mean delta is at least +3 pp and LB > 0; otherwise NO-GO. No
further extension. Before P2b the paired SD is re-estimated from P2's pairs and the table in section 9 is
re-run; if the SD is above 14.5, the owner sees the new false-GO rate before saying yes.

**Accepted error.** False GO (true delta 0) about 7% at a paired SD of 14.5, at most 3% at SD 10.

**D2 (after a complete Astra 220, default-model purpose only).** Recommend Astra as the default if the
judged-only delta on the intersection is at least +3 pp, its LB > 0, the extra real solve cost per task per
delta point is at most USD 2.00, and |drift| < 1 pp (else the owner reads the drift first). Otherwise Sol stays
the default.

**Publish and OFFICIAL (after an Astra 220, either purpose).** The Astra composite is published whatever D2
says. It is offered for OFFICIAL only if all 220 tasks were attempted and one_grader passes, by hand, after
the owner sees the list; never if the 220 is incomplete or one_grader fails.

## 9. Operating characteristics of the rule

Simulated, 40,000 runs per cell, normal paired deltas, with t-based bounds as a stand-in for the bootstrap.
Each cell gives the probability of GO, then the probability that P2b runs.

| Paired SD | true delta 0 | +1.5 | +3 | +5 | +8 |
|---|---|---|---|---|---|
| 6.5 | 0.00, 0.15 | 0.06, 0.49 | 0.49, 0.76 | 0.98, 0.49 | 1.00, 0.02 |
| 10 | 0.03, 0.24 | 0.16, 0.44 | 0.48, 0.56 | 0.89, 0.44 | 1.00, 0.09 |
| 14.5 | 0.07, 0.28 | 0.19, 0.40 | 0.40, 0.47 | 0.72, 0.44 | 0.97, 0.22 |

## 10. Booking bases

- **Astra solve: `astra_list_20261216`.** The published eastus Global Standard list rates, x1.05, from the
  Astra list rates file (Sources). Short tier through 272,000 request input tokens, list USD per 1M tokens
  10.00 input, 1.00 cached input, 12.50 cache write, 50.00 output; uncached input is charged once, at the
  higher of input and cache write. Long tier above it, or when the request size is unknown: 20.00, 2.00,
  25.00, 75.00; uncached input is charged at input plus cache write.
- **Every grade's judge rows and journals: `tenant_observed_20261126`**, the tenant rates file (Sources),
  whatever the solve basis.
- **Sol control solve: `tenant_observed_20261126`**, as exp041.

## 11. Stop rules

**P0 (the served-model diagnostic).**
- The served model must be `gpt-6-astra` or its dated form `gpt-6-astra-2026-09-03`, the effort max, the
  window as requested, and no content filter on the neutral tool-probe task. Otherwise the Foundry path
  stops; there is no fallback model.
- Unknown event or item types, or dropped tool calls: take the Codex 0.163.0 branch (with the owner's yes)
  and repeat P0.
- A request above 828,400 input tokens is not expected; window honouring is measured, not a stop.

**Sol's token baseline, fixed here.** The per-task mean over the Sol 220 first attempts (exp037, exp039 and
exp040: 220 tasks, one attempt each, no infrastructure retry inside a run), from those runs' published
datasets (their relay checkpoints' `progress.json`, and the `self_report.json` rows at the revisions in
Sources), with uncached input = input minus cached input, as the readout computes it:

| Meter | Sum over 220 tasks | Per-task mean | 1.5x band (either way) |
|---|---|---|---|
| uncached input | 22,008,336 | 100,037.9 | 66,691.9 to 150,056.9 |
| cached input | 405,798,548 | 1,844,538.9 | 1,229,692.6 to 2,766,808.4 |
| output (reasoning included) | 8,502,276 | 38,646.7 | 25,764.5 to 57,970.1 |
| reasoning (reported, not tested) | 3,440,135 | 15,637.0 | - |
| cache write | not published | none | not tested |

Sol's own sol_batch_controls records are kept only in batch-run artifacts with 30-day retention (the last
expires around 2026-12-27), so the baseline is fixed here from the published data, not read from them.

**Every Astra stage.**
- Booked solve per task: estimate USD 5.30; above USD 10.60, stop and re-size.
- Tokens per task (the stage's per-task mean on any tested meter, from its controls records, outside the band
  above) or minutes per task above 15.6 (1.5x Sol's sizing figure 10.4, exp037's mean; the Sol 220 first
  attempts averaged 8.5): re-estimate and re-ask before the next stage.
- Tokens per task are the parent thread's. `--measures` names, under `sub_agents`, the tasks with a sub-agent
  thread and their thread count; for those tasks the figure is a lower bound. If a stage has any, its token
  figures are reported with and without those tasks, and the stage holds and asks before they count as inside
  the band for H2 or this stop rule.
- Azure-side failures (section 6, unclassified rows resolved there): 3 or more within 10 minutes, pause and
  ask.
- Content filter: 2 or more of 5 (P1); 3 or more of 20 (P2, either model); 3 or more in any later 25-task
  window: pause and ask.
- Timeouts above 10% of a stage's attempts: hold and ask. The 1800 s cap stays.

**Every solve stage (the Astra runs and exp049).**
- A task with any served-model notification whose toModel is not the requested model's dated form (a
  `model_reroutes` pair with `dated_form_of_requested` false in its controls row; `--measures` counts them as
  `not_dated_form_of_requested`) may have been served by another model. It is reported apart and excluded
  from every delta, from H2 and from the token stop rule, and the stage holds and asks before its readout is
  used.

**P1.**
- 2 or more of the 5 lost to content filter, Azure-side, or an unclassified row left unresolved (section 6):
  hold and ask.
- Regression: Astra more than 5 pp below Sol's lowest Foundry score on 2 or more of 0112fc9b (98.18),
  2ea2e5b5 (98.24) and 3baa0009 (72.77): hold and ask, with a per-item rubric diff. Not an automatic NO-GO.
- A projection above the whole-plan ceiling: stop and ask.

**P3 (only after GO).** Model-side failures above 10% of attempts in the first leg; stage cost per task above
1.5x the D1 projection; lost judge items (429): pause and ask.

## 12. Caps by stage

Booked approval figures, each approved separately by the owner. The P2 and later figures are placeholders
until the P1 readout.

| Stage | Cap (USD) | How it is made up |
|---|---|---|
| P0 | 15 | the diagnostic's reservation is 14.9625 (300,000 input tokens at 47.25 plus 10,000 output tokens at 78.75 per 1M, Astra's long tier x1.05) |
| P1 | 200 | grading reserve 30, attempt reserve 60 (at least Astra's 59.6925 in-flight bound), so attempts start while booked solve spend <= 110; the 2.00 narrative is inside the 30 |
| P2 Astra | 450 (placeholder) | grading reserve 70, attempt reserve 60, admit <= 320; revised after P1 as P1's booked solve per task x 20 x 1.3 + 70 + 60 |
| P2 Sol control | 200 (placeholder) | grading reserve 70, attempt reserve 30 (at least the 29.385 in-flight bound), admit <= 100 |
| P2 regrades | 100 in all (placeholder) | 15 / 33 / 39 / 13 for exp037 / exp039 / exp040 / exp041: USD 10 each plus 60 by catalogue rubric items (76 / 378 / 470 / 53 of 977), largest remainder |
| P2b | 500 Astra, 225 Sol (placeholders) | from P2's measured rates |
| P3 | about 1,500 per half (placeholder) | set at D1 |
| P4 | 250 | the Azure-side retry |

Whole-plan real-cost ceiling: USD 3,000. Any projection above it stops and asks.

Same-model sub-agent threads book the attempt reserve each (60 on Astra), so two threads and a few attempts
close P1's 110 admission line: a booking-rule stop, reported as one.

## 13. Operational order

- One one-line ask per paid step. A grade-run dry run before each paid grade (for a regrade, right after its
  approval and before the paid grade).
- exp049's solve runs after Astra's solve and never alongside a grade: it shares the judge's deployment.
- Dispatch once; never GitHub re-run.
- Each Astra and exp049 run's controls records (`sol_batch_controls_condition_a.json`, one per relay leg, in the
  run's `batch-results-<run id>` artifact) are downloaded and kept before that artifact's 30-day retention
  ends, and in any case by the stage's readout; the token measures and the reroute rule read nothing else.

## 14. Disclosures

- The 85 cut-off was chosen after Sol's panel means at cut-offs 80, 85 and 90 were printed.
- Sol's panel mean (80.27) and that no panel task is at or above 95 (the highest is 92.84) were seen before
  registration, and so was gpt-5.4's panel mean (72.49).
- The pool requires a judged Sol score: `e4f664ea-0e5c-4e4e-a0d3-a87a33da947a` was dropped (exp040,
  no_deliverables).
- The pool reads the published exp035 grade, not the 8-task exp035 parity regrade
  (`data/grades/_diagnostic/b2ed72124660d52d20ffb3af870fa308a3ebdf3b2bbe4aed9dc495f240ac4851/`). With the
  parity rows, 4 more tasks enter the pool (15d37511, 15ddd28d, 1aecc095, 9a8c8e28) and 2 panel members change
  (bf68f2ad and 19403010 become 15ddd28d and 9a8c8e28). The panel is not re-derived.
- The seed string `astra-headroom-v1:` was fixed in advance and not iterated.

## 15. Served-model notifications

A $0 loopback (Codex 0.147.0, a scripted local server, no network) showed that a response whose
`openai-model` header names the dated slug makes Codex send one `model/rerouted` notification per turn, for
example fromModel `gpt-6-astra`, toModel `gpt-6-astra-2026-09-03`, reason `highRiskCyberActivity` (for Sol,
toModel `gpt-5.6-sol-2026-07-09`), with a canned warning that names a gpt-5.2 fallback. The requests that
follow keep the requested slug, so this is benign. There is no notification when the header matches, is
absent, or only `x-ms-served-model` is present.

Each attempt row of a run's `sol_batch_controls` record carries `model_reroutes` (count, unreadable, pairs
with `dated_form_of_requested`) when the attempt saw such a notification, and no such key otherwise. No code
reads it for a stop or a booking; the operator rule in section 11 (every solve stage) reads its pairs whose
toModel is not the requested model's dated form.
