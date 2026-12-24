# Astra pre-registration, amendment 15: the retry round, its tasks and its ceiling

Dated 2026-12-24. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 14, and edits
none of them. Amendment 9 promised one retry round for gpt-6-astra's 220 and said that it is registered once both grades
have ended. They have, so this file fixes the round's tasks and its ceiling before its first request. It changes no
rule and no published figure, and it decides nothing about H1.

## 1. The twelve tasks

Every first attempt of exp048, exp050, exp052 and exp053 that ended on a fault of Azure's is in the round, and nothing
else is. The order is the first attempts' own: exp048, exp050, exp052, exp053. "Section" without a file's name means
the pre-registration's.

| # | Task | First run | What ended it | Counted as Azure's by |
|---|---|---|---|---|
| 1 | `be830ca0-b352-4658-a5bd-57139d6780ba` | exp048 | `transport_error` | section 6 |
| 2 | `61f546a8-c374-467f-95cc-d0d9b5656eb6` | exp050 | `transport_error` | section 6 |
| 3 | `99ac6944-4ec6-4848-959c-a460ac705c6f` | exp052 | `transport_error` | section 6 |
| 4 | `24d1e93f-9018-45d4-b522-ad89dfd78079` | exp052 | HTTP 408 | amendments 13 and 14 |
| 5 | `dfb4e0cd-a0b7-454e-b943-0dd586c2764c` | exp052 | stream disconnected, idle timeout | section 6 |
| 6 | `a45bc83b-22f9-4def-8d89-9c5661b2b86f` | exp052 | HTTP 408 | amendments 13 and 14 |
| 7 | `2fa8e956-7b35-4c13-95dc-027f02be318b` | exp052 | `transport_error` | section 6 |
| 8 | `9a8c8e28-ce76-408b-83c3-488422892e58` | exp052 | request timed out | amendment 13 |
| 9 | `c94452e4-39cd-4846-b73a-ab75933d1ad7` | exp052 | high demand | section 6 |
| 10 | `a941b6d8-4289-4500-b45a-f8e4fc94a724` | exp052 | request timed out | amendment 13 |
| 11 | `e996036e-8287-4e7f-8d0a-90a57cb53c45` | exp052 | high demand | section 6 |
| 12 | `6d2c8e55-fe20-45c6-bdaf-93e676868503` | exp053 | high demand | section 6 |

- Ordered task ids sha256: `2f83cdd179e2b7e9eb70dfbc2d8733e3ad886e059c5277a44b08d1cea978838f`.
- sha256 of the ids joined by newlines: `681a53fb0e767e9b4bab010564adc247e9161185bcb2c98f00f49ebd819a347c`.
- Catalogue rubric items: 608.

The four `transport_error` rows were recorded by the run itself. The other eight were looked up in the job log, and
`docs/astra-lost-tasks.json` holds each one's line. exp053 lost no task to "request timed out" or HTTP 408.

**Thirteen other tasks have no score, and they stay zeros:**

| Why | Tasks |
|---|---|
| Our own limit of 1,800 seconds | d025a41c, 3a4c347c, 5e2b6aab, ef8719da, 0e386e32 |
| The content filter | e4f664ea, 1bff4551 |
| No file was delivered | 2696757c |
| The grader could not choose the file to judge | 8079e27d, 46fc494e, 8077e700, 7de33b48 |
| The grader could not open the delivered file, so it judged no rubric item | 5d0feb24 |

Section 6 files the last five under the grader's side. It grades such a task again only in a paid regrade that the
owner is asked for on its own. This round solves none of them again, and no regrade is registered.

## 2. The run and its ceiling

exp056_astra_retry copies exp053_astra_rest87's setup and judge, as every run of the 220 copies exp048's. Amendment 9,
section 3 sets the ceiling: 1,750 less what exp052 and exp053 committed. A run's committed figure is its booked solve,
the 2.00 narrative and its grade, as its last combined USD journal closes.

| | USD |
|---|---|
| Approved for the completion, this round included | 1,750.00 |
| exp052_astra_rest88 committed | 607.53144564 |
| exp053_astra_rest87 committed | 532.43671651 |
| Left | 610.03183785 |
| **Ceiling, down to the USD 5 below** | **610** |
| Grading reserve: 0.06559 x 608 x 1.15 + 2.00 = 47.86, up to the next USD 5 | 50 |
| Solve budget: all the rest | 560 |
| Attempts start while booked solve is at most (one attempt reserve of 60 less) | 500 |

**This is what is left, not a forecast.** At the first attempts' rates (4.57 per task to solve, 0.0517 per judged rubric
item) the round books about USD 90. The room is there for attempts that book more than they use. One that is cut off
also books the request it left in flight: the twelve lost attempts booked 11.78 each. One that Azure refuses at its
first request books the whole 60 (amendment 12, section 5), so a task that is refused that way four times books 240. Two
such tasks could close the gate on the tasks after them. A task that the gate refuses stays a zero, and no second round
could take it.

Section 12's 250 for P4 was a placeholder, and amendment 9's rule stands in its place. The plan's total stays under
D-8's USD 3,000: about 846 before amendment 9, 1,139.97 for exp052 and exp053, and 610 at most here make about 2,596.

## 3. The owner's approval

The run is registered under the approval of 2026-12-21: "보내", to an ask that named one infrastructure retry round and
USD 1,750 for all of it (amendment 9, section 1). Section 4 says why the owner was asked once more before the run is
sent. That the four timeouts are in the round is the owner's decision of 2026-12-22, "다시 푸는 게 나을 것 같아. 애저에서 끄는
거니까." (9a8c8e28 and a941b6d8, amendment 13), and of 2026-12-23, "둘 다 추천. 1번 추천, 2번 추천." (24d1e93f and a45bc83b,
amendment 14). Both registries,
`sol_batch_controls.RUNS` and `sol_batch_grading.APPROVALS`, quote these answers.

**The one line of section 4, asked and answered.** On 2026-12-24 the owner was told which two stop rules were met and
what they rest on, that about USD 90 is expected, that the ceiling is the 610 left of the 1,750, that the 220's average
can rise by at most 5.45 points and cannot fall, and that a task cut off again stays a zero. The question was whether to
solve and grade the twelve tasks once more on these terms. The owner answered on 2026-12-24 shortly before 03:20 UTC:
"재시도도해" ("Do the retry as well"). This paragraph was added after that answer and before the run was sent.

## 4. Order and stop rules

**Two of section 11's stop rules are met, so the owner is asked once more.** Both act on the next stage, and this round
is that stage:

| Rule | exp052 | exp053 | What it asks for |
|---|---|---|---|
| Booked solve per task above USD 10.60, read on the highest attempt as P2b's readout does | 17.60 (5e2b6aab) | 20.19 (0e386e32) | stop and re-size |
| Cached input tokens per task outside 1,229,692.6 to 2,766,808.4 | 829,417.8 | 803,642.1 | re-estimate and re-ask before the next stage |

- Neither says that this round will cost more. All twelve attempts above 10.60 in the two runs were cut off, by Azure or
  by our own limit, and each booked the request it left in flight. The averages, 4.93 and 4.11, are under section 11's
  estimate of 5.30. Astra also read fewer cached tokens than Sol in exp048 and exp050 (amendments 6 and 8).
- The new size and the new estimate are section 2's. The ask is one line: the twelve tasks once more, up to USD 610,
  about 90 expected. **exp056 is not sent before the owner has answered it.**
- The other rules for every Astra stage are clear in both runs. The bookings are in the runs' published reports. The
  tokens are in their controls records, which are not in the repository yet.

**The order.**

- The run is sent once (section 13). Before that, two things are checked by hand: no earlier solve of exp056 is queued,
  running or has reached its model step, and its dataset holds no `self_report.json`.
- No other solve is due: the last two, exp058's and exp060's, ended on 2026-12-23. An Astra solve may run beside a grade
  (amendment 9, section 4).
- Grades run one at a time, each after a dry run. When this was written exp057's was final, exp058's was running and
  exp060's was next. exp056's comes after its own solve and after those two.

**During the run.**

- Section 11's stop rules apply, as amendment 9 says. In a run of twelve, two timeouts at our own limit are more than
  10% and so hold the stage. Three content-filter stops do too.
- Each task gets one new attempt with the full limit. A task is started again only if Azure refused it for rate or if
  the attempt never began, four attempts at most, as in every run (section 3). An attempt that never began books
  nothing.
- If Azure, our own limit or the content filter ends a task's last attempt, or if that leaves no file, the task stays a
  zero. There is no second round.

## 5. Disclosures

- **This was written after all four grades were final and public.** 195 of the 220 first attempts have a score. They
  average 84.62, and 75.01 with the other 25 as 0. None of the twelve had a score to look at.
- **What the round can change.** With unjudged tasks as 0 it can raise the 220's average or leave it where it is, by at
  most 5.45 points (12 of 220). The average over judged tasks can move either way. The composite shows the first
  attempts and the scores with the retry side by side.
- **The grade run that closed exp053's journal is red.** GitHub run 51403727272 graded and published. The check after it
  failed (`task_coverage` and `legacy_counters`): the grade counts 162 calls for task 552b7dd0, and its cost ledger
  holds 161. No money is missing: the ledger holds 9,844 calls, and so do the run's three USD journals together. So the
  532.43671651 in section 2 stands.
- **The days differ.** These twelve first attempts ran between 2026-12-18 and 2026-12-22 (UTC). The round runs on
  2026-12-24 or later.

## 6. What enforces it

- `sol_batch_controls.RUNS` pins the ordered list. A solve or a grade of any other list is refused before a request.
- `scripts/compose_full220.py` refuses the composite if the round leaves out a loss of Azure's or holds another task.
  It asks for a look-up of the first attempts only. This round's own losses are looked up by hand and added to
  `docs/astra-lost-tasks.json` before anything is composed (amendment 13, section 3).
- `batch-runner/tests/test_astra_retry_registration.py` recomputes the ceiling, the averages and which tasks have no
  score from the committed grades and journals. Of the 20 tasks without a file it reads the cause of eight from
  `docs/astra-lost-tasks.json`. The other twelve causes, the four `transport_error` rows and the first eight zeros of
  section 1's second table, are typed into the test from the runs' published reports. `scripts/compose_full220.py
  --retry-list` reads those reports, and on 2026-12-24 it printed these twelve tasks in this order.

**Nothing in the code stops a second dispatch.** It would start its count at 0, solve the twelve again and publish over
the first result. The approval also admits a grade at any run ordinal. So "once" is kept by hand (section 4). What the
run does not use of the 610 lapses when its grade is final. exp052 and exp053 are closed: nothing more is sent under
their 850 and 830, which both registries still show.
