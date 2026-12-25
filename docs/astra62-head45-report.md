# gpt-6.2-astra on 45 tasks: the report

Dated 2026-12-24. This is the report of the run exp060_a62_head45. Its rules were fixed beforehand in
`docs/astra62-preregistration.md`, and one of them was changed during the run by amendment 1
(`docs/astra62-preregistration-amendment-1.md`). This file names both and edits neither. It changes no rule and no
published figure.

**Note of 2026-12-25.** By a mistake in our own setup, the answer key (the checklists, and quotes from the official
answers) lay on the machine that every one of these models worked on. Their commands could read it, and nothing told
them not to. Two answers of gpt-5.6-sol in this comparison hold content of it: to 6dcae3f5 (exp051, 92.52 points) and to
a74ead3b (exp051, 95.88 points). That the model read it there is very likely, but we did not see it. We found none in
the answers of the other two. Without both tasks gpt-6.2-astra minus gpt-5.6-sol is +0.90 over 41 tasks (95% interval
-1.18 to +3.03), and what the rules let us say about the two stays the same. The gap to gpt-6-astra is not touched. This
was looked at after the scores were seen. The evidence is in [a record of its
own](../batch-runner/docs/run_records/answer_key_on_runner_20261225.md). The rest of this report is as it was written,
apart from two sentences in section 7 with this date.

**In short**

- On 2026-12-23 the AI model gpt-6.2-astra worked on 45 tasks from GDPval, OpenAI's public set of 220 work tasks. Two
  other AI models, gpt-6-astra and gpt-5.6-sol, had worked on the same 45 a few days earlier. gpt-5.6-sol marked the
  answers of all three.
- gpt-6.2-astra scored 77.89 out of 100 on the 43 tasks that have a score. Two tasks were lost, one to a broken
  connection and one to Azure's content filter. Counted as 0, they bring the average over all 45 to 74.43.
- **Against gpt-6-astra.** On the 42 tasks that have a score for both, the setup with gpt-6-astra scored higher than
  the one with gpt-6.2-astra: gpt-6.2-astra minus gpt-6-astra is -1.65 points (95% interval -3.12 to -0.25), and over
  all 45 tasks, where a lost task counts 0, it is -2.08.
- That gap is small and its interval ends close to 0. Over all 45 tasks the interval includes 0 (-7.41 to +2.64). A
  change in the judge since December's other runs, or the age of our Codex, may be part of the gap too (section 3).
- **Against gpt-5.6-sol.** These 45 tasks do not show a gap between gpt-6.2-astra and gpt-5.6-sol. That does not prove
  that there is none.
- gpt-6.2-astra read a third less new text per task than gpt-6-astra and took about as long.
- These figures compare three setups on 45 hard tasks. They do not say which model is better, or what gpt-6.2-astra
  would score on all 220.

**Words used here**

| Word | Meaning |
|---|---|
| Codex | A command-line program. The model works through it: it reads and writes files and runs commands. |
| Azure | Microsoft's cloud. All three models ran there. |
| Setup | The model together with Codex, its settings and the Azure resource it runs on. |
| Judge | gpt-5.6-sol. It reads the files a model hands in and marks every item of the task's checklist. |
| Score | The points a task got, as a percentage of the points on the items that got a mark. |
| Lost task | A task that ended without a score. It counts 0 in every average over all 45. |
| Gap | gpt-6.2-astra's score minus the other model's on the same task, averaged over the tasks. |
| 95% interval | How far the gap could move with other tasks of the same kind. It covers no other source of error. |
| Token | A piece of text, often a few letters. New input is text the model reads for the first time, cached input is text that is sent to it again, and output is what it writes, its thinking included. |
| Booked dollars | What our own cost check counts. It is not the bill. |

## 1. What was run

A task is a piece of office work with a checklist, such as the closing report of a car rental desk. The model gets the
text of the task and its files, works alone for at most 30 minutes and hands in files. The judge then marks the
checklist. The 45 tasks have 2,167 items. Dates are in UTC.

| | gpt-6.2-astra | gpt-6-astra | gpt-5.6-sol |
|---|---|---|---|
| Runs | exp060 | exp048 and exp050 | exp049 and exp051 |
| Worked on the tasks | 23 December | 18 to 20 December | 19 and 20 December |
| Judged | 24 December | 19 and 20 December | 19 and 20 December |

All three worked with the same version of Codex (0.147.0), the same prompt, the same time limit and the same reasoning
effort. That is the setting for how much a model thinks before it answers, and here it was `max`. Codex also offers
`ultra`, which hands work to helper sessions. It was not used. The judge had the same instructions and checklists for
all three. Section 4 of the pre-registration lists what was not the same, and sections 3 and 7 here say what that means
for a gap.

The run went in three parts:
[51241561422](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51241561422),
[51289350109](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51289350109) and
[51323059289](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51323059289). Each part waited for a
person to send the next one, so GitHub shows the first two in red. All 45 tasks were started, each of them once, and
43 left files. The judging took two runs,
[51484954762](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51484954762) and
[51535674787](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51535674787). The check of the published
grade passed.

## 2. The scores

| Model | Tasks with a score | Average of those | Average over all 45 |
|---|---|---|---|
| gpt-6.2-astra | 43 | 77.89 | 74.43 |
| gpt-6-astra | 43 | 80.06 | 76.50 |
| gpt-5.6-sol | 44 | 78.07 | 76.34 |

The averages in the third column are not over the same tasks, because the models did not all lose the same ones. That
is why the gaps are counted task by task. On the 42 tasks with a score for both, gpt-6.2-astra averages 78.21 and
gpt-6-astra 79.86.

## 3. The gaps

The first line of each table counts the tasks that have a score for both models. Against gpt-6-astra we chose that line
as the main figure before the run. The last two lines count every checklist item that got no mark as 0. The script that
computes the figures, `scripts/compare_runs.py`, was on main before the judging began.

**gpt-6.2-astra minus gpt-6-astra**

| Over | Tasks | Gap | 95% interval |
|---|---|---|---|
| tasks with a score for both | 42 | -1.65 | -3.12 to -0.25 |
| all tasks | 45 | -2.08 | -7.41 to +2.64 |
| tasks with a score for both, items without a mark as 0 | 42 | -1.71 | -3.17 to -0.31 |
| all tasks, items without a mark as 0 | 45 | -2.13 | -7.45 to +2.58 |

What the rules let us say: On the 42 tasks that have a score for both, the setup with gpt-6-astra scored higher than
the one with gpt-6.2-astra: gpt-6.2-astra minus gpt-6-astra is -1.65 points (95% interval -3.12 to -0.25), and over
all 45 tasks, where a lost task counts 0, it is -2.08.

- **Two things besides the model may be part of this gap, and the interval covers neither** (section 7). The judge may
  have changed: from November to December it gave the same 20 answers of gpt-5.6-sol 0.62 points more on average, and it
  judged gpt-6.2-astra four to five days after gpt-6-astra. And our Codex is older than either model asks for, by more
  for gpt-6.2-astra.
- The interval of the main figure runs from a quarter of a point to about three points. So the size of the gap is not
  well known, and one end of it is close to none.
- Over all 45 tasks the gap points the same way, but its interval includes 0. A single lost task moves that average by
  almost 2 points.
- If the main figure had been 5 points or more, either way, we would have looked for a fault in the files and the tool
  calls before reporting. It is not, so that check was not due.

**gpt-6.2-astra minus gpt-5.6-sol**

| Over | Tasks | Gap | 95% interval |
|---|---|---|---|
| tasks with a score for both | 43 | -0.13 | -2.91 to +2.41 |
| all tasks | 45 | -1.91 | -6.66 to +1.75 |
| tasks with a score for both, items without a mark as 0 | 43 | +1.02 | -2.22 to +4.31 |
| all tasks, items without a mark as 0 | 45 | -0.81 | -5.88 to +3.45 |

What the rules let us say: These 45 tasks do not show a gap between gpt-6.2-astra and gpt-5.6-sol. That does not prove
that there is none.

- All four intervals include 0.
- The same two things may be part of this gap. Only gpt-6.2-astra asks for a newer Codex here. For gpt-5.6-sol, version
  0.144.0 is enough.
- Most of the step from the first line to the third comes from one task, a73fbc98. There 34 of the 63 items of
  gpt-5.6-sol's answer got no mark, against 1 of gpt-6.2-astra's.

## 4. The two lost tasks

| Task | What happened | Whose loss | Minutes | The other two models |
|---|---|---|---|---|
| be830ca0, a presentation by an industrial engineer | The connection to Azure broke while the answer was coming in: "error decoding response body" | Azure's | 7.56 | gpt-6-astra lost it with the same message. gpt-5.6-sol scored 80.45 |
| 4c18ebae, the work of a compliance officer on a money laundering case | Azure's content filter stopped the answer: "Incomplete response returned, reason: content_filter" | The model's | 3.89 | gpt-5.6-sol lost it to the filter too. gpt-6-astra scored 88.48 |

- Whose loss it is follows from the table in section 5 of the pre-registration. Azure's loss may be tried once more,
  in a run of its own. The model's may not. Both count 0 here.
- Our records do not say what in the answer the content filter objected to.
- gpt-6.2-astra ran on an Azure resource in another region, so we give time-outs and Azure's faults for each model. No
  attempt of any of the three timed out or reached our 30-minute limit. The longest took 21.65 minutes for
  gpt-6.2-astra, 25.91 for gpt-6-astra and 16.77 for gpt-5.6-sol. Azure's faults cost gpt-6.2-astra one task,
  gpt-6-astra two and gpt-5.6-sol none.
- Losses weigh on the gap to gpt-6-astra over all 45. Losing 4c18ebae, where gpt-6-astra scored 88.48, moves it by
  -1.97. gpt-6-astra lost 61f546a8 to Azure, where gpt-6.2-astra scored 64.38, and that moves it by +1.43. Both lost
  be830ca0, which moves nothing.

## 5. What it used

Averages per task, over all 45 tasks:

| Model | Minutes | New input tokens | Cached input tokens | Output tokens | Booked for solving, USD | Booked for judging, USD |
|---|---|---|---|---|---|---|
| gpt-6.2-astra | 11.21 | 54,455 | 1,001,089 | 38,911 | 2.93 | 2.54 |
| gpt-6-astra | 11.50 | 81,053 | 1,143,315 | 40,352 | 4.76 | 2.96 |
| gpt-5.6-sol | 7.85 | 75,496 | 1,884,538 | 38,729 | 2.07 | 2.62 |

- **Against gpt-6-astra**, gpt-6.2-astra took in 33% less new input and 12% less cached input, and wrote 4% less. It
  took about as long.
- **Against gpt-5.6-sol**, it took in 28% less new input and 47% less cached input, and wrote about as much. It took
  3.4 minutes longer per task.
- A task that breaks off early uses less. On the 42 tasks with a score for both, the new input is 56,291 against
  gpt-6-astra's 82,943, which is 32% less.
- **The dollars do not show who is cheaper.** They are booked, not billed, and at two kinds of rates: the two Astra
  models' solving at Azure's list price plus 5%, gpt-5.6-sol's solving and all of the judging at the rates Azure billed
  us plus 5%. Compare tokens and minutes instead.
- Between the two Astra models the rates are of one kind, but gpt-6.2-astra's list price per token is lower: 20% for new
  input and output, 60% for cached input. Most of the difference between 4.76 and 2.93 is that price, not less use. At
  gpt-6.2-astra's prices, gpt-6-astra's tokens would have booked 3.03 a task.
- exp060 booked 131.71 for solving and 114.36 for judging. With 2.00 set aside for a short text about the run that
  gpt-5.6-sol writes, that is 248.07 of the USD 475 that the owner of this project had approved.

**The stop sign that was relaxed.** Twelve signs were read after every part, to notice a broken setup early. One of
them was new input under 54,035 tokens per task, a third less than gpt-6-astra's average. After the first part the
average was 53,505. The owner was asked and chose to go on. From then on this sign alone stopped the run only under
40,000 (amendment 1). That had a price, which amendment 1 asks this report to name: a fault that only makes the model
read 33 to 51 percent less than gpt-6-astra would no longer have stopped the run.

- After the second part the average was 55,466, and over all 45 tasks it is 54,455, against gpt-6-astra's 81,053. Both
  lie inside the original line. So the new line never decided anything. It was the owner's yes that let the second part
  start. No other sign was met at any time.
- 54,455 lies inside the original line by only 420 tokens.
- We do not know why gpt-6.2-astra read less. Every task that ran to its end left files, and the averages are within a
  few points of the other models'. We see no fault in that, and it does not prove that there is none.

## 6. Looked at after the scores were seen

Nothing in this section was planned. We chose what to look at when we knew the scores, so it cannot support a claim.
Sections 3 and 4 also hold two breakdowns that we made after the scores were seen: the share of a73fbc98 in the gap to
gpt-5.6-sol, and what each lost task does to the gap over all 45.

This section shows how much the main figure, -1.65 (-3.12 to -0.25), leans on single tasks. The intervals are drawn as
the pre-registration says, over the tasks that are left.

| Main gap without | Tasks | Gap | 95% interval |
|---|---|---|---|
| 27e8912c, where the fault below cost the most points | 41 | -1.75 | -3.25 to -0.33 |
| the six tasks where we found that points were lost on a file the judge was not shown | 36 | -1.82 | -3.50 to -0.23 |
| these six and 87da214f | 35 | -1.68 | -3.39 to -0.08 |
| c2e8f271, the task with the largest difference | 41 | -1.31 | -2.62 to -0.02 |

Every one of these intervals leaves out 0, the last two only just.

- **A known fault of our grader.** When an answer has several files, a program picks the ones that the judge reads, for
  the whole task or for a single checklist item. Sometimes it leaves out a file that the task asked for. We went through
  the published marks of the 42 tasks for this. In six of them an answer lost points on items about a file that the
  judge was not shown:

| Task | Not shown to the judge | Shown instead | Points on the items about it | gpt-6.2-astra lost | gpt-6-astra lost | gpt-5.6-sol lost |
|---|---|---|---|---|---|---|
| 27e8912c | the Word document | the PDF | 21 | 18.25 | 20.00 | 19.00 |
| c44e9b62 | the briefing note and the staffing report | the organization chart | 7 | 4.40 | 5.50 | 5.00 |
| 1752cb53 | the e-mail | the workbook | 1 | 1.00 | 1.00 | - |
| b1a79ce1 | the picture | a text file or a script | 2 | - | 2.00 | 1.45 |
| a73fbc98 | the table plan | the workbook | 3 | 2.30 | - | - |
| c6269101 | the presentation | a PDF of it | 2 | - | 2.00 | - |

- A dash means that this answer lost nothing in this way. Some of the points in the table might have been lost anyway,
  because an item can also fail when the judge sees the right file. And there may be cases that we did not find.
- For 87da214f gpt-6-astra handed in the presentation that the task asks for and a PDF of it, and the judge read only
  the PDF. We found no item there that clearly lost points for it.
- No answer has been judged again for this, and no score was changed.
- **The largest difference.** On c2e8f271 gpt-6.2-astra scored 69.57 and gpt-6-astra 85.49, a difference of -15.92.
  Without this one task the interval still leaves out 0, but only by 0.02 points.
- **Task by task,** gpt-6.2-astra scored lower than gpt-6-astra on 28 of the 42 tasks and higher on 14. Against
  gpt-5.6-sol it scored lower on 17 of the 43 and higher on 26.

## 7. What these figures cannot say

- **Which model is better.** A gap is between two setups. gpt-6.2-astra ran on another Azure resource, in another
  region, and a few days later. Codex gives each model instructions of its own. And our Codex is old: it is version
  0.147.0, and Codex's own list of models asks for 0.166.0 or later for gpt-6.2-astra and for 0.153.0 for gpt-6-astra.
  That may hold the newer model back more.
- **Whether either model should be our default.** That needs a rule fixed in advance, and there was none.
- **How large a small gap is.** Before the run we expected 45 tasks to show a gap four times out of five only if it is
  at least about 3 to 4 points. This one is smaller, so its size is known only roughly.
- **Whether the judge was as strict on 24 December as before.** The one change that we measured went upward: in December
  the judge gave more points on average than in November for the same answers. If that went on, gpt-6.2-astra, which was
  judged last, got too many points and the real gap is larger. Only a change the other way, toward stricter marks, would
  bring the gap closer to 0. The interval of the main figure ends 0.25 points from 0, so a change of that size would be
  enough for it to reach 0.
- **What a second try would give.** Each task was solved once. When gpt-5.6-sol solved these tasks twice, in November
  and in December, its average moved by 0.19 points, but one task moved by 33. So a single task says little. (Added on
  2026-12-25: that one task is a74ead3b, so its move is very likely not chance alone. Without it the average moved by
  -0.57 points, and the next largest move is 14.84.)
- **What gpt-6.2-astra scores on all 220 tasks.** These 45 were picked because an older model, gpt-5.4, had scored
  below 85 on each of them. They are harder than the rest.
- **Whether the judge favors its own answers.** The judge is one of the three models. This matters for the comparison
  with gpt-5.6-sol.
- **Which model answered every request.** Our records show the model and the effort that we asked for, and no report
  of another model. They do not prove that there was none.
- **Who is cheaper** (section 5), **and whether a model can hear.** No sound reaches any of the three. One task,
  4b894ae3, comes with audio files.

## 8. What comes next

- The pre-registration counts these 45 as the first 45 of the 220 if the setup works and stays as it is. It worked in
  this run: all 45 tasks were started, 43 left files, and at the end no stop sign was met. Whether it stays as it is
  has not been decided here.
- The other 175 tasks need their own registration, spending limit and yes from the owner. So does a second try of
  be830ca0.
- exp056, gpt-6-astra's retry run, has worked once more on the two tasks that gpt-6-astra lost here. Its grade became
  final on 24 December, after the figures above were fixed: 78.13 on be830ca0 and 65.13 on 61f546a8. These scores stand
  beside the figures here, not in their place, because gpt-6.2-astra has had no second try of be830ca0. 61f546a8 now has
  a score for both. There gpt-6.2-astra is 0.75 points lower, and with that task the main gap would be -1.63, over 43
  tasks.
- The fault of section 6 is still in our grader.

## 9. Where to look

| What | Where |
|---|---|
| The rules | [pre-registration](astra62-preregistration.md) and [amendment 1](astra62-preregistration-amendment-1.md) |
| The figures of sections 2 to 5, as printed and as data | [comparison.txt](../batch-runner/docs/run_records/astra62_head45_readout_20261224/comparison.txt) and [comparison.json](../batch-runner/docs/run_records/astra62_head45_readout_20261224/comparison.json) |
| The commands, the inputs and their digests | [commands.md](../batch-runner/docs/run_records/astra62_head45_readout_20261224/commands.md) |
| Tokens and bookings of every attempt | [controls_records](../batch-runner/docs/run_records/astra62_head45_readout_20261224/controls_records) |
| Every mark of the judge | the files `data/grades/exp060_a62_head45__judge_gpt-5_6-sol__*` |
| The answers | [HyeonSang/exp060_a62_head45](https://huggingface.co/datasets/HyeonSang/exp060_a62_head45/tree/3f64fae3af18e638082a04907a8263018f6834eb) on Hugging Face |
| The other two models' runs | [amendment 6](astra-preregistration-amendment-6.md) and [amendment 8](astra-preregistration-amendment-8.md) of gpt-6-astra's pre-registration |
| The test that recomputes this report | [test_astra62_head45_report.py](../scripts/__tests__/test_astra62_head45_report.py) |

## 10. All 45 tasks

In the order of the list. The last column is gpt-6.2-astra minus gpt-6-astra.

| Task | Whose work it is | gpt-6.2-astra | gpt-6-astra | gpt-5.6-sol | Gap |
|---|---|---|---|---|---|
| b7a5912e | Counter and Rental Clerks | 80.70 | 79.47 | 81.32 | +1.23 |
| 1752cb53 | First-Line Supervisors of Production and Operating Workers | 53.03 | 51.97 | 50.14 | +1.06 |
| a46d5cd2 | Private Detectives and Investigators | 90.62 | 92.67 | 88.15 | -2.05 |
| 90edba97 | Registered Nurses | 67.18 | 72.72 | 66.46 | -5.54 |
| be830ca0 | Industrial Engineers | lost | lost | 80.45 | - |
| b1a79ce1 | Producers and Directors | 91.42 | 88.68 | 89.72 | +2.74 |
| 76d10872 | Child, Family, and School Social Workers | 72.60 | 69.26 | 74.43 | +3.34 |
| 0ec25916 | Registered Nurses | 89.70 | 83.49 | 89.25 | +6.21 |
| 46b34f78 | Financial and Investment Analysts | 88.63 | 83.74 | 87.44 | +4.89 |
| ce864f41 | Project Management Specialists | 90.09 | 91.38 | 79.38 | -1.29 |
| b39a5aa7 | Financial Managers | 80.65 | 90.65 | 85.81 | -10.00 |
| ab81b076 | Sales Representatives, Wholesale and Manufacturing, Except Technical and Scientific Products | 86.54 | 89.62 | 90.38 | -3.08 |
| bf68f2ad | First-Line Supervisors of Production and Operating Workers | 91.07 | 94.46 | 89.46 | -3.39 |
| 4de6a529 | Securities, Commodities, and Financial Services Sales Agents | 64.32 | 66.27 | 63.47 | -1.95 |
| 6a900a40 | Sales Representatives, Wholesale and Manufacturing, Technical and Scientific Products | 95.10 | 95.29 | 90.98 | -0.19 |
| 6974adea | News Analysts, Reporters, and Journalists | 81.98 | 76.59 | 75.05 | +5.39 |
| ee09d943 | Accountants and Auditors | 75.68 | 76.80 | 68.31 | -1.12 |
| 045aba2e | Pharmacists | 77.81 | 80.03 | 80.00 | -2.22 |
| 575f8679 | Child, Family, and School Social Workers | 88.62 | 89.69 | 88.31 | -1.07 |
| 19403010 | Sales Representatives, Wholesale and Manufacturing, Except Technical and Scientific Products | 81.45 | 81.05 | 81.25 | +0.40 |
| 76418a2c | Shipping, Receiving, and Inventory Clerks | 81.11 | 91.94 | 60.63 | -10.83 |
| 87da214f | Customer Service Representatives | 77.41 | 84.26 | 84.19 | -6.85 |
| 4520f882 | Financial Managers | 49.13 | 50.63 | 39.11 | -1.50 |
| 11dcc268 | Shipping, Receiving, and Inventory Clerks | 52.71 | 57.36 | 64.65 | -4.65 |
| c44e9b62 | Administrative Services Managers | 85.25 | 86.80 | 88.36 | -1.55 |
| 4b894ae3 | Audio and Video Technicians | 80.00 | 74.04 | 71.73 | +5.96 |
| 7bbfcfe9 | Compliance Officers | 56.49 | 53.30 | 56.04 | +3.19 |
| 0fad6023 | General and Operations Managers | 81.85 | 77.20 | 85.68 | +4.65 |
| 27e8912c | Administrative Services Managers | 61.79 | 59.43 | 55.66 | +2.36 |
| a4a9195c | Shipping, Receiving, and Inventory Clerks | 77.71 | 84.15 | 83.34 | -6.44 |
| f9f82549 | Private Detectives and Investigators | 85.91 | 93.03 | 95.45 | -7.12 |
| bb863dd9 | Sales Representatives, Wholesale and Manufacturing, Technical and Scientific Products | 59.79 | 60.82 | 59.69 | -1.03 |
| 83d10b06 | Accountants and Auditors | 85.87 | 89.05 | 81.32 | -3.18 |
| a74ead3b | Child, Family, and School Social Workers | 59.35 | 55.88 | 95.88 | +3.47 |
| 7d7fc9a7 | Accountants and Auditors | 91.14 | 91.24 | 88.00 | -0.10 |
| 61f546a8 | Counter and Rental Clerks | 64.38 | lost | 55.93 | - |
| c2e8f271 | Computer and Information Systems Managers | 69.57 | 85.49 | 82.84 | -15.92 |
| a73fbc98 | Recreation Workers | 89.77 | 94.25 | 94.19 | -4.48 |
| c6269101 | Industrial Engineers | 64.26 | 68.24 | 77.42 | -3.98 |
| c7d83f01 | Financial and Investment Analysts | 91.42 | 93.72 | 88.53 | -2.30 |
| 4c18ebae | Compliance Officers | lost | 88.48 | lost | - |
| b5d2e6f1 | Order Clerks | 83.51 | 91.15 | 73.94 | -7.64 |
| b3573f20 | Sales Managers | 94.59 | 91.89 | 83.78 | +2.70 |
| 6dcae3f5 | First-Line Supervisors of Office and Administrative Support Workers | 86.51 | 87.25 | 92.52 | -0.74 |
| ec591973 | First-Line Supervisors of Non-Retail Sales Workers | 72.47 | 79.29 | 76.56 | -6.82 |
