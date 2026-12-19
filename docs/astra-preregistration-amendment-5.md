# Astra pre-registration, amendment 5: the second judge's ceiling

Dated 2026-12-19. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 4
(`docs/astra-preregistration-amendment-1.md` to `-4.md`). All five are unchanged. This amendment records
how the second judge's first grade ended, registers the second grade, and fixes how the readout reads two
grades that may each stop partway. It changes no run, panel, primary judge, statistic or decision rule.

**What had been read when this was written.** Nothing here depends on any of it. Amendment 4 listed the
grades that existed then; by this amendment the following had also been published and read:

- exp048's primary grade (gpt-5.6-sol, all 20 tasks, committed 2026-12-19 07:56Z). Section 2 uses its
  booked cost.
- The second judge's 12 per-task scores on exp048 (run 50464206070's log).
- The four Sol panel regrades at run ordinal 2 (exp037, exp039, exp040, exp041; all 20 panel tasks).
  Amendment 4 recorded them as unread. Before this amendment, exp048's primary scores were compared with them
  descriptively. That is section 5's secondary comparator, not the primary comparator that section 8 reads.

So the exp048 judge gap on the overlap set could be computed before section 4 below fixed how that set is
read. exp049's grades did not exist yet.

## 1. What happened

exp048's second-judge grade (approval `EXP048_A63_R2`, config `exp048_a63`, USD 100) ran as
[run 50464206070](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50464206070).
The first three placements landed outside Azure and were refused before any model call.

- The fourth placement graded 12 of the 20 tasks in upload order.
- It then stopped at its ceiling: the next reservation would have passed USD 100.
- Step 8 exited 4 (`usd_ceiling_exceeded`). Grade-run's journal step, which runs on every outcome, then
  committed the run's journal (commit `501a6781`).
- By design, grade-run does not commit or publish a partial grade after a ceiling stop. It keeps the partial
  only in the run's grade artifact, and a later run cannot resume it.
- No grade file was published. The verify-published job checked the one commit the run pushed, the journal,
  and passed.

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

**Source.** Each second-judge grade's per-task score comes from its run's "Run grading" log, for both
grades, even one that finishes. Step 8 prints one line per finished task:
`[k/20] <task> -> <pct>% (<awarded>/<max>)`, with the task id cut to 8 characters and pct and awarded rounded
to 0.1. The cross-check accepts that rounding; primary-judge scores keep their unrounded values from the grade
files (section 7, item 4). The readout's run record keeps the verbatim lines with each run id, because job
logs expire under the repository's retention. A grade that finishes also publishes its complete file under
`data/grades/_repeats/run-002/`. The item-level partials stay in each run's grade artifact until it expires.
The first one, `grade-exp048_astra_head20` of run 50464206070, expires on 2027-01-18. Downloading an artifact
needs the owner's yes.

**Overlap set.** The tasks that have a finished line in both second-judge logs. A task that a ceiling stop
cut mid-way is not in it. Within it, each table follows section 7's rule: a task enters a comparison only
where every grade in that comparison judged it (section 6: the grade row has no error).

- be830ca0 is an Azure-side row on exp048 (`transport_error`, section 6). It is 0 on the fixed denominator
  and outside every judged-only figure until P4, so it is in no Astra-minus-Sol delta under either judge, and
  neither judge judged it on exp048's outputs. On exp049's outputs both judges may judge it, so it can enter
  the judge gap on Sol's outputs.

**Tables.** On the overlap set, under that rule, the readout gives amendment 4's three tables:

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
