# Astra pre-registration, amendment 3: P1's readout and P2's caps

Dated 2026-12-18. This file names `docs/astra-preregistration.md` (dated 2026-12-17),
`docs/astra-preregistration-amendment-1.md` and `docs/astra-preregistration-amendment-2.md` (both dated
2026-12-18). All three are unchanged. This amendment changes no run, panel, rule or booking basis. It records
P1's readout as section 11 reads it, a web-access observation made before P2, and the P2 caps the owner
approved after P1, as section 12 provides.

## 1. P1's readout

Solve: batch-run [50319772092](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50319772092)
at main `41057f8c5879b2109ff3ade7849d91023188f45c`, 2026-12-18 14:55 to 15:21 UTC, one relay leg. The first
dispatch, run 50319562558, was placed outside Azure; the placement guard refused it before any model call and
sent the same dispatch again. Published as `HyeonSang/exp047_astra_fixed5` at revision
`bbe64749533e99ce96c87a411921773ce1d4827f`. Grade: grade-run
[50335641906](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50335641906), config
`exp047_v2_sol_max` (gpt-5.6-sol judge at effort max), committed under `data/grades/`.

The readout is `scripts/sol_stage_readout.py --measures` over that grade, the revision's `self_report.json`
(sha256 `7d2f72fccf475dde9f7e25562ef39c2fe13dd6331197bf2d012bfece25555460`) and the run's controls record. The readout, the controls record and the run's stage report
(byte for byte from its result pull request) are kept in
`batch-runner/docs/run_records/astra_p1_readout_20261218/`. The `self_report.json` is not copied there: the
repository keeps a self report only as a part a composed report pins, so this one is held by the revision
above and the digest here.

| Task | Astra (P1) | Sol on Foundry: exp036 regrade; Sol 220 | Outcome |
|---|---|---|---|
| 02aa1805 | 73.47 | 94.13; 98.54 | judged; a critical item failed |
| 0112fc9b | 99.77 | 98.18; 99.24 | judged |
| 2ea2e5b5 | 0 | 98.24; 99.71 | Azure-side: the response stream ended before completion ("error decoding response body"), no deliverable. Not retried: the retry list covers rate limits and turn-start failures only. |
| 3baa0009 | 69.91 | 72.77; 73.93 | judged |
| 0818571f | 18.78 | 0; 88.73 | judged; a critical item failed |

Mean 52.39 over the five (fixed denominator), 65.48 over the four judged.

Section 11, as read for P1:

| Rule | Observed | Result |
|---|---|---|
| P1 losses: 2 or more of 5 to content filter, Azure-side or unresolved unclassified | 1 Azure-side (2ea2e5b5); content filter 0, unclassified 0 | not triggered |
| P1 regression: more than 5 pp below Sol's lowest Foundry score on 2 or more of 0112fc9b, 2ea2e5b5, 3baa0009 | 2ea2e5b5 only (the Azure-side zero); 0112fc9b +1.59, 3baa0009 -2.86 | not triggered |
| Timeouts above 10% of attempts | 0 of 5 | not triggered |
| Served model | 0 `model/rerouted` notifications; no sub-agent threads | not triggered |
| Booked solve per task: above USD 10.60, stop and re-size | mean 3.63, max 11.00 (2ea2e5b5: the in-flight bound booked for the request that disconnected, not a measured charge) | triggered: re-sized (section 3) |
| Tokens per task (parent thread, controls record) outside the 1.5x band | uncached input 39,911.6 (band 66,691.9 to 150,056.9); cached input 306,926.8 (1,229,692.6 to 2,766,808.4); output 19,886.8 (25,764.5 to 57,970.1): all three below | triggered: re-estimated and re-asked (section 3) |
| Minutes per task above 15.6 | mean 5.3 | not triggered |

The token band is drawn from the Sol 220's first attempts; P1's five fixed tasks are not that set. The
largest request input was 52,797 tokens, and every turn was priced at the short tier. The readout also
prints the Sol plan's stage rules R1 to R4; its R2 (infrastructure losses at most 8% of a stage) is false at
1 of 5. That rule is the Sol plan's; this plan's P1 loss rule is the one in the table.

## 2. Web access, observed before P2

On 02aa1805, 3baa0009 and 0818571f, Astra's deliverables say their public sources could not be reached, and
its access log on 02aa1805 records DNS failures and refused outbound connections. The Codex sandbox
(`workspace_write`) gives the solver no direct network, for Sol and Astra alike, and exp047's experiment file
and sandbox steps are exp036's apart from the model. Sol's exp036 deliverable for 02aa1805 also says the
direct IEPA endpoint was unavailable, yet lists 10 well rows recovered from an "IEPA-derived extract"; the
task ships no reference files.

What gave Sol that data, and whether Astra did not call Codex's remote web search or the deployment did not
serve it, cannot be told from the records: the batch path keeps no Codex session transcript, and P1's
artifact holds none. Both held catalog entries declare `supports_search_tool` true.

This is disclosed, not acted on: no run, rule or catalog changes. P2's primary comparator, exp049, runs on
the same harness in the same week, so the difference is measured as part of the model axis (Codex with Astra
against Codex with Sol).

## 3. P2's caps

Section 12's rule for P2 Astra: P1's booked solve per task x 20 x 1.3 + 70 + 60 = 3.626 x 20 x 1.3 + 130 =
224.28, rounded up to USD 225. The owner was re-asked with this figure and the P1 readout, and approved P2 on
2026-12-18 at 17:49 UTC ("보내").

| Stage | Cap (USD) | How it is made up |
|---|---|---|
| P2 Astra, exp048_astra_head20 | 225 | grading reserve 70, attempt reserve 60, so attempts start while booked solve spend <= 95; the 2.00 narrative is inside the 70 |
| P2 Sol control, exp049_sol_ctl20 | 200 | as registered: grading reserve 70, attempt reserve 30, admit <= 100 |
| P2 regrades | 100 in all | as registered: 15 / 33 / 39 / 13 for exp037 / exp039 / exp040 / exp041 |

`sol_batch_controls.RUNS` and `sol_batch_grading.APPROVALS` carry these figures. The readout's projection for
exp048 from P1's five tasks: booked solve mean 73, p90 94; grading 23 for the panel's 977 rubric items; one
relay leg and one grading chunk. Each same-model sub-agent thread books 60 on top of its turn; P1 had none.
Section 13's order holds: Astra's solve first, exp049's after it and never beside a grade, and a grade-run
dry run before each paid grade.

## 4. Not established by P1

- Quality on the panel: P1 is an operations and no-regression gate on five tasks.
- Whether Astra's lower token use holds on the panel.
- What caused the web-access difference in section 2.
