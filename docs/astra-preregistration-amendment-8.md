# Astra pre-registration, amendment 8: P2b's readout

Dated 2026-12-20. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 7
(`docs/astra-preregistration-amendment-1.md` to `-7.md`, dated 2026-12-18 to 2026-12-20). All of them are
unchanged. This amendment changes no rule, statistic, threshold, panel or booking basis. It records P2b's
readout as sections 6, 7, 8 and 11 read it, and what that decides.

## 1. Runs read

| Stage | Run | Notes |
|---|---|---|
| exp050_astra_ext25 solve | batch-run [50541641769](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50541641769) (leg 1, 16 tasks) and [50559763455](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50559763455) (leg 2, 9 tasks) | both at main `becc35c65b36112911de0359e7bee8074fcfe5ba`, 2026-12-19 21:25 UTC to 2026-12-20 03:04 UTC. Published as `HyeonSang/exp050_astra_ext25` at revision `785f585902754e710c289525b10973a41a46c3f0`; result pull request #857. |
| exp050 grade | grade-run [50599556670](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50599556670), config `exp050_v2_sol_max` | at main `5b156f7b`, 08:02 to 13:33 UTC; its first two dispatches, 50599171800 and 50599330108, were refused outside Azure at USD 0. Published as commits `375462fb` (journal), `dd1f58b3` (grade and cost ledger) and `d8620527` (auto-analysis). verify-published failed on one ledger row (section 5). |
| exp051_sol_ctl25 solve | batch-run [50575365114](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50575365114) (leg 1, 20 tasks) and [50590578793](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50590578793) (leg 2, 5 tasks) | both at main `becc35c6`, 03:23 to 07:33 UTC, after exp050's solve ended and with no grade running (section 13). Published at revision `a59c1c9f672a3685528687a29fd777efea6a6163`; result pull request #858. |
| exp051 grade | grade-run [50633198301](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50633198301), config `exp051_v2_sol_max` | at main `d8620527`, 13:46 to 18:56 UTC; its first three dispatches, 50632501037, 50632700243 and 50632921396, were refused outside Azure at USD 0. Published as commits `c4cf1e88` (journal), `90497e07` (grade and cost ledger) and `0bffbc22` (auto-analysis). verify-published passed. |

Each grade had a passing dry run first (50598793235 for exp050, 50598807875 for exp051; section 13). The two
self reports are held by their revisions and digests, not copied: exp050's `self_report.json` sha256
`feecabb2027631f6b118a1e79f21fc3b4cc2a75d15fd854229a1ae992e538879`, exp051's
`8e6bb458458b2851c73f2fd271e695af4bb06fab671f4ae16dc8444d16401047`, both from the leg 2 `batch-results`
artifacts.

## 2. P2b's readout

The readout is `scripts/astra_p2b_readout.py` (pull request #856, unchanged since) in full mode, run offline
in the CI image over the committed grades and journals, the four stage readouts and the seven controls
records. Its output, the two new stage readouts, the four new controls records, both stage reports (byte for
byte from their result pull requests) and the exact commands are kept in
`batch-runner/docs/run_records/astra_p2b_readout_20261220/`.

**Gates.** P2's pairs, recomputed, match amendment 6, section 2 (n 19, mean 863/475, LB 283/1900) and the
committed `p2_readout.json` (statistic, per-task deltas, exclusions, the gray decision and all seven
inputs). One grader across all four grades: true. Every controls record is complete from the first leg, in
order, with a row for every attempted task, and each stage readout's measures agree with them. The
extension's frozen order matches section 4's digests.

**The extension.** Rows 1 to 20 are the panel, as amendment 6, section 2, lists them.

| # | Task | Astra (exp050) | Sol (exp051) | Astra minus Sol | Outcome |
|---|---|---|---|---|---|
| 21 | 76418a2c | 91.94 | 60.63 | +31.31 | judged |
| 22 | 87da214f | 84.26 | 84.19 | +0.07 | judged |
| 23 | 4520f882 | 50.63 | 39.11 | +11.52 | judged |
| 24 | 11dcc268 | 57.36 | 64.65 | -7.29 | judged |
| 25 | c44e9b62 | 86.80 | 88.36 | -1.56 | judged |
| 26 | 4b894ae3 | 74.04 | 71.73 | +2.31 | judged |
| 27 | 7bbfcfe9 | 53.30 | 56.04 | -2.74 | judged |
| 28 | 0fad6023 | 77.20 | 85.68 | -8.48 | judged |
| 29 | 27e8912c | 59.43 | 55.66 | +3.77 | judged |
| 30 | a4a9195c | 84.15 | 83.34 | +0.81 | judged |
| 31 | f9f82549 | 93.03 | 95.45 | -2.42 | judged |
| 32 | bb863dd9 | 60.82 | 59.69 | +1.13 | judged |
| 33 | 83d10b06 | 89.05 | 81.32 | +7.73 | judged |
| 34 | a74ead3b | 55.88 | 95.88 | -40.00 | judged |
| 35 | 7d7fc9a7 | 91.24 | 88.00 | +3.24 | judged |
| 36 | 61f546a8 | 0 | 55.93 | excluded | Astra Azure-side: `transport_error`, no deliverable; booked 8.37261863 (`settled_partial`) |
| 37 | c2e8f271 | 85.49 | 82.84 | +2.65 | judged |
| 38 | a73fbc98 | 94.25 | 94.19 | +0.06 | judged (section 6 below: 34 of Sol's 63 items excluded) |
| 39 | c6269101 | 68.24 | 77.42 | -9.18 | judged |
| 40 | c7d83f01 | 93.72 | 88.53 | +5.19 | judged |
| 41 | 4c18ebae | 88.48 | 0 | excluded | Sol content filter (`content_filtered`), no deliverable; model-side, never retried |
| 42 | b5d2e6f1 | 91.15 | 73.94 | +17.21 | judged |
| 43 | b3573f20 | 91.89 | 83.78 | +8.11 | judged |
| 44 | 6dcae3f5 | 87.25 | 92.52 | -5.27 | judged |
| 45 | ec591973 | 79.29 | 76.56 | +2.73 | judged |

**Section 7, the cumulative 45.** n = 42: be830ca0 and 61f546a8 are Astra Azure-side and 4c18ebae is a Sol
content-filter stop, and section 6 leaves all three out of the judged-only figures, so they are not judged
for both. Mean delta **1.32 pp** (exactly 2771/2100), **LB -1.15** (-2423/2100), `random.Random(20261217)`,
100,000 resamples, the 5,000th smallest. Astra is higher on 27 tasks and lower on 15. A separate script that
reads the four grade files directly gives the same n, mean and LB (run record, `commands.md` section 3).

**Section 8, P2b.** **NO-GO.** The mean is below +3 pp and the LB is not above 0; both conditions fail. No
stop rule holds the readout (below), so the outcome is NO-GO as well.

Information only, as the readout prints it:

| Figure | Value |
|---|---|
| The extension alone (n 23) | mean 0.91, LB -3.42 |
| The extension mean the cumulative needed (amendment 6, section 3) | at least 3.90 with all 25 judged; at least 3.98 with the 23 judged for both |
| exp050, fixed 25 / judged-only | 75.56 / 78.70 (24 judged) |
| exp051, fixed 25 / judged-only | 73.42 / 76.48 (24 judged) |
| Astra, cumulative 45, fixed / judged-only | 76.50 / 80.06 (43 judged) |
| Sol, cumulative 45, fixed / judged-only | 76.34 / 78.07 (44 judged) |
| Fixed-denominator difference (no LB) | extension 2.14, cumulative 0.17 |
| Secondary: Astra minus November (exp042), section 5 | n 43, mean 1.55, LB -0.25; P2's panel drift beside it 0.62 |

**Section 11, as read for P2b.**

| Rule | exp050 (Astra) | exp051 (Sol) | Scope |
|---|---|---|---|
| Booked solve per task above USD 10.60 | max 9.10, mean 4.73: clear | - | next stage |
| Tokens per task outside 1.5x of Sol's baseline | cached input 1,140,469 per task, below the band (1,229,693 to 2,766,808): **triggered**; uncached input and output inside | - | next stage; H2 |
| Minutes per task above 15.6 | 11.63: clear | - | next stage |
| Sub-agent threads | none | - | H2 and the token rule |
| Azure-side: 3 or more within 10 minutes | 61f546a8 alone: clear | none | readout |
| Timeouts above 10% of attempts | 0 of 25: clear | - | readout |
| Content filter: 3 or more in the run's 25 tasks | 0: clear | 1 (4c18ebae): clear | readout |
| USD or Sol gate refusals | none | none | readout |
| Served-model reroutes | none | none | readout |

The token rule's scope is the next stage and H2, so it is reported and does not hold the readout. It is the
same direction as P2's cached-input miss (amendment 6, section 2): Astra reads fewer cached tokens per task
than Sol's baseline.

**Money against each run's approved cap (section 12; amendment 6, section 5).**

| Run | Solve (basis) | Grading (basis) | Committed | Cap |
|---|---|---|---|---|
| exp050_astra_ext25 | 118.13552368 (`astra_list_20261216`) | 72.21504218 (`tenant_observed_20261126`) | 192.35056586 | 315 |
| exp051_sol_ctl25 | 55.03937817 (`tenant_observed_20261126`) | 64.85914597 (`tenant_observed_20261126`) | 121.89852414 | 180 |

Both are within their caps. The USD 3,000 whole-plan check prints undetermined, as P2's did, because no
`--plan-cost` figure was given; no stage of this plan follows P2b (section 3 below).

## 3. What it decides

- **H1 is shown false.** Section 1 names "the n=45 look failing its rule" as one of the two ways H1 is
  shown false. It failed.
- **The plan stops at P2b.** Section 8 allows no further extension. P3 runs only after GO (section 11), so
  P3, P4 and an Astra 220 do not run: section 1's purpose runs the 220 only if Astra beats Sol on the
  headroom panel (section 8). D2 is not reached, so nothing changes about the default model.
- **H2.** Its band is missed on cached input, below it, on exp050 as on P2's runs. Uncached input and
  output are inside. With no next stage, this is reported and decides nothing further.
- **H3** needs Astra's 220 first attempts and is not tested.
- There is no second judge for P2b (amendment 6, section 5). No grade of this plan is re-run.

## 4. The cumulative statistic in context

- Look 2 of a two-look plan reads P2's 19 pairs again with 23 more; it is not a fresh test (section 9).
- The panel and the extension come from the headroom pool (exp035 below 85). The delta is not projected onto
  the 220 (section 5).
- Codex with Astra against Codex with Sol, not the bare models (section 3).

## 5. exp050's verify-published failure

verify-published on grade-run 50599556670 failed one check: `verify_cost_ledger.py`'s partial-cause check
found one ledger row, of 3,201, with integer zero for every token count (`reported_zero_usage`). It is a
gpt-5.6-sol judge call on task 4c18ebae, item `47b68dd3`, at 12:40:51 to 12:40:58 UTC, with missing reason
`price_missing`. The combined USD journal booked that call's whole reservation, 0.18973500, as spent
(ticket `g2737`, abandon with reason `usage_unreported`), so spend is not under-counted. The task's score is
not affected: all 50 of its items were decided by the judge, none excluded, and the task's `usage_complete`
is true; item `47b68dd3` took three judge calls. The schema, payload, published and aggregation checks
passed. This is the same task and item as exp041's zero-usage row, which the owner accepted on 2026-11-28
with the same reading: kept red, no ledger repair, no regrade
(`batch-runner/docs/run_records/sol220_readout_20261128.md`, "exp041 발행 검증 실패"). It is kept red here on
the same terms.

## 6. Items excluded inside judged tasks

Section 6 classes a task grader-side only when every item is excluded; these tasks stay judged, and their
`pct` is over the items that were scored.

- **a73fbc98, exp051.** 34 of 63 items, all visual, are `judge_error` with no judge call: the task's visual
  budget was exceeded (`task_visual_budget_exceeded:required_calls=136,cap=112`). Sol's 94.19 is over the 29
  other items (43 of 87 points); its full-denominator figure is 46.55. Astra's exp050 grade of the same task
  stayed inside the budget (68 render calls) and scored all 63 items, 94.25. Without this task, the
  cumulative mean would be 1.35 (n 41), still below +3.
- **4b894ae3.** 4 of 17 items excluded in exp050 and 5 of 17 in exp051, all decided by the judge.

## 7. Disclosures

- **Seen before this readout.** Everything amendments 6 and 7 list. exp050's grade was on main from 13:31
  UTC on 2026-12-20, with its auto-analysis, before exp051's grade started; exp051's grade reads nothing of
  exp050. While checking exp050's verify-published failure, during exp051's grade, the session that ran the
  grades read exp050's grade for 4c18ebae (its score, 88.48, and its items) and the excluded-item count on
  4b894ae3. It first printed exp051's per-task scores at about 19:01 UTC, after that run ended (18:56 UTC),
  and ran the readout at about 19:02 UTC.
- **November scores.** The extension's November (exp042) scores are in published grades. A separate
  session, opened from the one that ran this plan to plan an article, reported that it had read one of them
  (the spring-bazaar task, a73fbc98) in material for the article, before this readout. The session that ran
  the readout did not see that score before the readout printed it and opened none of the article session's
  files. November scores enter only section 5's secondary comparator, which decides nothing.
- **Grade artifacts.** No P2b grade artifact was downloaded; the readout reads the committed grades only.
- **No grade was re-run** (section 13), including exp050's after its verify-published failure.
