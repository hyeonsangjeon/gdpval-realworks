# Astra pre-registration, amendment 7: the second judge on both P2 runs

Dated 2026-12-19. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 6
(`docs/astra-preregistration-amendment-1.md` to `-6.md`, dated 2026-12-18 and 2026-12-19). All of them are
unchanged. This amendment changes no rule, statistic, threshold, panel, run, cap or booking basis. It is the
later dated file that amendment 6, section 6, promised: it reports the comparison that amendment 5, section 4,
fixes for the gpt-6.3-astra second judge, now that both of its grades have ended. It decides nothing.

## 1. Runs read

| Run | Config | Outputs graded | How it ended |
|---|---|---|---|
| grade-run [50464206070](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50464206070) | `exp048_a63`, approval `EXP048_A63_R2`, run ordinal 2 | exp048_astra_head20 at revision `3194c699e9805305dfec291a6bab265d4a985d68` | 12 of 20 tasks, then the USD 100 ceiling (amendment 5, section 1); journal commit `501a6781` |
| grade-run [50511549996](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50511549996) | `exp049_a63`, approval `EXP049_A63_R2`, run ordinal 2 | exp049_sol_ctl20 at revision `be5134e92223595e8e4c57b573b8be62364c2052` | 12 of 20 tasks, then the USD 100 ceiling; journal commit `05375181` |

exp049's second-judge grade began grading at 16:35 UTC on 2026-12-19 and printed its twelfth score line at
19:18 UTC. Step 8 then stopped with exit code 4, reason `usd_ceiling_exceeded`: the next reservation would have
passed USD 100. As amendment 5, section 1, describes for exp048:

- Grade-run's journal step committed the run's journal,
  `data/grades/_combined_usd/exp049_sol_ctl20/_repeats/run-002/run-50511549996-1.combined_usd.jsonl`.
- No grade file was published. The item-level partial is kept only in the run's grade artifact,
  `grade-exp049_sol_ctl20`, which has 30-day retention. It expires on 2027-01-18; downloading it needs the
  owner's yes (amendment 5, section 4).

The primary (gpt-5.6-sol) grades are the ones amendment 6, section 1, lists: grade-runs 50437647468
(`exp048_v2_sol_max`) and 50481289939 (`exp049_v2_sol_max`).

## 2. The readout

The readout is `scripts/astra_p2_readout.py` in full mode, unchanged since amendment 6, with both second-judge
logs. It ran offline in the CI image. The record is in `batch-runner/docs/run_records/astra_p2_readout_20261219/`:

- `second_judge_logs/exp049_a63.run-50511549996.run-grading.lines.txt`: the log lines it reads, selected as
  for exp048.
- `p2_readout_both_judges.json` and `p2_readout_both_judges.txt`: its output.
- `commands.md`, section 2b: the exact command and the digests.

Run on the full job log instead of the kept lines, the readout prints the same stdout, byte for byte. Every
primary table matches `p2_readout.txt`, byte for byte. The new output only adds exp049's money row, exp049's
log table and the comparison below.

**Overlap set.** From the readout: "The overlap set holds 12 of 20 tasks: the first 12 in upload order, not a
random sample. Delta tasks (all four grades judged): 11."

- Both runs stopped after the same twelfth task, ab81b076. So the overlap set is tasks 1 to 12 of the panel's
  upload order, and tasks 13 to 20 have no second-judge score.
- be830ca0 is outside the deltas. It is Astra-side Azure (section 6), and the readout classes its exp048
  second-judge row `no_deliverables` from the primary grade row of the same outputs (the log has no error
  flag; step 8 printed 0.0% (0.0/77)). On Sol's outputs both judges judged it, so it enters the judge gap on
  exp049's outputs (amendment 5, section 4).

**(a) Per task.** Primary scores are from the grade files (2 dp). Second-judge scores are from the logs:
step 8 prints them to 1 dp. Judge gap is gpt-6.3-astra minus gpt-5.6-sol on the same outputs.

| k | Task | exp048 Sol judge | exp048 6.3 judge | exp049 Sol judge | exp049 6.3 judge | Gap, Astra's outputs | Gap, Sol's outputs |
|---|---|---|---|---|---|---|---|
| 1 | b7a5912e | 79.47 | 79.60 | 81.32 | 80.90 | 0.13 | -0.42 |
| 2 | 1752cb53 | 51.97 | 53.50 | 50.14 | 50.70 | 1.53 | 0.56 |
| 3 | a46d5cd2 | 92.67 | 91.00 | 88.15 | 88.10 | -1.67 | -0.05 |
| 4 | 90edba97 | 72.72 | 70.50 | 66.46 | 70.50 | -2.22 | 4.04 |
| 5 | be830ca0 | azure_side | no_deliverables | 80.45 | 75.30 | not judged | -5.15 |
| 6 | b1a79ce1 | 88.68 | 84.00 | 89.72 | 80.50 | -4.68 | -9.22 |
| 7 | 76d10872 | 69.26 | 67.60 | 74.43 | 67.70 | -1.66 | -6.73 |
| 8 | 0ec25916 | 83.49 | 78.60 | 89.25 | 81.20 | -4.89 | -8.05 |
| 9 | 46b34f78 | 83.74 | 82.80 | 87.44 | 82.40 | -0.94 | -5.04 |
| 10 | ce864f41 | 91.38 | 86.90 | 79.38 | 81.20 | -4.48 | 1.82 |
| 11 | b39a5aa7 | 90.65 | 91.10 | 85.81 | 80.70 | 0.45 | -5.11 |
| 12 | ab81b076 | 89.62 | 80.10 | 90.38 | 84.80 | -9.52 | -5.58 |

No row is flagged partial (a printed maximum below the task's whole rubric).

**(b) Astra minus Sol, under each judge.** Same 11 tasks (all of the above except be830ca0). Section 7's
bootstrap: `random.Random(20261217)`, 100,000 resamples, the 5,000th smallest.

| Judge | n | Mean (pp) | LB (pp) |
|---|---|---|---|
| gpt-5.6-sol | 11 | 1.02 (exactly 1117/1100) | -1.51 (-831/550) |
| gpt-6.3-astra | 11 | 1.55 (exactly 17/11) | -0.35 (-39/110) |

These 11 tasks are the first 12 in upload order less be830ca0 (task 5). The gpt-5.6-sol figure here is a
subset of P2's primary statistic (n 19, mean 1.82, LB 0.15; amendment 6, section 2), not a replacement for it.

**(c) Judge gap (gpt-6.3-astra minus gpt-5.6-sol) on each model's outputs.**

| Outputs | n | Mean gap (pp) |
|---|---|---|
| exp048_astra_head20 (Astra) | 11 | -2.54 |
| exp049_sol_ctl20 (Sol) | 12 | -3.24 |

The two gaps read different task sets: exp049's includes be830ca0.

## 3. The dependence rule

Amendment 4, section 4, as amendment 5, section 4, applies it to the overlap set: if the two judges' mean
deltas differ in sign, or by 5 pp or more, the readout says that the P2 result depends on the judge.

- The rule is **not triggered**. Both means are positive (1.02 and 1.55).
- They differ by exactly 53/100 pp (0.53): the difference of the two exact means above, under 5.
- The readout's `depends_on_the_judge` is `false`, and it prints no dependence line.

## 4. Booked spend of the two second-judge grades

From each run's committed journal, booked on `astra_list_20261216` (gpt-6-astra's Global Standard list times
1.05, amendment 4, section 3). These are booked figures only. No real-spend figure is read or implied.

| Config | Journal | Booked (USD) | Ceiling (USD) | Left under the ceiling |
|---|---|---|---|---|
| `exp048_a63` | `run-50464206070-1.combined_usd.jsonl` | 99.01528427 | 100 | 0.98471573 |
| `exp049_a63` | `run-50511549996-1.combined_usd.jsonl` | 99.71535936 | 100 | 0.28464064 |

- Unattributed spend is 0 in both journals.
- Each total includes what was booked on task 13, bf68f2ad, before the stop cut it: 6.71852775 for exp048 and
  2.27181639 for exp049. Neither run printed a score for task 13.
- The readout's total for the basis, both grades together, is 198.73064363. The approved total was USD 200
  (amendment 4, section 3).

## 5. What it decides

Nothing. Sections 7 and 8 read only the gpt-5.6-sol grades of all 20 tasks. P2's verdict stays **gray** as
amendment 6, section 2, reads it. P2b goes ahead as amendment 6, section 5, sets it out, with no second judge.
Neither stopped grade is re-run: amendment 5, section 3, for exp048; amendment 4, section 5 (each grade is
dispatched once), for exp049. This amendment registers no further second-judge grading.

## 6. Disclosures

- **Timing.** Amendment 6 was committed at 18:42 UTC on 2026-12-19, after the owner's P2b yes. exp049's
  second-judge grade was still running then and had printed 8 of its 12 score lines. Step 8 stopped at 19:21
  UTC; the run's last job (verify-published) finished at about 19:24 UTC.
- **What was read while it ran.** The session that ran the grades read no exp049 second-judge score line
  before it downloaded the job log at about 19:28 UTC, after the run ended. Its run follower printed only the
  dispatch, the approval and the end. One check of the log at 18:04 UTC printed only a count of score lines,
  0, because the `gh` CLI gives no job log while a run is in progress. This record cannot show whether anyone
  viewed the run's page on GitHub while it ran.
- **First readout.** The job log was downloaded after the run ended. A working readout first printed this
  comparison from it at about 19:29 UTC on 2026-12-19. That was before the pull request carrying amendment 6
  (#855) merged at 20:41 UTC. Amendment 6 was not changed after that.
- **Seen before this file.** Everything amendment 6, section 7, lists, including exp048's second-judge scores
  on 12 tasks (amendment 5).
- **November scores.** The P2b extension's scores from November (exp042) are in published grades. This
  readout reads the panel's 20 tasks only and does not print them. No readout of this plan has.
- **Judge family.** gpt-6.3-astra is a later version in the same family as the model under test (amendment 4,
  section 6).
- **Coverage.** The overlap set is the first 12 tasks of 20 in upload order; the 11 delta tasks are those 12
  less be830ca0. Neither is a sample of the panel.
- **Precision.** Second-judge scores carry step 8's 1 dp rounding.
