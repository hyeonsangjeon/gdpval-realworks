# Astra pre-registration, amendment 4: a second judge for P2

Dated 2026-12-19. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1, 2 and 3
(`docs/astra-preregistration-amendment-1.md` to `-3.md`). All four are unchanged. This amendment adds a second
judge to P2. It changes no run, panel, primary judge, statistic or decision rule.

## 1. Why, and what the owner chose

The pre-registered judge is gpt-5.6-sol at max (section 3). Sol also solves the primary comparator,
exp049_sol_ctl20. A judge may score answers from its own model more kindly. The same-week Sol control and the
run-ordinal-2 regrades do not measure this: they measure judge drift and judge noise. If the effect exists, it
works against Astra.

On 2026-12-19 the owner asked to switch the judge to gpt-6.3-astra. The reply set out two options: keep
gpt-5.6-sol as the primary judge and add gpt-6.3-astra as a second judge, or replace the primary judge. It
also noted that an Astra-family judge may score Astra's answers more kindly, which pushes towards GO, and
that the judge would change after P1's scores had been seen. The owner chose the first ("둘 다", both).

## 2. What the second judge grades

- **exp048_astra_head20** (all 20 panel tasks), from the published revision
  `3194c699e9805305dfec291a6bab265d4a985d68`, at run ordinal 2. Config `exp048_a63`; approval
  `sol_batch_grading.EXP048_A63_R2`.
- **exp049_sol_ctl20** (all 20), at run ordinal 2, once exp049 is published. A later pull request registers it
  the same way, pinned to that revision.

Each config is exp035's template (`sol_batch_grading.TEMPLATE`) with exactly four values changed: the judge
model and deployment, and the visual-perception model and deployment, all set to `gpt-6.3-astra`. The
preflight holds every other key of the judge block and every other template block byte for byte. That
includes effort max, finalization effort max, the tools and caps, the rubric, the grader, the prompt and the
output template.

- **Model:** gpt-6.3-astra, version 2026-12-11. A control-plane read on 2026-12-19 (azure-deployment-capacity
  run [50432835087](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50432835087); no model call)
  found the deployment in the CI Foundry resource. It is Global Standard, with declared limits of 1,000
  requests and 1,000,000 tokens per minute.
- **Audio:** audio perception stays gpt-audio-1.5. Microsoft Learn's page on models sold by Azure (updated
  2026-12-16) says Foundry accepts only text and images for gpt-6.3-astra at launch, not audio or video.
- **Effort:** the same page does not list gpt-6.3-astra's effort levels. If the first call refuses `max`, the
  grade stops and that is reported. It is not re-run at another effort without the owner.
- **Where the grades go:** each pins the whole published run, so it is a complete grade under
  `data/grades/_repeats/run-002/`. The dashboard reads only top-level grades, so neither grade appears there,
  and neither replaces the primary grade.

## 3. Booking

The Azure Retail Prices API had no meter for gpt-6.3-astra on 2026-12-19 (service Foundry Models; gpt-6-astra
and gpt-6.2-astra meters are listed). So the second judge's rows book on `astra_list_20261216`, gpt-6-astra's
Global Standard list times 1.05. Section 10's held record is unchanged.

| Per 1M tokens, short tier | Input | Cached input | Cache write | Output |
|---|---|---|---|---|
| gpt-6-astra list | 10.00 | 1.00 | 12.50 | 50.00 |
| booked (list × 1.05) | 10.50 | 1.05 | 13.125 | 52.50 |
| gpt-6.2-astra list, for reference | 8.00 | 0.40 | 10.00 | 40.00 |

The booked rates are above gpt-6.2-astra's list on every meter. Microsoft describes 6.2 and 6.3 as cheaper
than gpt-6-astra. So the ceiling over-counts rather than under-counts. Audio keeps its stand-in.

The registry pairs a judge with its bases (`JUDGE_BOOKING_BASES`):

- A gpt-5.6-sol approval cannot book on the Astra basis.
- A gpt-6.3-astra approval books only on it.
- The admission refuses to size any request from a known judge on another judge's basis.

Each grade has its own ceiling, separate from every P2 cap in amendment 3. On 2026-12-19 the owner approved
USD 100 for each ("좋아"), USD 200 in all. The estimate behind it is about USD 55 a grade: P1's grade booked
about USD 0.023 an item on gpt-5.6-sol, and the stand-in rates are about 2.5 times the Sol rates.

## 4. What it decides

Nothing. Sections 7 and 8 read only the gpt-5.6-sol grades. The readout reports the second judge alongside
the primary:

- each task's score under both judges, for exp048 and exp049;
- the mean Astra minus Sol delta under each judge, each with section 7's bootstrap (same seed, same resample
  count);
- the judge gap (gpt-6.3-astra minus gpt-5.6-sol) on each model's outputs.

If the two judges' mean deltas differ in sign, or by 5 pp or more, the readout says that the P2 result depends
on the judge.

## 5. Operational order

Section 13 says exp049's solve never runs alongside a grade, "it shares the judge's deployment". This means
grades whose judge is gpt-5.6-sol. A gpt-6.3-astra grade uses another deployment, plus gpt-audio-1.5, which a
solve does not use. So it may run alongside exp049's solve. A dry run still comes before each paid grade.
Each grade is dispatched once.

## 6. Disclosures

- The second judge was added after P1's scores and exp048's solve outcome (19 of 20 tasks completed) had been
  seen. No P2 grade of exp048 or exp049 existed then.
- The P2 regrades of exp037, exp039 and exp040 had finished, but their scores had not been read.
- gpt-6.3-astra is a later version in the same family as the model under test (gpt-6-astra, 2026-09-03).
