# Astra pre-registration, amendment 17: the six marked tasks once more, with the answer key closed

Dated 2026-12-27. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 16, and edits
none of them. It registers one run, exp063_sol_marked6, and fixes how the run is read before its first request. It
changes no published figure and no rule, with one exception to a sentence of amendment 16 (section 5, reading a). It
decides nothing about H1, the claim that the pre-registration tested.

**What this is about.** We give AI models office tasks from GDPval, OpenAI's public set, and an AI grades the files that
they hand in by a checklist. By a mistake in our own setup the answer key lay on the machine that the models worked on,
and their commands could read it. The key is the checklists and our judge's quotes from the official answers. We found
content of it in seven published answers, and there may be more. The seven belong to six tasks, which we call marked,
and gpt-5.6-sol wrote all seven. The evidence is in [the
record](../batch-runner/docs/run_records/answer_key_on_runner_20261225.md), and [amendment
16](astra-preregistration-amendment-16.md) names the tasks. Since 2026-12-25 the key is closed while a model works ([how
it works](../batch-runner/docs/solver_key_lock.md)). When this was written no model had worked behind that lock.

**Words used here**

| Word | Meaning |
|---|---|
| Judge, grader | The judge is gpt-5.6-sol. It reads the files that were handed in and gives points for every item of the checklist. Our grader is the program around it: it picks the files that the judge reads and adds up the points |
| Score | The points that an answer got, as a percentage of the points on the items with a verdict |
| Codex | The command-line program that the models work through. A model can start a helper in it, a second session |
| exp036, exp037, exp041 and exp051 | The four runs of gpt-5.6-sol that hold the marked answers: 5, 25 and 10 tasks in November 2026, and 25 on 20 December |
| exp042 | gpt-5.6-sol on all 220 tasks in November, put together from exp037, exp039, exp040 and exp041 |
| exp059 | gpt-6-astra ("Astra") on all 220 tasks in December |
| exp060 | gpt-6.2-astra on 45 of the tasks in December |
| First attempts, retry | exp042 and exp059 solved each task once. The tasks that Azure, the cloud that runs the models, had refused or cut off were solved once more. That is the retry |
| Lower bound, interval | How far a difference could move if the tasks were drawn anew. In 95 of 100 tries it stays above the lower bound, and in 95 of 100 it stays inside the interval |
| H1, P2b | H1 was the claim that gpt-6-astra beats gpt-5.6-sol by a clear margin on harder tasks. P2b was its second test, on 45 tasks in December. It asked for 3 points and a lower bound above 0, got +1.32 and -1.15, and ended with a no (NO-GO). So H1 was shown false |
| Booking | What our own cost check counts for an attempt. It is not a bill |
| Leg | A run works in parts of at most 170 minutes. Each part has a fresh machine |

## 1. The question

**What does gpt-5.6-sol score in one more solve of each of the six marked tasks, with our copy of the answer key
closed?** Section 5 of the record says that only a new run could show what it scores on them without the key. This run
can close our copy only. The key has been public since February 2026, and the model may know some of it from its
training.

**What was known when this was written:**

- Every published score, and the averages without the marked tasks (section 6 of the record).
- Two scores of this model for these tasks that are not marked, both from November: 63.04 for a74ead3b (exp040) and
  90.36 for 6dcae3f5 (exp039). Reading a shows them too.
- What it did with 02aa1805 through GitHub Copilot, which hid the key. In three runs (exp043, exp044 and exp045) it
  handed in no file. In the fourth (exp046) it reached the web and scored 98.66. In exp063 its commands have no web.
  **So 02aa1805 may well end without a file.** That would say that the model gave no answer without the web. It would
  not measure what the key was worth.

## 2. The six tasks

They stand in the order of the full list of 220.

| # | Task | What it is about | Marked in | Marked score |
|---|---|---|---|---|
| 1 | `a74ead3b-f67d-4b1c-9116-f6bb81b29d4f` | two lessons for a parent | exp051 | 95.88 |
| 2 | `6dcae3f5-bf1c-48e0-8b4b-23e6486a934c` | case counts of surgeons in training | exp051 | 92.52 |
| 3 | `0353ee0c-18b5-4ad3-88e8-e001d223e1d7` | a guide for veterans | exp037 | 98.76 |
| 4 | `02aa1805-c658-4069-8a6a-02dec146063a` | wells for a hydrogen project | exp036, exp037 | 94.13, 98.54 |
| 5 | `f2986c1f-2bbf-4b83-bc93-624a9d617f45` | a list of pills from a photo | exp041 | 98.10 |
| 6 | `1d4672c8-b0a7-488f-905f-9ab4e25a19f7` | how stock indices move together | exp037 | 73.90 |

Their checklists have 360 items together. Two of the seven scores rest on a part only:

- **The 98.54 of 02aa1805 (exp037)** stands on 79 of 86 points, because three items got no verdict. With these items as
  0 it is 90.52.
- **The 73.90 of 1d4672c8** was given on the PDF alone. Our grader had kept the workbook from the judge.

**No other task is in the run.** Two come close:

- 2696757c (exp039) is not marked. The record leaves it open, because the model may have known its wording from the task
  and from a public handbook.
- 0818571f was never searched. For the record we opened none of the answers to it, so nobody knows whether one holds
  content of the key.

## 3. The set-up

exp063_sol_marked6 copies exp051_sol_ctl25: the model, its setting for how much it thinks, the prompt, the version of
Codex, Codex's list of models, the limits and the judge. The judge is gpt-5.6-sol as well, so it grades its own answers,
as it did with the seven. The numbers exp061 and exp062 are kept for other runs.

| Against | What differs, apart from the tasks |
|---|---|
| exp051 | The answer key is closed, and with it everything else of ours that a solve does not need, such as our records, our tests and the caches of downloads. With this lock came a count in the run's record: how many things of each kind an attempt did, such as commands or web searches, and what kind of places its commands named. The count sends the model nothing. The date also differs: exp051 ran on 20 December |
| exp036, exp037 and exp041 | The same, and Codex's list of models. Theirs has eight models and this one has gpt-5.6-sol alone. They ran between 5 and 27 November. exp036 and exp037 could also have fewer further legs, 3 and 5 against 10 |

**What comes with the date:** GitHub's machine image, the software packages whose version we do not fix, how busy Azure
is, and the judge, whose marks may drift. In December it gave the same 20 answers of gpt-5.6-sol 0.62 points more on
average than in November.

The lock refuses a list with other models, because a helper on one of them could be offered a web search. So the list of
eight could not be used again.

## 4. Once

- Each of the six tasks is solved once, and the answers are graded once.
- **Every result is published, whatever it is.**
- A task that ends without a file or without a score stays so. There is no second round and no second grade.
- Inside the run the usual rule for retries holds. A task is started again only if Azure refused it for rate or if the
  attempt never began, four attempts at most.
- **No stop rule holds the grade back.** The plan's stop rules (section 11 of the pre-registration) decide whether a
  next stage is sent, and here there is none. The grade is sent whatever the solve looks like. During the solve only our
  cost check can refuse an attempt (section 8).
- **A run that breaks off after its first paid request is not sent again.** The answers that it left are published, by
  hand if need be, and graded if the grading job takes them. It takes only the whole list of six. The other tasks stay
  without an answer, and we say what broke. A run that stops before its first paid request has booked nothing and may be
  sent again.
- **If the run's record says that another model may have given an answer,** the answer is shown in reading a, named as
  such, and enters no other reading. Its task is left out there for both models.

## 5. The readings, fixed now

Each reading stands beside the published figure and never in its place. A score is replaced only in the reading. The
published figures are those of section 6 of the record. Its figures without the marked tasks stay beside them too.

| | Reading | As published | New scores used |
|---|---|---|---|
| a | The six new scores beside the seven marked ones | the table of section 2 | all six |
| b | exp042, average of the tasks with a score | 86.46 (213 tasks) | 02aa1805, 0353ee0c, 1d4672c8, f2986c1f |
| b | exp042, average of all tasks | 83.71 (220 tasks) | the same four |
| b | exp042, first attempts, average of the tasks with a score | 86.30 (203 tasks) | 02aa1805, 0353ee0c, 1d4672c8 |
| b | exp042, first attempts, average of all tasks | 79.63 (220 tasks) | the same three |
| c | exp059: gpt-6-astra minus gpt-5.6-sol | -2.04 (202 tasks), lower bound -3.39, interval -3.67 to -0.59; over all tasks -4.98 (220 tasks) | the four of exp042 |
| d | Amendment 8, December: gpt-6-astra minus gpt-5.6-sol | +1.32 (42 tasks), lower bound -1.15 | 6dcae3f5, a74ead3b |
| e | exp060: gpt-6.2-astra minus gpt-5.6-sol | -0.13 (43 tasks), interval -2.91 to +2.41 | 6dcae3f5, a74ead3b |
| f | exp036, average of the tasks with a score | 90.83 (4 tasks) | 02aa1805 |
| f | exp036, average of all five tasks | 72.66 (5 tasks) | 02aa1805 |

**Which scores are used**

- **A score is the one in the grade:** the points over the items with a verdict, whichever files our grader picked. None
  is set aside afterwards. Beside every new and every marked score reading a gives the points that it rests on, the
  score with the other items as 0, and the files that our grader kept from the judge.
- **The one new score of 02aa1805** stands for exp037's in b and c and for exp036's in f.
- **f2986c1f in the first attempts.** Azure refused exp042's first attempt at this task, and the marked answer came with
  the retry. So the first attempts hold no marked score of it, and nothing is replaced there. It stays as published:
  without a score, and a 0 in the average of all tasks. The record's figures without the marked tasks leave it out (216
  tasks).
- **If a new answer is marked too** (section 6), its score stays in every reading of the table. Each reading that uses
  it is given once more without that task, for both models, and both stand together.
- **A new answer without a score** leaves the averages over tasks with a score, and its pair leaves the comparisons. In
  the averages over all tasks it counts 0.
- **exp042 and exp059 were milder.** There a task that Azure had refused or cut off was solved once more before it could
  count 0, and f2986c1f has its published score only for that reason. This run has no such round. So with every missing
  score we say whose loss it is: the model's, Azure's or our setup's, our cost check's, or our grader's.
  `scripts/compare_runs.py` has the rule. A figure that holds such a 0 names it in the same sentence.

**How they are read**

- **Reading a is the one exception to amendment 16.** That file says that the marked scores are not to be used to
  compare these answers with any other run's, of this model or of another. Reading a sets them beside the new scores, so
  that everybody sees which score is replaced and by which. We give no difference between the two as a measure of the
  model or of the key.
- **The statistics do not change.** Readings c, d and e use the random draws and the order of tasks of the published
  figures.
- **The -4.98 in reading c is not even-handed.** Five zeros of our grader hit only gpt-6-astra, and the [record of
  exp059](../batch-runner/docs/run_records/astra220_readout_20261224.md) says not to compare the two averages over all
  220. The same holds for the figure with the new scores.
- **There is no threshold.** No outcome is a pass or a fail. P2b stays NO-GO and H1 stays shown false, whatever comes
  out.
- **The words for one task.** On 42 other tasks this model's score moved by up to 14.84 points between two solves
  (section 7). A difference up to that size we call no more than what the model moves by itself. A larger one we do not
  call an effect of the key either. If a new score is as high as the marked one or higher, the model can reach it with
  our copy of the key closed. That does not show that the key had no part in the earlier answer.
- **Nothing else is worked out from the new scores.** We read no average of the six, although the grading job prints
  one. Two comparisons of the record also rest on 02aa1805: exp036 beside gpt-5.4, and exp036 beside the four runs
  through GitHub Copilot. They are not worked out again. Whatever we add later is called chosen after the scores were
  seen.

`scripts/marked_tasks_readout.py` works the readings out from the published grades. It goes on main before the run is
sent. A later change to it is named beside the figures, with its date. With the marked scores put in as if they were new
it has to give the published figures. For 02aa1805 that is exp037's score in b and c and exp036's in f. Without the
marked tasks it has to give the figures that the record gives without them.
`scripts/__tests__/test_marked_tasks_readout.py` checks both.

## 6. What is searched and counted before the scores are read

**The search.** The answers are public when the solve ends, and their scores are not there yet. Before the grade is
sent, the new answers are searched for content of the key, by the same rules as the earlier ones (sections 3, 4 and 9 of
the record). The result goes into this repository first, with its date. Only the search by points needs the grade, so it
comes after it and is named as the one that did.

- For all six answers we publish the same counts that section 3 of the record gives for the marked one, also when they
  are 0. Claude Code, the AI assistant that searched the earlier answers, does the search and says which answers are
  marked. A repeated sentence alone does not mark an answer.
- **If a new answer holds such content although the key was closed, it is marked too.** The content then came from the
  model's memory or from a place that the lock does not see, or the model wrote it again by itself, as it did with three
  lines where it could not read our files (section 9 of the record). The earlier answers may then have had their content
  from there too.
- If the search finds nothing, that does not prove that the earlier answers had read our files.
- The search sees copied words and figures. It does not see a checklist that was put into other words.

**The count.** For the first time a run's record counts how many different places outside the task's own folder the
model's commands named, by kind. Two of the kinds are our data folder, where the grades and the checklists lie, and the
history of the repository. We publish the counts for all six tasks, whatever they are.

- A count says that a command named such a place. It does not say which one, whether the command could read it, or what
  the model was looking for.
- **Above 0 for one of these two kinds means that this model looks there while it works.** That is a sign that the
  earlier answers had read our files, and no proof.
- 0 says nothing about November and December. A search that names only a folder further up is counted under another
  kind.

## 7. What the run cannot show

- **One solve per task says little about one task.** This model scored 63.04 on a74ead3b in November and 95.88 in
  December. The second answer is marked, so nobody can say how much of the gap is the key and how much is chance. On the
  42 other tasks that it solved in both months and that have both scores, half of the scores moved by 2.7 points or
  less, and three by more than 10, up to 14.84.
- **Lower scores are to be expected even if the key had done nothing.** The tasks were chosen for what their answers
  held. Such content earns points, and in the record's search by points f2986c1f and a74ead3b come first and second. So
  six of the seven marked answers scored above 92, and a second try mostly gives less than a high score. On the 42 tasks
  above, this model scored over 90 on six in November. In December five of the six were lower, and the six together fell
  by 2.90 points on average. The other way round it is the same: four were over 90 in December, three of them had been
  lower in November, and the four together by 1.88 on average. So a fall is not the size of the key's effect. For
  1d4672c8, with its 73.90, no such fall is to be expected.
- **Several things change together:** the lock, the date with all that comes with it (section 3) and, against November,
  Codex's list of models.
- **A side effect of the lock cannot be told apart.** No unmarked task is solved again behind it. If the lock itself
  makes the work harder, that shows here as a lower score.
- **Readings b to f are not figures "without the key".**
  - Only gpt-5.6-sol's marked answers are solved again, most of them among its highest, and no other model's. So these
    readings are expected to move against gpt-5.6-sol even if the key had done nothing.
  - In c, d and e a new answer from behind the lock stands against answers that the other models gave without it, on
    other days.
  - All other answers in them were written with the key within reach. Some may rest on it without repeating its words
    (section 5 of the record).
  - Reading d may come out above both of P2b's lines, 3 points and a lower bound above 0. That would still change
    nothing.
- **The model can learn that it is being checked.** Some of our program files stay open to its commands. They hold
  nothing of the key, but they say that the key lies on the machine and is closed. They do not say what is wrong with
  the earlier answers to these tasks. The name of this run has the word "marked" in it, and no open file explains it.
- **Six tasks** are not a sample of the 220. They say nothing about the other 214.

## 8. The money

All amounts are bookings by our own rates for gpt-5.6-sol (`tenant_observed_20261126`), as for exp051. They are not a
bill.

**What the solve should book: 40.23.** The same model has solved all six tasks before.

| | USD |
|---|---|
| Booked on these rates: a74ead3b 5.46593523 and 6dcae3f5 4.64807616 (exp051), f2986c1f 3.46603719 (exp041) | 13.58 |
| Booked by exp037 at list prices: 0353ee0c 10.3719745, 02aa1805 23.7099525, 1d4672c8 37.118473, together 71.20. Here that is about | 26.65 |
| Together | 40.23 |

- **How the 71.20 is converted.** exp037's report holds no token counts for these three tasks. For ten other tasks of
  the run it does. Those ten booked 52.53 at list prices and book 19.66 on these rates, so 71.20 becomes 26.65.
- **The dearest case.** The two price lists lie closest together for output, 45.00 against 21.00. Had every token been
  output, the three would book 33.23 and all six 46.81. This holds for requests of up to 187,594 input tokens. The
  largest of exp049 and exp051 had 171,330.

**The ceiling: USD 140 for the solve and its grade together.** Our cost check looks before each attempt. It holds back
30, the most that one attempt should book, and lets the attempt start only if the solve budget still has room for that.

| | USD |
|---|---|
| **Ceiling** | **140** |
| Kept for the grade: exp051's 64.85914597 for 1,140 judged checklist items, x 360 x 1.3 + 2.00 for a short text about the run = 28.63 | 30 |
| Solve budget | 110 |
| Attempts start while booked solve is at most (the 30 for one attempt less) | 80 |

- **Room for one lost attempt.** An attempt that reports no usage books the whole 30, a refusal at its first request
  included. With one of them even the dearest case books 76.81, within the 80.
- **A second one can close the line before the last two tasks,** f2986c1f and 1d4672c8. The four before them should book
  22.87, and with two lost attempts that is 82.87. A third one stops every task that has not started. One task can use
  up all three, because a task that Azure refuses for rate is tried up to four times. A task that the line refuses stays
  without an answer.
- **The 110 is 2.30 under the usual sum,** 40.23 x 1.3 + 30 for the last attempt + 30 for a lost attempt = 112.30. It is
  the figure that the owner was asked for. The difference does not close the line early: what comes before the last task
  books 34.24 with the same margin, and 64.24 with a lost attempt too.
- **About USD 63 is expected in all:** 40.23 for the solve, 20.48 for the grade and 2.00 for the short text.
- **A ceiling is not a hard stop.** An attempt that has started is not stopped for money, and each helper that it starts
  books 30 more.

**The owner's answer.** On 2026-12-27 the owner asked for this run to be prepared ("준비해.", "prepare it"). That allows
no spending. The owner was then asked whether to send it, at USD 140 for the solve and its grade together. The answer:
2026-12-27 ("보내", 02:10 KST, 2026-12-26 17:10 UTC). "보내" means "send it". The ask named about USD 60 as expected.
Worked out again it is about 63 (above), and the ceiling stayed the same. Both lists of approved runs (section 10) carry
the answer. The run is not sent without it.

## 9. The order

1. The owner's answer stands in section 8 and in both lists of approved runs. The registration and the readout script
   are on main.
2. The run is sent once. Before that, two things are checked by hand: no earlier solve of exp063 is queued, running or
   has reached its model step, and its dataset holds no `self_report.json`, the report that a finished solve leaves. No
   grade runs beside the solve, because the solve and the judge use the same deployment.
3. After the solve the new answers are searched, and the result is published with the counts (section 6). GitHub keeps
   the run's record, which holds the counts, for 30 days. So it is copied into this repository.
4. The grade is sent after that and after a dry run, which is free. The grading job publishes the scores by itself.
5. The search by points is made. Then the scores, the readings and what was found are reported together.

One leg is expected: the six earlier solves took 90 minutes together. At our own limit of 30 minutes for every task it
would be 180, two legs. Every leg closes the key and proves it anew.

## 10. What enforces it

- `sol_batch_controls.RUNS` and `sol_batch_grading.APPROVALS` are the two lists of approved runs. The first pins the
  ordered list of tasks and the catalog with one model. A solve or a grade of another list or order is refused before a
  request.
  - Ordered task ids sha256: `18b2c4b62edeec0db0179ec5797626f25e0633ff0d69ec666963ee7a9e8347f6`.
  - sha256 of the ids joined by newlines: `f2f73e026c17c48602c9c1456672cbc843056a542771a95f2fc29c0e16b9dbb7`.
- `batch-run.yml` closes the key on every leg and proves it before the first paid call. In that workflow `install()`
  refuses the run if the job has no passed proof. The counts of the proof go into the run's controls record.
- `batch-runner/tests/test_sol_marked_registration.py` works the list, the marked scores, the figures of section 7 and
  the amounts of section 8 out again from the committed files. It also fails as long as the owner's answer is missing
  from a file. The code takes any text there as an approval, so the registration is merged only when that test is green.
- **Nothing in the code stops a second dispatch.** It would start its count at 0, solve the six again and publish over
  the first result. The approval also admits a second grade, at any run ordinal. So "once" is kept by hand for both.
  What the run does not use of the 140 lapses when its grade is final.
- **Nobody can repeat the search of section 6 from this repository.** Its scripts are not published (section 5 of the
  record). The readings of section 5 can be worked out again by anyone.
