# Astra pre-registration, amendment 6: P2's readout, P2b's approval and caps

Dated 2026-12-19. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 5
(`docs/astra-preregistration-amendment-1.md` to `-5.md`, dated 2026-12-18 and 2026-12-19). All of them are
unchanged. This amendment changes no rule, statistic, threshold, panel or booking basis. It records P2's
readout as sections 7, 8 and 11 read it, the re-estimate section 8 asks for before P2b, the owner's P2b
approval, and P2b's runs and caps as sections 4 and 12 provide.

## 1. Runs read

| Stage | Run | Notes |
|---|---|---|
| exp048_astra_head20 solve | batch-run [50391863819](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50391863819) (leg 1, 16 tasks) and [50418127214](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50418127214) (leg 2, 4 tasks) | leg 1 at main `1b2127f94959c12f945ebb25af959a113cd20878`; leg 2's first dispatch, 50417985546, was placed outside Azure and the placement guard sent it again at USD 0. Published as `HyeonSang/exp048_astra_head20` at revision `3194c699e9805305dfec291a6bab265d4a985d68`; result pull request #851. |
| exp048 grade | grade-run [50437647468](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50437647468), config `exp048_v2_sol_max` | its first dispatch, 50437438911, was refused outside Azure at USD 0 |
| exp049_sol_ctl20 solve | batch-run [50462984638](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50462984638), one leg | at main `77718bcc692f007b68410ce1e80295a231d46369`, 2026-12-19 08:07 to 11:15 UTC. Published at revision `be5134e92223595e8e4c57b573b8be62364c2052`; result pull request #853. |
| exp049 grade | grade-run [50481289939](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50481289939), config `exp049_v2_sol_max` | ended 2026-12-19 15:55 UTC |
| Sol panel regrades, run ordinal 2 | [50397657995](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50397657995) (`exp037_panel_r2`), [50402450121](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50402450121) (`exp039_panel_r2`), [50416955210](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50416955210) (`exp040_panel_r2`), [50433764262](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50433764262) (`exp041_panel_r2`) | the November outputs, graded again on this tree |
| Second judge, run ordinal 2 | [50464206070](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50464206070) (`exp048_a63`), [50511549996](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50511549996) (`exp049_a63`) | exp048's stopped at its USD 100 cap after 12 of 20 tasks (amendment 5); exp049's was still running when this file was written (section 6) |

The two self reports are held by their revisions and digests, not copied: exp048's `self_report.json`
sha256 `5fb4dd9749a1c12c37f6dbe581f63c824f8a1d3b8c7b5a815ab1b1ac176ccf6e`, exp049's
`4b7c31e766f5b5ceb973a0115dae0249873f9c7103e9ecf59a299388ece4ce24`. Both are the copies in the runs'
`batch-results-<run id>` artifacts; their git blob ids match the files at the revisions above.

## 2. P2's readout

The readout is `scripts/astra_p2_readout.py` (added with this amendment) in full mode, run offline in the CI
image over the committed grades and journals, the two stage readouts (`scripts/sol_stage_readout.py
--measures`), the three controls records and exp048's second-judge log. Its output, the stage readouts, the
controls records, both stage reports (byte for byte from their result pull requests), the second-judge log
lines and the exact commands are kept in `batch-runner/docs/run_records/astra_p2_readout_20261219/`.

| # | Task | Astra (exp048) | Sol (exp049) | Astra minus Sol | Outcome |
|---|---|---|---|---|---|
| 1 | b7a5912e | 79.47 | 81.32 | -1.85 | judged |
| 2 | 1752cb53 | 51.97 | 50.14 | +1.83 | judged |
| 3 | a46d5cd2 | 92.67 | 88.15 | +4.52 | judged |
| 4 | 90edba97 | 72.72 | 66.46 | +6.26 | judged |
| 5 | be830ca0 | 0 | 80.45 | excluded | Astra Azure-side: the response stream ended before completion, no deliverable; the in-flight bound booked was 10.56 |
| 6 | b1a79ce1 | 88.68 | 89.72 | -1.04 | judged |
| 7 | 76d10872 | 69.26 | 74.43 | -5.17 | judged |
| 8 | 0ec25916 | 83.49 | 89.25 | -5.76 | judged |
| 9 | 46b34f78 | 83.74 | 87.44 | -3.70 | judged |
| 10 | ce864f41 | 91.38 | 79.38 | +12.00 | judged |
| 11 | b39a5aa7 | 90.65 | 85.81 | +4.84 | judged |
| 12 | ab81b076 | 89.62 | 90.38 | -0.76 | judged |
| 13 | bf68f2ad | 94.46 | 89.46 | +5.00 | judged |
| 14 | 4de6a529 | 66.27 | 63.47 | +2.80 | judged |
| 15 | 6a900a40 | 95.29 | 90.98 | +4.31 | judged |
| 16 | 6974adea | 76.59 | 75.05 | +1.54 | judged |
| 17 | ee09d943 | 76.80 | 68.31 | +8.49 | judged |
| 18 | 045aba2e | 80.03 | 80.00 | +0.03 | judged |
| 19 | 575f8679 | 89.69 | 88.31 | +1.38 | judged |
| 20 | 19403010 | 81.05 | 81.25 | -0.20 | judged |

**Section 7.** n = 19 (be830ca0 is Azure-side and excluded from every delta, section 6). Mean delta 1.82 pp
(exactly 863/475), LB 0.15 (283/1900), `random.Random(20261217)`, 100,000 resamples, the 5,000th smallest.
Astra is higher on 12 tasks and lower on 7.

**Section 8, P2.** Not NO-GO: the mean is not below 1.5 and Astra's model-side failures are 0 of 20. Not GO:
the mean is below 5. The verdict is **gray**. The D1 projection and the USD 3,000 check were not computed: GO
needs the mean first, and the owner has not yet said what counts as real cost for that ceiling.

Descriptive, not part of the rule:

- Fixed denominator of 20: Astra 77.69, Sol 79.99 (difference -2.30; be830ca0 counts 0 for Astra).
  Judged only: Astra 81.78 over 19, Sol 79.99 over 20.
- Astra minus the exp042 composite (November Sol): n 19, mean +1.43, LB -1.04. It contains drift.
- Judge drift (regrade at run ordinal 2 minus the November grade, section 5): n 20, mean +0.62.
- Sol solver noise (exp049 minus the regrade, section 5): n 20, mean -0.90.
- Both models' outcome classes: Astra 19 judged and 1 Azure-side; Sol 20 judged. Content filter, timeout,
  model-side, unclassified, harness gate and reroutes are 0 for both.

**Section 11, as read for P2.**

| Rule | Observed | Result |
|---|---|---|
| Booked solve per task above USD 10.60 | Astra mean 4.79, max 10.56 (be830ca0's in-flight bound, not a measured charge) | not triggered |
| Tokens per task (parent thread) outside the 1.5x band | uncached input 79,127.9 (band 66,691.9 to 150,056.9, inside); cached input 1,146,872.4 (1,229,692.6 to 2,766,808.4, below); output 40,396.0 (25,764.5 to 57,970.1, inside) | triggered: re-estimated and re-asked (sections 4 and 5) |
| Minutes per task above 15.6 | 11.3 | not triggered |
| Sub-agent threads | 0 | not triggered |
| Azure-side failures: 3 or more within 10 minutes | 1 in the stage | not triggered |
| Timeouts above 10% of attempts | 0 of 20 | not triggered |
| Content filter: 3 or more of 20, either model | 0 and 0 | not triggered |
| Harness gate stops | none | not triggered |
| A `model/rerouted` pair not to the requested model's dated form | none, either model | not triggered |

As at P1, the token band is the Sol 220's first attempts, not this panel. The largest request input was
184,303 tokens and every turn was priced at the short tier.

## 3. Before P2b: the paired SD and section 9

The paired SD of P2's 19 deltas is 4.56 (sample SD, ddof 1). It is not above 14.5, so section 8 asks for no new
false-GO figure before the owner's yes. Section 9's simulation, re-run at 40,000 runs per cell with t-based
bounds, reproduces the published table at SDs 6.5, 10 and 14.5 within 0.015 in every cell. At SD 4.56 (each
cell: the probability of GO, then the probability that P2b runs):

| Paired SD | true delta 0 | +1.5 | +3 | +5 | +8 |
|---|---|---|---|---|---|
| 4.56 | 0.00, 0.07 | 0.01, 0.50 | 0.50, 0.90 | 1.00, 0.50 | 1.00, 0.00 |

The owner was also shown figures that start from P2's own pairs (a normal approximation at SD 4.56, not a rule
of this plan): for the cumulative mean to reach +3 pp, the extension's mean must be at least about +3.90 pp;
that has a probability of about 0.01 if the true delta is +1.82 and about 0.16 if it is +3.

## 4. The owner's P2b approval

The one-line ask (2026-12-19, shortly before 18:00 UTC) said what P2b is, the +3 pp bar on 45 tasks, the
figures above, an expected booked cost of about USD 300, the caps Astra 315 and Sol 180, and recommended
closing at P2. The owner's first reply, "B2B도 지네.", was voice input; it was read as agreeing to close, and
noted so. Within minutes the owner corrected it: "P2B도 진행이라고" (P2b goes ahead too). Nothing was run,
merged or registered on the misreading, and the note was withdrawn. The owner's answer is P2b at the quoted
caps.

## 5. P2b: runs and caps

The runs are those the plan names, registered and approved with this amendment:

- `exp050_astra_ext25`: gpt-6-astra on the held Astra single-slug catalog, as exp048.
- `exp051_sol_ctl25`: gpt-5.6-sol on the held Sol single-slug catalog, the same-week control, as exp049.

Both run section 4's extension in its listed order (ordered task ids sha256
`fc2546f3db727ead132c900eaa4f741464e6867907ac9697790b243e0958cef7`), 25 tasks and 1,190 rubric items, on the
same Codex and harness as exp048 and exp049. Their grading configs, `exp050_v2_sol_max` and
`exp051_v2_sol_max`, are exp048's and exp049's apart from identity fields (gpt-5.6-sol at effort max). Booking
bases are section 10's. There is no second judge for P2b. Order (section 13): exp050's solve, then exp051's,
never alongside a grade; each grade after a dry run.

Section 12 sets P2b's caps "from P2's measured rates":

| Stage | Cap (USD) | How it is made up |
|---|---|---|
| P2b Astra, exp050_astra_ext25 | 315 | grading reserve 105 (exp048's grading per judged item, 0.0663, x 1,190 items x 1.3 = 102.6, plus the 2.00 narrative); attempt reserve 60, as P2; so attempts start while booked solve spend <= 150 (P2's booked solve per task 4.79 x 25 = 119.8; x 1.3 = 155.8) |
| P2b Sol control, exp051_sol_ctl25 | 180 | grading reserve 86 (exp049's 0.0541 per item x 1,190 x 1.3 = 83.7, plus 2.00); attempt reserve 30, as P2 (at least the 29.385 in-flight bound); admit <= 64 (1.916 x 25 x 1.3 = 62.3) |

The ask split Astra's 315 as solve 155.8, grading 96.8 and reserve 60; that grading figure used exp048's
grading per catalogue item (977), but be830ca0's 55 items were never judged. Using the judged items moves 6
from the admission line to the grading reserve. The ceiling the owner approved is unchanged. Expected booked
spend at P2's rates: Astra about 120 + 81, Sol about 48 + 66, about 315 together.

What P2b reads: section 7 over P2's pairs, then the extension's, in frozen order; GO if the mean delta is at
least +3 pp and LB > 0, otherwise NO-GO; no further extension. Section 11's Astra rules apply to exp050, and
its content-filter rule reads "3 or more in any later 25-task window" for either model.

## 6. The second judge so far

exp048's gpt-6.3-astra repeat judged 12 of 20 tasks before its cap (amendment 5). exp049's repeat was still
running when this file was written. The comparison amendment 5 fixes (tasks both repeats reached, be830ca0
apart) is added to the run record and reported in a later dated file. It decides nothing.

## 7. Disclosures

- Seen before the owner's P2b yes: everything in sections 2 and 3, the Sol panel regrades, and exp048's
  second-judge scores on 12 tasks. The extension's own scores from November (exp042) are in published grades;
  no readout of this plan has printed them.
- The misread first answer (section 4).
- P2's cached-input band miss (section 2) is answered by the re-estimated caps in section 5.
