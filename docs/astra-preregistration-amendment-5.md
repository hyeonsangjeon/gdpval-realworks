# Astra pre-registration, amendment 5: the second judge's ceiling

Dated 2026-12-19. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 4
(`docs/astra-preregistration-amendment-1.md` to `-4.md`). All five are unchanged. This amendment records
how the second judge's first grade ended, registers the second grade, and fixes how the readout reads two
grades that may each stop partway. It changes no run, panel, primary judge, statistic or decision rule.

It was written after the first grade's 12 per-task scores were visible. Nothing here depends on them.

## 1. What happened

exp048's second-judge grade (approval `EXP048_A63_R2`, config `exp048_a63`, USD 100) ran as
[run 50464206070](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50464206070).
The first three placements landed outside Azure and were refused before any model call.

- The fourth placement graded 12 of the 20 tasks in upload order.
- It then stopped at its ceiling: the next reservation would have passed USD 100.
- Step 8 exited 4 (`usd_ceiling_exceeded`) and committed its journal (commit `501a6781`).
- By design, grade-run does not commit or publish a partial grade after a ceiling stop. It keeps the partial
  only in the run's grade artifact, and a later run cannot resume it.
- The verify-published job passed: nothing was published.

## 2. Why amendment 4's estimate missed

Amendment 4 estimated about USD 55 a grade. It took P1's booked cost per item under gpt-5.6-sol and scaled
it by the stand-in rate ratio. Two things were larger than assumed:

- **The panel's items cost more to grade than P1's.** exp048's primary grade (gpt-5.6-sol) booked about
  2.7 times P1's cost per item.
- **On the same 12 tasks, the second judge booked about 2.9 times the primary judge.** Two causes:
  - The stand-in rates are about 2.5 times the Sol rates (amendment 4, section 3).
  - About half as much of its input was served from cache.

  Input tokens were about the same under both judges. gpt-6.3-astra wrote fewer output and reasoning tokens.

At that ratio, one complete second-judge grade of the panel books about USD 180.

## 3. The owner's decision

On 2026-12-19 the owner kept both ceilings as approved ("그대로"). The owner noted that a difference between
the judges is information in itself.

- **exp048:** the 12-task partial grade stands. It is not re-run.
- **exp049:** exp049_sol_ctl20's second-judge grade is registered as amendment 4 said. It is approval
  `EXP049_A63_R2`, config `exp049_a63`, at run ordinal 2, USD 100, booking on `astra_list_20261216`. It is
  pinned to the published revision `be5134e92223595e8e4c57b573b8be62364c2052` and to all 20 tasks.
  - The config is exp048's repeat config with only the names and the pinned run changed.
  - It may also stop at its ceiling.

Both runs upload the 20 tasks in the same order (ordered-list sha256 `7605c7d1…`). Step 8 grades in that
order. So each grade, finished or stopped, covers a prefix of the same list.

## 4. How the readout reads the second judge

**Source.** Each second-judge grade's per-task score comes from its run's "Run grading" log. Step 8 prints
one line per finished task: `[k/20] <task> -> <pct>% (<awarded>/<max>)`. A grade that finishes also
publishes its complete file under `data/grades/_repeats/run-002/`. The item-level partials stay in each
run's grade artifact until it expires. The first one, `grade-exp048_astra_head20` of run 50464206070,
expires on 2027-01-18. Downloading an artifact needs the owner's yes.

**Overlap set.** The tasks that both second-judge grades finished.

- A task that a ceiling stop cut mid-way is not in it.
- be830ca0 is reported on its own line, not in the overlap means. Astra produced no output for it, so it
  scores 0 under every judge. Under the primary judge it still counts as 0 (decision D-4).

**Tables.** On the overlap set, the readout gives amendment 4's three tables:

- each task's score under both judges, for exp048 and exp049;
- the mean Astra-minus-Sol delta under each judge, with section 7's bootstrap (same seed, same resample
  count);
- the judge gap on each model's outputs.

**Stating coverage.** The readout says how many of the 20 tasks the overlap set holds. It also says that the
set is the first tasks in upload order, not a random sample.

**Dependence rule.** Amendment 4's rule applies to the overlap set: if the two judges' mean deltas differ in
sign, or by 5 pp or more, the readout says that the P2 result depends on the judge.

## 5. What it decides

Nothing. Sections 7 and 8 read only the gpt-5.6-sol grades of all 20 tasks.
