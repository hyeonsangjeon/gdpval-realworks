# gpt-6.2-astra pre-registration, amendment 3: the tasks of the one retry round

Dated 30 December 2026, before the first request of this round.

**In short.** We give the AI model gpt-6.2-astra the 220 office tasks of GDPval, OpenAI's public set, in three runs:
exp060, exp061 and exp062. Another AI model, the judge, scores the files that it hands in by a checklist. A few tasks
end without an answer because Azure, the cloud that runs the model, or our own setup fails. One more run,
exp064_a62_retry, solves each of these once more. This note names them. It also says when that run is sent, what it may
cost and when it stops.

[Amendment 2](astra62-preregistration-amendment-2.md) asked for this note in its section 4 and explains the words. Its
rules hold here, and this file edits no earlier one. **What counts:** the new answer, whatever it scores. A task that is
lost again, for any reason, counts 0. There is no second round. The new scores count in the figures for the 220 only.
The figures of the three runs themselves do not change. be830ca0 is the only one of exp060's 45 tasks that is solved
with the answer key, the checklists and the official answers, out of the model's reach.

## 1. The tasks

Every task that the three runs lost through Azure or our own setup is here, and no other. A task that never started may
join if the owner of this project says so (section 4 of amendment 2). Each lost task stands with its line in the job
log. The words after the cross say how the attempt ended.

- `be830ca0-b352-4658-a5bd-57139d6780ba`, lost in exp060, GitHub run
  [51241561422](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51241561422), 2026-12-23T04:50:45 UTC.
  The connection to Azure broke while the answer was coming in.

  ```
  [sol-batch] be830ca0 attempt 1: booked 8.02521300 (settled_partial); app-server window 1000000; last request input tokens 24690; tier short at 24690; solve spend 18.47020392 ✗ the Codex turn failed: stream disconnected before completion: Transport error: network error: error decoding response body, mem=211MB
  ```

- `68d8d901-dd0b-4a7e-bf9a-1074fddf1a96`, lost in exp061, GitHub run
  [52275072679](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52275072679), 2026-12-28T12:49:39 UTC.
  Azure's server said that it was overloaded or not ready yet.

  ```
  [sol-batch] 68d8d901 attempt 1: booked 9.52310772 (settled_partial); app-server window 1000000; last request input tokens 34381; tier short at 34381; solve spend 220.30032654 ✗ the Codex turn failed: stream disconnected before completion: The server is overloaded or not ready yet. Please try again later., mem=214MB
  ```

- `94925f49-36bc-42da-b45b-61078d329300`, lost in exp062, GitHub run
  [52445192416](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52445192416), 2026-12-29T04:18:45 UTC.
  The connection to Azure broke while the answer was coming in.

  ```
  [sol-batch] 94925f49 attempt 1: booked 8.82011676 (settled_partial); app-server window 1000000; last request input tokens 27422; tier short at 27422; solve spend 152.79241992 ✗ the Codex turn failed: stream disconnected before completion: Transport error: network error: error decoding response body, mem=211MB
  ```

All 220 tasks started, so none joins this list for the reason that it never did.

**Not solved again:** 4c18ebae of exp060 and 22c0809b of exp061. Azure's content filter stopped both answers, and by our
rules that is the model's loss. The same holds for e4f664ea and 1bff4551 of exp062. One answer has no score although
the model handed in its files: 7de33b48 of exp062. Our grader found none of the file types that it looks for there, and
gave the judge nothing. That is our loss, but one of the judging and not of the solving. It is not solved again either.

**Where the lines are kept.** The line of 68d8d901 is in [the list of lost tasks](astra-lost-tasks.json). exp060's own
record gives the cause for be830ca0 and 4c18ebae, and their lines are in section 5 of [the notes on that
run](../batch-runner/docs/run_records/astra62_head45_readout_20261224/commands.md). The line of 22c0809b is in [the
readings of exp061's stop
signs](../batch-runner/docs/run_records/astra62_rest175_search_20261229/stop_signs/exp061_a62_rest88.after-part-7.json),
and those of 94925f49, e4f664ea and 1bff4551 are in [the readings of
exp062's](../batch-runner/docs/run_records/astra62_rest175_search_20261229/stop_signs/exp062_a62_rest87.after-part-6.json).

## 2. When it is sent

1. exp061 and exp062 are both solved and judged, or stopped for good.
2. The list and the ceiling in this file are final. Our code holds the owner's approval and the ceiling in two places,
   its list of solves and its list of judgings. While the first holds no approval, the code refuses to start the solve.
   While either of them holds none, it refuses to start the judging. Both are filled in by one change, and a test keeps
   them alike.
3. One small request shows that the model's address answers, and that the version is still gpt-6.2-astra-2026-11-17. If
   it is another one, nothing is sent until the owner has decided.
4. The solve is sent once. Its settings are exp062's, and the answer key is closed as it was there. Each task gets the
   full 30 minutes. Within the run it is started again only if Azure refused it for rate or if the attempt never began,
   and it gets at most four attempts.
5. The stop signs are read (section 4). Then the new answers, be830ca0's too, are searched for content of the answer key
   by the rule for all the others (section 7 of amendment 2). We publish the counts, and for each attempt the table of
   the places outside the task's folder that the model's commands named.
6. After a free rehearsal that calls no model, the answers are judged once.

## 3. What it may cost

**The ceiling is USD 600, for solving and judging together.** It is what exp061 and exp062 leave of USD
1,500, down to the next 5. The owner of this project approved the 1,500 on 27 December 2026 at 15:12 UTC, for both
solves, both judgings and this round (section 9 of amendment 2). All sums here are booked dollars, each for solving,
judging and the short text about the run. exp061 booked 484.82 and exp062 414.40. That leaves 600.77.

**The round needs at least the sum in this table.** It follows from the number of tasks and the items of their
checklists. If less than that is left, the owner is asked before the round is sent.

| | For any list | For the 3 tasks above, with 172 items |
|---|---|---|
| Solving: exp061's 275.15 booked for 88 tasks, x the tasks x 1.25 | 3.91 per task | 11.73 |
| + four attempts that Azure refuses at the first request, at 48 each | 192.00 | 192.00 |
| + 48 held back for one attempt | 48.00 | 48.00 |
| Together, up to the next 5 | | **255** |
| Judging: exp060's 114.36 booked for 2,062 items, x the items, + 2.00 for a short text about the run | 0.0555 per item + 2.00 | 11.54 |
| Up to the next 5 | | **15** |
| The least that the round needs | | **270** |

- **Most of this sum is a reserve and not a forecast.** At the rates in the table the 3 tasks above book about 21: 9.38
  for solving and 11.54 for judging. These are averages, and long tasks book more.
- **Why four refused attempts,** and not three as for exp061 and exp062. Azure can refuse one task four times, and that
  books 192. If no money were left for another task, that one would never start, and the 220 would stay incomplete
  (section 4 of amendment 2). With this sum every task starts, even if Azure refuses one of them four times and each of
  the others books a quarter more than exp061's average.
- **How the ceiling is split.** The judging keeps the sum of its row, and the solve gets all the rest. Attempts start
  while booked solving is at most that rest less 48. An attempt that has started is not stopped for money. The judging
  may also use what the solve leaves.
- **What our code does not stop.** It checks each run against its own ceiling only. So once this ceiling is set, nothing
  more is sent for exp061 and exp062, although our code still shows 755 and 745 for them. A second dispatch of exp064
  would count from 0. Whoever sends the run checks first that none has been sent.

## 4. When it stops

If one of the signs in section 8 of amendment 2 is met, neither a next part nor the judging is sent until the owner has
decided. That section leaves it to this note to say when the retry round stops. For a handful of tasks we change this:

| Sign | In the retry round |
|---|---|
| Cost, tokens, time | These averages stop nothing. The figures are read and published |
| **New:** tasks lost again, whoever's loss it is | Stop and ask at 2 or more, if that is at least half of the tasks started |
| **New:** an answer with little work in it | Stop and ask at any answer made with fewer than 5,000 output tokens |
| Every other sign of amendment 2 | As it is there |

- **Why a sign for tasks lost again.** The signs for our 30-minute limit and for the model's losses need at least 3
  cases, and here that is every task. If two of the three are lost again, that may point to a fault in our
  setup, a bad hour at Azure or something in these tasks. We look for it before the judging is paid for.
- **Why the averages stop nothing.** Tokens are the pieces of text that a model reads and writes. Their averages move
  too much over so few tasks. We drew five tasks at random, many times, from those of exp061 that gpt-6-astra has
  answered too. In about 35 of 100 draws the tokens were outside the limits of amendment 2. exp061 itself was outside
  after its second and third part, because of cached input, the text that a model is sent again at every step, and ended
  inside. The draws are in [a test](../scripts/__tests__/test_stop_signs.py). Time needs no limit of its own here: no
  attempt runs longer than 30 minutes, and one that reaches them counts as lost. The ceiling holds the cost.
- **Why a sign for an answer with little work.** Without the averages, nothing else would show a broken setup that hands
  in nearly empty files. Of the 129 answers of exp060 and exp061 none was made with fewer than 10,752 output tokens, and
  of gpt-6-astra's 213 none with fewer than 5,394.
- **Three more things hold the run** without a sign, as in amendment 2: a part that died, a report of another context
  window, and a sign that cannot be read.
- **No decision brings a second round.** The owner can have the answers judged or stop there. If they are not judged,
  the 220 stay incomplete, and we give no average over all 220.
- **If no task gets an answer,** there is nothing to judge. The job ends in red, no result is published, and each task
  counts 0. Our program for the figures cannot read such a run yet, because it asks for a grade. It would need a change,
  and we would name that change beside the figures (section 6 of amendment 2).
- **If the money for solving runs out,** because Azure refuses many requests, the tasks after that never start. They are
  not lost, and the 220 stay incomplete without them (section 4 of amendment 2).

## 5. What was known when this was written

- **The stop signs in section 4 were written on 29 December 2026.** exp060's scores were public by then. We also knew
  which tasks exp061 had lost, and what each of its attempts had used and booked. exp061 was being judged and exp062 was
  being solved. No score of either was public.
- **The list follows from the job logs alone.** No score has a part in it.
- **The ceiling was fixed on 30 December 2026.** exp061 and exp062 were judged by then, and their scores were public: 86
  of 88 tasks with an average of 83.87, and 83 of 87 with 86.51. No task of the list had a new answer. The list had been
  the same since 29 December, and the ceiling follows from the sums above.
- **What the round can change.** Each task can raise the average over all 220 by less than half a point. None can lower
  it, because a lost task counts 0 there. The average over the tasks with a score can move either way.
