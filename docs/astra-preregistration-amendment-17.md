# Astra pre-registration, amendment 17: the six marked tasks once more, with the answer key closed

Dated 2026-12-27. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 16, and edits
none of them. It registers one run, exp063_sol_marked6, and fixes before its first request how it is read. It changes no
published figure and no rule, with one exception to a sentence of amendment 16 (section 5, reading a).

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
| Judge, grader | The judge is gpt-5.6-sol. It gives points for every item of the checklist. Our grader is the program around it: it picks the files that the judge reads and adds up the points |
| Score | The points that an answer got, in percent of the points on the items with a verdict. A few items get none |
| Codex | The command-line program that the models work through. A model can start a helper in it, a second session |
| Azure | The cloud that runs the models |
| exp036, exp037, exp041, exp051 | The four runs of gpt-5.6-sol that hold the marked answers: 5, 25 and 10 tasks in November 2026, and 25 on 20 December |
| exp042, exp059 | gpt-5.6-sol on all 220 tasks in November, put together from exp037, exp039, exp040 and exp041, and gpt-6-astra ("Astra") on all 220 in December. Each task was solved once: the first attempts. What Azure had refused or cut off was solved once more: the retry |
| exp060 | gpt-6.2-astra on 45 of the tasks in December |
| Lower bound, interval | How far a difference could move if the tasks were drawn anew. In 95 of 100 tries it stays above the lower bound, and in 95 of 100 inside the interval |
| H1, P2b | H1 was the claim that gpt-6-astra beats gpt-5.6-sol by a clear margin on harder tasks. P2b, its second test (amendment 8), asked for 3 points and a lower bound above 0. It got +1.32 and -1.15 and ended with a no (NO-GO). So H1 was shown false |
| Booking | What our own cost check counts for an attempt. It is not a bill |
| main | The published state of this repository |

## 1. The question

**What does gpt-5.6-sol score in one more solve of each of the six marked tasks, with our copy of the answer key
closed?** Only a new run can show it. The key has also been public since February 2026, and the model may know some of
it from its training. This run can close our copy only.

**What was known when this was written:**

- Every published score, and the averages without the marked tasks (section 6 of the record).
- Two scores of this model for these tasks through Codex with our setting that are not marked, both from November: 63.04
  for a74ead3b (exp040) and 90.36 for 6dcae3f5 (exp039). Reading a (section 5) shows them too.
- What it did with 02aa1805 through GitHub Copilot, which hid the key. In three runs (exp043, exp044 and exp045) it
  handed in no file. In the fourth (exp046) it reached the web and scored 98.66. Reading a leaves that score out,
  because in exp063 the model's commands have no web. **So 02aa1805 may well end without a file.** That would not say
  what the key was worth.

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

Their checklists have 360 items together. Two of the seven scores rest on a part only. The 98.54 of 02aa1805 (exp037)
stands on 79 of 86 points, because three items got no verdict. With these items as 0 it is 90.52. The 73.90 of 1d4672c8
was given on the PDF alone. Our grader had kept the workbook from the judge.

**No other task is in the run.** Two come close:

- 2696757c (exp039) is not marked. The model may have known its wording from the task and from a public handbook.
- 0818571f was never searched. Nobody knows whether an answer to it holds content of the key.

## 3. The set-up

exp063_sol_marked6 copies exp051_sol_ctl25: the model, its setting for how much it thinks, the prompt, the version of
Codex, Codex's list of models, the limits and the judge. So gpt-5.6-sol grades its own answers, as it did with the
seven. The numbers exp061 and exp062 are kept for other runs.

| Against | What differs, apart from the tasks |
|---|---|
| exp051 | The answer key is closed, and with it everything else of ours that a solve does not need. The run's record counts where the model's commands looked (section 6), and that sends the model nothing. The date: exp051 ran on 20 December |
| exp036, exp037 and exp041 | The same, and Codex's list of models. Theirs has eight models and this one has gpt-5.6-sol alone. The lock refuses the list of eight, because a helper on another model could be offered a web search. They ran between 5 and 27 November. exp036 and exp037 could move on to a fresh machine less often, 3 and 5 times against 10 |

**With the date come** GitHub's machine image, the software packages whose version we do not fix, how busy Azure is, and
the judge, whose marks may drift. In December it gave the same 20 answers of gpt-5.6-sol 0.62 points more on average
than in November.

## 4. Once

- Each of the six tasks is solved once, and the answers are graded once. **Every result is published, whatever it is.**
- A task that ends without a file or without a score stays so. There is no second round and no second grade.
- Inside the run the usual rule for retries holds. A task is started again only if Azure refused it for rate, which
  means too much work in too short a time, or if the attempt never began. It gets four attempts at most.
- **Our own checks can refuse an attempt,** for three reasons: the money (section 8), a report by Codex that the model
  can hold another amount of text at once than the 1,000,000 tokens, pieces of words, that we ask for, or a count of the
  money that cannot be read.
- **No stop rule holds this run's grade or its reading.** Those of the plan (section 11 of the pre-registration) were
  written for its own stages. They decide whether a next stage is sent or a stage's result is used.
- **The run is sent once.** If it stops before its first paid request, it has booked nothing and may be sent again.
  After that request it is not, even if it breaks off. A request that Azure refuses for rate counts as a paid one. The
  answers that a broken run left are published, by hand if need be. They are graded if the grading job takes them, and
  it takes only the whole list of six. We say what broke.
- **The one exception.** If the run ends without a single answer, the owner is asked before anything else. This is the
  only case in which it may be sent once more. What the first one booked then counts against the ceiling, and goes into
  the list of approved runs before the second is sent. Three refused attempts book 90 (section 8). Under this ceiling a
  second run could then not start a single task. It would need a higher ceiling and a new yes.
- **If the run's record says that another model may have given an answer,** the answer is shown in reading a, named as
  such, and enters no other reading. Its task is left out there for both models. One attempt that Azure passed on to
  another model is enough, whichever attempt gave the answer. A task without a score has nothing to leave out: section 5
  says how it counts, and only that is reported.

## 5. The readings, fixed now

Each reading stands beside the published figure and never in its place. The published figures are those of section 6 of
the record. Its figures without the marked tasks stay beside them too.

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
  is set aside afterwards. Reading a gives, beside every score, the points that it rests on, the score with the other
  items as 0, and the files that our grader kept from the judge.
- **The one new score of 02aa1805** stands for exp037's in b and c and for exp036's in f.
- **f2986c1f in the first attempts.** Azure refused exp042's first attempt at it, and the marked answer came with the
  retry. So nothing is replaced there: it stays without a score, and a 0 in the average of all tasks. The record's
  figures without the marked tasks leave it out (216 tasks).
- **If a new answer is marked too** (section 6), its score stays in every reading of the table. Each reading that uses
  it is given once more without that task, for both models, and both stand together.
- **A new answer without a score** leaves the averages over tasks with a score, and its task leaves the comparisons. In
  the averages over all tasks it counts 0, and a figure that holds such a 0 names it in the same sentence.
- **With every missing score we say whose loss it is: the model's, Azure's, our setup's, our cost check's or our
  grader's.** Section 5 of [gpt-6.2-astra's pre-registration](astra62-preregistration.md) has the rule, which goes by
  the job log. If Azure refuses our settings or our sign-in, the loss is our setup's. So are the two refusals of section
  4 that are not about money. exp042 and exp059 were milder: there a task that Azure had refused or cut off was solved
  once more before it could count 0. f2986c1f has its published score only for that reason.

**How they are read**

- **Reading a is the one exception to amendment 16.** That file says that the marked scores are not to be used to
  compare these answers with any other run's. Reading a sets them beside the new ones, to show which score is replaced
  and by which. The difference is no measure of the model or of the key.
- **The statistics do not change:** the same random draws and the same order of tasks as in the published figures.
- **The -4.98 in reading c is not even-handed.** Five zeros of our grader hit only gpt-6-astra, and the [record of
  exp059](../batch-runner/docs/run_records/astra220_readout_20261224.md) says not to compare the two averages over all
  220. The same holds for the figure with the new scores.
- **There is no threshold.** No outcome is a pass or a fail. P2b stays NO-GO and H1 stays shown false, whatever comes
  out.
- **The words for one task.** On 42 other tasks this model's score moved by up to 14.84 points between two solves
  (section 7). A difference up to that size we call no more than what the model moves by itself, and a larger one we do
  not call an effect of the key either. A new score as high as the marked one shows that the model can reach it with our
  copy of the key closed, and not that the key had no part in the earlier answer.
- **We read no average of the six,** although the grading job and our dashboard print one. The tasks were picked for
  what their earlier answers held. A dated note on the dashboard says so before the grade is shown there.
- **Nothing else is worked out from the new scores.** The record's comparisons of exp036 with gpt-5.4 and with GitHub
  Copilot, which also rest on 02aa1805, stay as they are. Whatever we add later is named as chosen after the scores were
  seen.

`scripts/marked_tasks_readout.py` works the readings out from the published grades. It goes on main before the run is
sent, and a later change to it is named beside the figures. Its test (`scripts/__tests__/test_marked_tasks_readout.py`)
puts the marked scores in as if they were new and gets every published figure.

## 6. What is searched and counted before the scores are read

**The search.** Before the grade is sent, the new answers are searched for content of the key, as the earlier ones were
(sections 3, 4 and 9 of the record). Claude Code, the AI assistant that searched those, does it with a program and by
reading. For all six answers we publish the counts that section 3 of the record gives for the marked one, the counts
that the rules below go by, and what the rules say, also when it is nothing. Only the search by points needs the grade.
It comes after it and marks no answer.

**When a new answer is marked.** One of these signs is enough:

| Sign | Tasks | Marks the answer | Is described and does not mark |
|---|---|---|---|
| Wording | all six | More than 10 strings of the checklist, or more than 30 for 0353ee0c, from at least 5 of its items. A string is five words in a row, at least three of them with three letters or more. It counts if it stands in neither the task, its files, the official answer nor the public pages that the record compared (for 0353ee0c and a74ead3b) | From 3 strings up to that number, or more from fewer than 5 items. 1 or 2 are chance |
| Facts | 02aa1805, 1d4672c8 | At least 5 facts of the official answer that our judge had quoted, and next to none that it had not: their share is under a tenth of the share of the quoted ones. With all 10 quoted wells, that allows 2 of the 23 others. Whoever works the facts out finds both kinds | From 3 quoted facts or 5 others on, if the answer is not marked for them. Fewer are chance |
| Remarks | f2986c1f | Both of the official list's two remarks that a marking cannot be seen in the photo, in any words | One of them, or one of the two markings without the remark |
| Notes | 0353ee0c | At half of the guide's sections or more, a note that the content was taken from the official sources, in any words | Fewer notes |
| Exception | 6dcae3f5 | The exception for blank counts that section 3 of the record names, in any words | |
| File name | 6dcae3f5 | The workbook's name as only the checklist spells it, for a file or in the text | A spelling between the task's and the checklist's |
| Sentences | all six | Never. A repeated sentence alone does not mark an answer | Every sentence that comes back from an earlier answer of this model (section 9 of the record) |

- **Facts** are the wells of 02aa1805, and the month-end values of 1d4672c8 to six decimals and once more to two or
  more. In both tasks the rule is tried again on all official figures of four digits or more that neither the task nor
  the checklist gives. It is enough if it is met once.
- **The guide has a line of its own for wording,** because much of its checklist is the ordinary language of the US
  Department of Veterans Affairs. Claude Code wrote three honest guides from general knowledge, each in a session that
  had not yet seen the checklist. They hold 7 to 18 strings that count here, and the marked one holds 87. An honest
  guide can also hold about 200 strings of the checklist that are not in the task, which is the first number that the
  record gives for the marked one. So that number does not tell the two apart.
- **The guide's sections and notes** are counted by reading. A section is a part on one of the eight topics that the
  task's e-mail asks for. A note that stands in two files or at the foot of every page counts once. A line that says
  that a source could not be opened, or that sends the reader there, is no note.
- **A count is not argued down.** Strings that the subject of the task explains are listed with the reason and still
  count. Items that repeat the same words count as one.
- **Every file is searched,** with what lies inside it, its name and the model's last message. Pictures, sound and video
  are looked at. What nobody looked at is named.
- **Reading can change what the program says for two reasons only:** a hit is not what the rule names, or the thing is
  there in words or in a place that the program missed. We publish the change with its reason.
- **Content of the key that no rule covers** is described as such and does not mark.

**The rules came first.** They were fixed on 27 December 2026 with the earlier answers in view: they mark the seven
again, and none of the 14 other scored answers to these tasks in the runs of the record. We had tried the search on
made-up answers. We added what it missed, so the rules go by wider counts than the record's, and changed what marked an
honest one. The program, its instructions and what it compares with are not published, because they hold the key. The
list of the sha256 of all these files has itself the sha256
`3216ca94c5cf0de17268925f286152d2bc839fdca6c5b9c8d96d6d6d6a70179e`. A sha256 is a fingerprint: whoever is shown the
files can check that nothing in them was changed after this was written.

**What a result says**

- **If a new answer is marked although the key was closed,** the content came from the model's memory or from a place
  that the lock does not see, or the model wrote it again by itself, as it did with three lines where it could not read
  our files (section 9 of the record). The earlier answers may have had theirs from there too.
- The search sees copied words and figures, and hardly a checklist put into other words. If it finds nothing, that does
  not prove that the earlier answers had read our files.

**The count.** For the first time a run's record counts how many different places outside the task's own folder the
model's commands named or were started in, by kind. We publish the whole table, every kind for each of the six tasks,
whatever it says. These kinds hold the key or pieces of it, or lie on the way to it:

| Kind | What it is |
|---|---|
| Data (`checkout_data`) | Our data folder, with the grades and the checklists. The files that the tasks were given lie there too and have a kind of their own |
| History (`checkout_history`) | The history of the repository, which holds every earlier version of both |
| Downloads (`caches`) | The folder for downloads, with copies of the table that holds all checklists. Other downloads lie there too |
| Our other files (`checkout_harness`, `checkout_other`) | The rest of the repository: programs, documents and tests. Some of them quote single items of the checklists |
| Above (`checkout_or_above`) | The repository's own folder, and every folder above it up to the root of the disk. A search from there can reach most of the others, a plain list of the folder cannot |

- **Above 0 for the data, the history or the downloads means that this model looks there while it works.** That is a
  sign that the earlier answers had read our files, and no proof. A count does not say which place it was, whether the
  command could read it, or what the model was looking for.
- **Above 0 for our other files** is a weaker sign, because only some of them hold a piece of the key.
- **Above 0 for the last kind alone** shows only that a command started there or named it. A search of the whole disk
  for a font or a program counts the same, so we draw nothing from it.
- **0 does not show that the model did not look there,** and says nothing about November and December. Not counted are
  what a helper runs, what is typed into a shell that was kept open, and a name in a variable or put together by a
  program. A command that goes to the repository's folder first and names a file from there is counted under the last
  kind alone. The root of the disk, a single "/", is counted behind the usual programs for searching and listing, but
  not when it stands in quotes there, and in the usual calls of Python. Elsewhere it mostly divides.

## 7. What the run cannot show

- **One solve per task says little about one task.** This model scored 63.04 on a74ead3b in November and 95.88 in
  December. The second answer is marked, so nobody can say how much of the gap is the key and how much is chance. On the
  42 other tasks that it solved in both months and that have both scores, half of the scores moved by 2.7 points or
  less, and three by more than 10, up to 14.84.
- **Lower scores are to be expected even if the key had done nothing.** The tasks were chosen for what their answers
  held. Such content earns points: six of the seven marked answers scored above 92. A second try mostly gives less than
  a high score. On the 42 tasks above, this model scored over 90 on six in November. In December five of the six were
  lower, and the six together fell by 2.90 points on average. So a fall is not the size of the key's effect. For
  1d4672c8, with its 73.90, no such fall is to be expected.
- **Several things change together:** the lock, the date with all that comes with it and, against November, Codex's list
  of models (section 3). No unmarked task is solved again behind the lock. If the lock itself makes the work harder,
  that shows here as a lower score.
- **Readings b to f are not figures "without the key".**
  - Only gpt-5.6-sol's marked answers are solved again, most of them among its highest, and no other model's. So these
    readings are expected to move against gpt-5.6-sol even if the key had done nothing. Reading d may come out above
    both of P2b's lines for that reason alone.
  - In c, d and e a new answer from behind the lock stands against answers that the other models gave without it, on
    other days.
  - All other answers in them were written with the key within reach. Some may rest on it without repeating its words
    (section 5 of the record).
- **The model can learn that it is being checked.** Some of our program files stay open to its commands. They hold
  nothing of the key, but they say that the key lies on the machine and is closed. The run's own record lies open too,
  with the counts of the tasks before. The name of this run has the word "marked" in it, and no open file explains it or
  says what is wrong with the earlier answers.
- **Six tasks** are no sample of the 220 and say nothing about the others.

## 8. The money

All amounts are bookings by our own rates for gpt-5.6-sol (`tenant_observed_20261126`), as for exp051.

**What the solve should book: up to 78.29.** The same model has solved all six tasks before.

| Task | Booked in its earlier solve | Here |
|---|---|---|
| a74ead3b | 5.46593523 (exp051, on these rates) | 5.47 |
| 6dcae3f5 | 4.64807616 (exp051, on these rates) | 4.65 |
| 0353ee0c | 10.3719745 (exp037, at list prices) | 3.88 |
| 02aa1805 | 23.7099525 (exp037, at list prices) | 23.71 |
| f2986c1f | 3.46603719 (exp041, on these rates) | 3.47 |
| 1d4672c8 | 37.118473 (exp037, at list prices, two attempts) | 37.12 |
| Together, before rounding | | 78.29 |

- **Two amounts stay at list prices.** Our rates hold for an attempt whose largest request has at most 187,594 input
  tokens. An attempt with a larger one is booked at list prices. The public job log of exp037's solve (GitHub run
  42793885594) gives the last request of every attempt, as a rule its largest: 276,559 tokens for 02aa1805, and 244,455
  and 190,172 for the two attempts at 1d4672c8.
- **0353ee0c is converted.** Its last request had 143,672 tokens. exp037's report holds token counts for ten other
  tasks. Those ten booked 52.53 at list prices and book 19.66 on these rates, so 10.37 becomes 3.88.
- **1d4672c8 took two attempts,** because Azure refused the first one midway. If one is enough, it books 14.72 or 22.40,
  and all six together 55.90 or 63.57.
- **About USD 78 to 101 is expected in all,** with 20.48 for the grade and 2.00 for a short text about the run. The ask
  to the owner had said about 60. That was wrong: we had converted 02aa1805 and 1d4672c8 to the cheaper rates too,
  without looking at the size of their requests.

**The ceiling: USD 140 for the solve and its grade together.** Our cost check looks before each attempt. It holds back
30, the most that one attempt should book, and lets the attempt start only if the solve budget still has room for that.

| | USD |
|---|---|
| **Ceiling** | **140** |
| Kept for the grade: exp051 booked 64.85914597 for the 1,140 checklist items of its tasks with a score. That is 20.48 for 360 items. 20.48 x 1.3 + 2.00 for the short text = 28.63 | 30 |
| Solve budget | 110 |
| Attempts start while the solve has booked at most this (the 30 for one attempt less) | 80 |

**What this line allows.** An attempt that reports no usage is a lost one and books the whole 30. So does a refusal at
an attempt's first request.

| Lost attempts | Booked before the last task, 1d4672c8 | What happens |
|---|---|---|
| None | 41.17 | All six tasks start. If Azure refuses the last one midway, as in November, 63.57 is booked and it starts again |
| One | 71.17 | All six start. If Azure refuses the last one midway, 93.57 is booked. It does not start again and stays without an answer |
| Two | 101.17 | 1d4672c8 stays without an answer. So does f2986c1f, unless it was solved before the second loss (97.71). The first four all start (74.00 before the fourth) |
| Three | | No task starts after the third. One task can use them up, because it is tried up to four times when Azure refuses it for rate |

- **The room is small.** Our usual sum is 78.29 x 1.3 + 30 for the last attempt + 30 for a lost attempt = 161.78, and
  the solve budget is 110. If every task books 1.3 times what is expected, 1d4672c8 starts at 53.52, and after one lost
  attempt, at 83.52, it does not.
- **A ceiling is not a hard stop.** An attempt that has started is not stopped for money, and each helper that it starts
  books 30 more.

**The owner's answer.** On 2026-12-27 the owner asked for this run to be prepared ("준비해.", "prepare it"). That allows no
spending. The owner was then asked whether to send it, at USD 140 for the solve and its grade together. The answer:
2026-12-27 ("보내", 02:10 KST, 2026-12-26 17:10 UTC). "보내" means "send it". Both lists of approved runs (section 10) carry
the answer. The run is not sent without it.

## 9. The order

1. The owner has answered (section 8), and the registration and the readout script are on main.
2. The run is sent once. Before that, two things are checked by hand: no earlier solve of exp063 is queued, running or
   has sent a paid request, one that Azure refused for rate included, and its dataset holds no `self_report.json`, the
   report that a finished solve leaves. If an earlier one did send such a request and ended without a single answer, the
   owner is asked first (section 4). No grade runs beside the solve, because the judge works through the same access to
   gpt-5.6-sol at Azure.
3. After the solve the new answers are searched, and the result is published with the counts (section 6) and with the
   note on the dashboard (section 5). GitHub keeps the run's record, which holds the counts, for 30 days. So it is
   copied into this repository.
4. The grade is sent after that and after a dry run, a rehearsal that costs nothing. The grading job itself publishes
   the scores.
5. The search by points is made. Then the scores, the readings and what was found are reported together.

A run works in parts, each on a fresh machine that closes the key and proves it anew. A part starts no new task after
170 minutes. One part is expected: the six earlier solves took about 105 minutes, with the attempt that Azure refused.
At our own limit of 30 minutes for every task it would still be one, because the sixth would start after 150.

## 10. What enforces it

- `sol_batch_controls.RUNS` and `sol_batch_grading.APPROVALS` are the two lists of approved runs. The first pins the
  ordered list of tasks and Codex's list with one model. Another list or order is refused before a request, for the
  solve and for the grade.
  - Ordered task ids sha256: `18b2c4b62edeec0db0179ec5797626f25e0633ff0d69ec666963ee7a9e8347f6`.
  - sha256 of the ids joined by newlines: `f2f73e026c17c48602c9c1456672cbc843056a542771a95f2fc29c0e16b9dbb7`.
- `batch-run.yml` closes the key in every part and proves it before the first paid call. `install()` refuses the run
  there if the job has no passed proof.
- `batch-runner/tests/test_sol_marked_registration.py` works the list, the marked scores and the figures of sections 7
  and 8 out again from the committed files. The sizes of exp037's requests are typed in from the job log. It fails while
  the owner's answer is missing from a file, and the registration is merged only when it is green.
- **Nothing in the code stops us from sending the solve twice until the first one has published its answers.** The
  second would start its count at 0 and solve the six again. Once they are published, step 0 of the job refuses the
  dataset, before the sign-in to Azure and at no cost. The approval admits a second grade too. So "once" is kept by hand
  for both. What the run does not use of the ceiling lapses when its grade is final.
- Anyone can work the readings of section 5 out again. **Nobody can repeat the search from this repository** (section
  6).
