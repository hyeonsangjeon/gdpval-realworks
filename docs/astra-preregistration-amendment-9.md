# Astra pre-registration, amendment 9: the Astra 220 completion

Dated 2026-12-21. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 8
(`docs/astra-preregistration-amendment-1.md` to `-8.md`, dated 2026-12-18 to 2026-12-21). All of them are
unchanged. P2b's verdict stands as amendment 8 records it: NO-GO, and H1 is shown false. This amendment adds a
measurement after the plan's decision stages. It changes no rule, statistic, threshold, panel, booking basis or
earlier run, and it decides nothing about H1.

## 1. The owner's decision

On 2026-12-21 the owner asked for gpt-6-astra's own score on the full 220. The point is the score itself, not a
220 run gated on beating Sol. This replaces D-1 b ("run the full 220 only if Astra beats Sol on the hard tasks")
for this measurement only. The ask that followed quoted:

- the 45 P2 and P2b tasks reused;
- the other 175 tasks solved and graded with the same setup and judge;
- one infrastructure retry round;
- USD 1,750 for all of it, on the booking basis.

The owner answered "보내".

## 2. The 175 tasks

The 45 P2 and P2b tasks (exp048_astra_head20's 20 and exp050_astra_ext25's 25) are already solved by gpt-6-astra
with the plan's setup and graded by the plan's Sol judge. The other 175 are the base corpus order (the row order
`core.repo_bootstrapper.CANONICAL_ORDERED_TASK_IDS_SHA256` fixes, as
`grading_configs/regrade_exp003_v2_sol_max_score_excluded.yaml` lists it) with those 45 removed. They are split
into the first 88 and the last 87, so that each run fits its relay legs. exp036's five fixed tasks are among
them: P1 (exp047_astra_fixed5) solved them once, and they are solved again here with P2's setup.

| Run | Tasks | Ordered task ids sha256 | sha256 of the ids joined by newlines | Catalogue rubric items |
|---|---|---|---|---|
| exp052_astra_rest88 | first 88 | `08d42dd64c2bde9d96dc6c12c2edde23a89bde86186d7ca2ffdb2f8b08fac442` | `8c3705b8cc3b07735a5a7aac426d90d96002f4175d0e0264a75f0730d9de7e1f` | 4,240 |
| exp053_astra_rest87 | last 87 | `d1be17dce4912ce6574775f0c0d00ad957a3d64f3a0de4d93010598a3ac32c31` | `923a016b255eaa24c8677627268be496ee72890226bd55a4419b0ebb80b8e396` | 4,046 |

The task lists are in the two experiment files, in this order. With the 45 they make the 220 once each.

## 3. Runs and caps

Both runs copy exp048_astra_head20's setup, as exp050 did: the same Codex, held single-slug Astra catalog, effort,
window, prompt, retry budget, booking bases and judge config template, apart from identity and tasks. Both are
registered and approved together in `sol_batch_controls.RUNS` and `sol_batch_grading.APPROVALS`.

The rates come from P2 and P2b's committed combined USD journals and Sol-judge grades:

- **Booked Astra solve:** 95.85844753 + 118.13552368 = 213.99397121 for 45 tasks, 4.7554 per task.
- **Sol-judge grading:** 61.12558074 + 72.21504218 = 133.34062292 for the 2,033 rubric items those grades judged,
  0.06559 per item. exp048 judged 922 and exp050 1,111. be830ca0's 55 items and 61f546a8's 79 had no
  deliverables and were never judged.

Each run is capped as follows:

- **Solve budget:** the per-task rate x the run's tasks x 1.1, plus P2's attempt reserve of 60, rounded up to
  the next USD 5.
- **Grading reserve:** the per-item rate x the run's catalogue rubric items x 1.15, plus the 2.00 narrative,
  rounded up to the next USD 5.
- **Ceiling:** the two added together.

The margins are smaller than P2b's 1.3. Runs of 88 and 87 tasks average out more than 25 did, and the runs
share one approved total with the retry round.

| Run | Solve figure | Grading figure | Ceiling | Solve budget | Grading reserve | Attempts start while booked solve <= |
|---|---|---|---|---|---|---|
| exp052_astra_rest88 | 418.48 x 1.1 = 460.32 | 278.09 x 1.15 + 2.00 = 321.81 | USD 850 | 525 | 325 | 465 |
| exp053_astra_rest87 | 413.72 x 1.1 = 455.09 | 265.37 x 1.15 + 2.00 = 307.17 | USD 830 | 520 | 310 | 460 |

The two ceilings sum to 1,680 of the USD 1,750 the owner approved. The retry run is registered in its own $0
pull request once both grades have ended, and its ceiling is 1,750 less what exp052 and exp053 committed. That
leaves at least USD 70 for it, and about USD 370 at the expected rates.

Before this amendment, the plan had booked about USD 846 across P0 to P2b, the second-judge grades and the panel
regrades. If every new run reaches its ceiling, the plan's total stays under D-8's USD 3,000.

## 4. Operational order

1. exp052's solve.
2. exp053's solve, after exp052's and never beside it, so one Astra stream runs at a time. exp052's Sol-judge
   grade may run beside it: an Astra solve does not share the judge's deployment.
3. exp053's grade, after exp052's.
4. The retry run. It covers every task of exp048, exp050, exp052 and exp053 whose attempt ended Azure-side, as
   section 6 classes them, including be830ca0 and 61f546a8. Each such task is solved once more with the same
   setup and graded by the same judge. Model-side ends (content filter, timeout, attempt budget) are not
   retried; they score 0.
5. The composite, as exp042 was built for Sol: each task's score from its last graded attempt.

Section 11's stop rules apply to each run as they did to P2b's. Grading-environment approval stays delegated for
this plan's grades (D-12).

## 5. What is read

- **Astra's 220 score, on the fixed denominator of 220:** every task counts, and a task with no judged score
  counts 0.
- **The judged-only mean.**
- **Outcome classes,** as section 6 defines them.

Both scores are set beside the Sol 220 composite, exp042, graded by the same judge config template. The
comparison is descriptive: there is no threshold and no decision. The 45 reused tasks were solved on 2026-12-19
and 2026-12-20; the 175 are solved from 2026-12-21. The 45 come from the headroom pool (exp035 pct below 85), so
they are harder than the corpus average. The composite holds every one of the 220 tasks once, so the mixture
does not bias the 220 score.

## 6. Disclosures

- This stage was decided after P2b's readout and after Astra's scores on the 45 were known. It tests nothing that
  those scores could have been tuned to: the 175 tasks follow from the base order, and the setup is exp048's,
  unchanged.
- The caps are on the booking basis (`astra_list_20261216` for Astra's solve, `tenant_observed_20261126` for the
  judge rows). The booked solve figure sits above token counts priced at Azure's list rates, because the basis
  adds a 1.05 margin and books uncached input at the higher of the input and cache-write rates.
