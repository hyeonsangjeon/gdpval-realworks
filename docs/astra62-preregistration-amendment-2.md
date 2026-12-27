# gpt-6.2-astra pre-registration, amendment 2: the other 175 tasks, and how the 220 are read

Dated 2026-12-28.

**What this is about.** We give AI models office tasks from GDPval, OpenAI's public set. They hand in files, and an AI
grades these by a checklist. gpt-6.2-astra has done 45 of the 220 tasks (exp060, [the
report](astra62-head45-report.md)). Now it gets the other 175.

This file names [the registration](astra62-preregistration.md) of 2026-12-23 and its [amendment
1](astra62-preregistration-amendment-1.md) and edits neither. It registers two runs, exp061_a62_rest88 and
exp062_a62_rest87, and fixes before their first request how gpt-6.2-astra's result on all 220 tasks is read. Where it
says nothing, the two earlier files hold. Section 11 lists every rule of theirs that it changes.

**Words used here**

| Word | Meaning |
|---|---|
| Judge, grader | The judge is gpt-5.6-sol. It gives points for every item of the checklist. Our grader is the program around it: it picks the files that the judge reads and adds up the points |
| Score | The points that an answer got, in percent of the points on the items with a mark |
| Lost task | A task that started and ended without a score. Section 5 of the registration says whose loss it is. "Azure's" stands for Azure and the connection to it. That is a rule and not a finding: the log does not always say which end gave up |
| Codex | The command-line program that the models work through. A model can start a helper session in it, a sub-agent |
| Azure | The cloud that runs the models |
| Part | A solve is too long for one job at GitHub. So it goes in parts of about three hours, and each one goes on from the saved work of the one before |
| Answer key, lock | The key is the checklists and our judge's quotes from the official answers. By our mistake it lay within reach of the models' commands until 25 December 2026. The lock closes it while a model works ([the record](../batch-runner/docs/run_records/answer_key_on_runner_20261225.md), [how it works](../batch-runner/docs/solver_key_lock.md)) |
| exp059, exp042 | The two other models on all 220 tasks: gpt-6-astra in December and gpt-5.6-sol in November. Each task was solved once, and what Azure had refused or cut off once more |
| Gap | gpt-6.2-astra's score minus the other model's on the same task, averaged over the tasks |
| Interval | How far a gap could move with other tasks of the same kind, with 95% confidence. It covers no other source of error |
| Booked dollars | What our own cost check counts. It is not the bill |
| Mark, marked | The judge gives an item of the checklist a mark, and a few items get none. An answer is "marked" when the rules of a search (section 7) find enough content of the key in it. The two have nothing to do with each other |
| Token | A piece of text, often a few letters. New input is read for the first time, cached input is sent to the model again, and output is what it writes |

## 1. The question

**What does gpt-6.2-astra score on the 220 tasks when it is run and judged as gpt-6-astra was?** It is a measurement. It
has no pass mark, and whatever comes out is published.

When this was written, the scores of the 45 tasks were known (77.89 on the 43 with a score), and so were all scores of
the two other models. No answer of gpt-6.2-astra to one of the 175 existed.

## 2. The runs

| Run | Tasks | Checklist items | Digest of the list |
|---|---|---|---|
| exp060_a62_head45 | 45, done on 23 December | 2,167 | `431445866c61a815b0562268ad7324d68580ecc24c1732a2c873c27eb7b0ea71` |
| exp061_a62_rest88 | the 88 of gpt-6-astra's exp052, in its order | 4,240 | `08d42dd64c2bde9d96dc6c12c2edde23a89bde86186d7ca2ffdb2f8b08fac442` |
| exp062_a62_rest87 | the 87 of gpt-6-astra's exp053, in its order | 4,046 | `d1be17dce4912ce6574775f0c0d00ad957a3d64f3a0de4d93010598a3ac32c31` |

Each of the 220 tasks is in them once. The 175 ids are at the end of this file. The number exp064 is kept for the one
retry round (section 4), and exp065 for the entry that puts the runs together.

**What is the same as for exp060:** the model, Codex and its settings, the prompt, the limit of 30 minutes, the Azure
resource, the booked prices, the judge and our grader. The grader's program is byte for byte the one that graded exp060
and gpt-6-astra's 220. For gpt-5.6-sol's 220 in November one line of it was different, and that line grades nothing.

**What is not:**

| What | What it can do to the result |
|---|---|
| The lock. The key is closed, and with it everything else of ours that a solve does not need. The model can find files that say so | Without the key an answer is more likely to be worth less than to be worth more. The lock could also make the work harder. Nothing here can tell how much either is |
| The date, and with it some software packages, GitHub's machine image and how busy Azure is | It can move a score either way, and we do not know by how much. We name the packages and the image for every part |
| The judge may drift from month to month. In December it gave the same 20 answers 0.62 points more than in November. That can be chance: 9 went up and 11 went down | It is not measured from December on. We say so beside the gaps |

**The first request to gpt-6.2-astra is the same as for exp060.** We built it offline with the real Codex program at
exp060's version of our code and at today's. Later requests hold what the model's commands print, and the lock can
change that.

## 3. The first 45 tasks

**They count as they are.** The owner decided this on 2026-12-27 at 17:59 UTC, with the word "그대로" ("as they are"). The
scores of the 45 were known then, and no task of the 175 had been sent.

- **On 23 December we wrote** that the 45 count as the first 45 of the 220 if the setup stays as it is, and that they
  are solved again if it has to change. The lock is a change.
- **For counting them:** our searches found nothing of the key in 41 of the 43 answers. (The record of 25 December says
  40, because one large file was searched apart.) The other two, a picture and a sound file, hold no text. The two other
  models had the key within reach on these tasks too, so there the three are alike. And the first request is the same.
- **Against it:** we can say of the 175 that our copy of the key was closed, and not of all 220. And [our page on the
  lock](../batch-runner/docs/solver_key_lock.md) says that a score only counts for the model's own work if the key is
  out of reach while the model works. On the 45 it was within reach, for all three models.
- **Every text that gives an average of the 220 says this in the same paragraph,** and gives the 45 and the 175 apart.
- **The two averages apart say nothing about the key.** The 45 are the harder tasks. They were picked because gpt-5.4
  had scored below 85 on each. gpt-5.6-sol averaged 78.2 on them in November and 88.7 on the others, with the key within
  reach on all of them.
- If the 45 are ever solved again, that is a new measurement beside this one.

## 4. Lost tasks and the one retry round

The table in section 5 of the registration stays, with one change: a task that never started (below). We also say one
row more exactly. Azure answers some requests with HTTP 400, the code for a request that it does not accept:

- **It is our setup's loss** if Azure refuses a setting, or a request with more pictures than it takes. [Azure takes
  50](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/responses) in one request, and with each request our
  version of Codex sends every earlier picture again. In 888 attempts through Codex since September this happened once,
  to gpt-5.6-sol in exp063. No attempt of the two other models at the 220 ended this way. We leave it as it is, because
  a guard against it would change the setup.
- **It is the model's loss** if the conversation no longer fits, or if the content filter or a check for breaches of the
  usage policy stopped it.
- **Any other refusal with HTTP 400** counts as our setup's loss, as in that table.

One ending looks like a broken connection and is none: Codex writes "stream disconnected" also when a reply has reached
the model's own output limit ("reason: max_output_tokens"). That is the model's loss.

**There is one retry round for the whole 220.** It starts when both new runs are solved and judged, or stopped for good.
Only then is it known what they leave of the money (section 9).

- It takes every task lost on Azure's side or our setup's: be830ca0 of exp060, and those of exp061 and exp062. The list
  follows from the job logs alone. A dated note names each task and its line in the log before the round is sent.
- A retried task gets the full 30 minutes, the same setup, the lock and the same judge. **Its new answer counts,
  whatever it scores.** If it is lost again, for any reason, it counts 0. There is no second round.
- Not solved again: our own limit of 30 minutes, the content filter, no file handed in, no named cause, and an answer
  that our grader gave no score.
- **A task that never started** is not lost, whether our cost check refused it, Codex reported another context window or
  its run was stopped for good. Section 8 stops the run for it, so the owner of this project decides before that run is
  judged whether the task is solved later, in the retry round for example. If so, its answer counts like a first one, in
  the figures for the first attempts too. If not, the 220 stay incomplete: we give no average over all 220, the task
  leaves b and d (section 6) for both models, and we say beside the figures how many tasks are missing. The same holds
  for a task that the retry round has no money to start.
- **Every answer is judged once,** and that score counts. A later judging would be a measurement of its own.
- The published figures of exp060 do not change. be830ca0's new score counts in the 220 only, and it is the only one of
  the 45 from behind the lock.

## 5. The averages

With the retry: the average over the tasks with a score, which is the headline as for the two other models, and the
average over all 220, a lost task as 0. Beside them:

- the same two for the first attempts, and the same two with checklist items without a mark as 0;
- the 45 and the 175 apart;
- every lost task with whose loss it is, and minutes, tokens and booked dollars per task.

An average has no interval, because it covers every task there is. A second solve would still move it.

## 6. The gaps

Both use the other model's 220 with its own retry.

**Main: gpt-6.2-astra minus gpt-6-astra (exp059).**

**Second: gpt-6.2-astra minus gpt-5.6-sol (exp042), without 0353ee0c, 02aa1805, 1d4672c8 and f2986c1f.** gpt-5.6-sol's
answers to these four hold content of the key, and [amendment 16](astra-preregistration-amendment-16.md) says that their
scores are not compared with any other run's. The tasks are left out for both models. Beside it stand:

- the same gap with gpt-5.6-sol's new scores for three of them, from behind the lock (exp063; f2986c1f has none), and
  once more without 0353ee0c. A looser reading of one rule would mark the new answer to it, and [the record of 27
  December](../batch-runner/docs/run_records/marked6_readout_20261227.md) gives its figures in both ways too. We chose
  these after those scores were seen;
- the same gap without 0818571f as well. Nobody has searched gpt-5.6-sol's answer to it (section 7). With gpt-6-astra in
  the place of gpt-6.2-astra this one task decides whether the interval holds 0.

What we say about gpt-5.6-sol goes by the gap without the four tasks. If one of those beside it leads to another
sentence, both stand in the same paragraph.

**For each of the two we give**

| | Over | An item without a mark |
|---|---|---|
| a, **the main figure** | the tasks with a score for both | left out |
| b | all tasks, a lost task as 0, without those that never started and those where our grader gave either model no score | left out |
| c | as a | counts 0 |
| d | as b | counts 0 |

and a once more for the 45 and for the 175. For the 45 these are not the gaps in exp060's report: here both Astra models
count with their retry, and gpt-5.6-sol with its answers of November.

We take no difference between two averages. They are not over the same tasks, and our grader's zeros do not fall evenly
([record of exp059](../batch-runner/docs/run_records/astra220_readout_20261224.md)).

**The interval** is the one of section 6 of the registration, with the tasks in the order of exp060, exp061 and exp062.

**What we will say**

- If the interval of a holds 0, the published sentence stands: "These [number] tasks do not show a gap between [the one]
  and [the other]. That does not prove that there is none." The number is that of b.
- If it does not, and b points the same way, we say which setup scored higher on the tasks with a score for both. The
  gap, its interval and b stand in the same sentence.
- If a and b point in different directions, we call neither higher.
- **With every gap we say in the same sentence that on the 175 tasks only gpt-6.2-astra worked with the key closed, and
  that this is more likely to have cost it points than to have helped it.** With the scores of exp063 the sentence says
  on how many of these tasks gpt-5.6-sol did so too.
- **If a is under 1 point, either way,** the same sentence says that a change of the judge can be that large.
- If a against gpt-6-astra is 5 points or more, either way, we look for a fault before we report. What we find stands
  beside the figures and changes none of them.

**Single tasks.** One task says little. On 42 tasks gpt-5.6-sol's score moved by up to 14.84 points between November and
December. On 6dcae3f5 its answers of November and of 27 December, neither of them marked, are 21.94 points apart.

**What else is left out of the gaps,** for both models at once and named with its reason: a task without a score (a and
c), a task that never started or an answer that our grader gave no score (b and d), and an answer that another model may
have given, by the run's record. The averages keep the last kind and name it. The tasks that the second gap leaves out
and the marked answers of section 7 have rules of their own. Any other look is called "chosen after the scores were
seen".

**The program** for these figures, `scripts/a62_full220_readout.py`, is in this repository before the first of the 175
is judged. On published runs it has to give the published figures. A later change to it is named beside the figures.

## 7. The search and the count

**Before each judging is sent, the new answers are searched for content of the key.** The search changes no score. An
answer in which it finds enough for a rule below is marked and keeps its score, and the figures with it stay the main
ones. Every figure that uses it stands once more without that task, for both models, as in amendment 17 of gpt-6-astra's
rules.

0818571f is left out. An earlier answer to it (exp044) held names of people from other websites, and since then we open
none. So the search covers 174 of the 175. The answers of the retry round are searched by the same rule, be830ca0's too.

Claude Code, an AI assistant made by Anthropic, another maker of AI models, does the search. It uses a program and one
rule for all tasks. Both were fixed before the first request.

**The rule.** An answer is compared with the unmarked earlier answers to the same task. It is marked if one of these two
holds:

1. **Wording.** It holds more strings of the checklist than 10 plus twice the highest number in any of those answers,
   and they come from at least 5 items. This limit is the line of the task.
2. **Figures.** Our judge had quoted some figures of the official answer and not the others. The new answer holds at
   least 5 of the quoted ones, plus twice the highest such number in any of those answers. And its share of the others
   is under a tenth of its share of the quoted ones. Whoever works the figures out finds both kinds.

- **Words.** A string is five words in a row, at least three of them with three letters or more. It counts if it stands
  in neither the task, its files, the official answer nor a public page that we compared. A figure has at least four
  digits, zeros at its ends not counted, and is not a year. It counts if it stands in neither the task, its files nor
  the checklist. The earlier answers are those of gpt-5.4, gpt-5.6-sol, gpt-6-astra and gpt-6.2-astra that we have,
  without two GitHub Copilot runs whose machine had an open network (exp044 and exp046).
- **Tried on 690 earlier answers,** each as if it were new. The rule marks five of the seven that [the record of 25
  December](../batch-runner/docs/run_records/answer_key_on_runner_20261225.md) marks. It misses f2986c1f, whose two
  copied remarks stand in the official answer and not in the checklist, and 6dcae3f5, which holds one item in changed
  words. It marks none of the 410 answers of gpt-5.4, gpt-6-astra and gpt-6.2-astra, and one of the 273 others, all by
  gpt-5.6-sol. We take that one to be honest: exp040's answer to a69be28f lists products in the order of their sales,
  which follows from the task's own file. So it stays among the answers that set the line, which is 108 for this task.
- **Tried on made-up answers.** Twelve copied items of the checklist were marked for each of the 219 tasks. Three long
  honest answers, which Claude Code wrote from the text of the task alone, were not.
- **The rule was fitted to the earlier answers.** Our first form was "more than 10, or more than twice the highest
  earlier number, whichever is greater". It would have marked one of the 410, so we changed it. How the rule does on new
  answers is not known. None marked of 410 still leaves room for about one false mark in the 174 (95% limit).
- **What it cannot see.**
  - A checklist put into other words, or fewer than five copied items. Where the line is high, more has to be copied:
    for 43dc9778, with its line of 32, five items picked at random are marked in about 5 of 100 tries, and ten in about
    70.
  - Pictures, sound and video.
  - An official answer copied as a whole, because it holds quoted and other figures alike.
  - For most tasks, facts: the part on figures can be met in only 9 of the 174 new tasks, all of them in exp062.
  - Nearly all earlier answers were written with the key within reach. If one of them holds some of it that we did not
    see, the line of its task is too high.
  - So no mark does not mean that nothing of the key is there.
- **What is missing.** For 28 of the 174 tasks OpenAI published no official answer, and for 11 we did not have all of
  it. For 23 a given file is a picture, a sound or the like, and for 21 a page that the task names could not be read.
  There the count of strings can be too high. For one task there is no earlier answer to compare with, and for eight
  only one.
- **For 0353ee0c, 02aa1805, 1d4672c8 and f2986c1f** the rules of [amendment
  17](astra-preregistration-amendment-17.md) (section 6) hold as well, with its own program. Only they can see
  f2986c1f's two remarks.
- **The number stands as it is counted,** also when the subject of the task explains the strings. Then the reason is
  given beside it.
- **Reading.** The program also names answers that the rule does not mark but that have something to look at, such as
  sentences that come back from an earlier answer. They are read before the judging. What is found there is described
  and marks nothing. Reading adds a mark in one case only: text that the program could not open is saved in a form that
  it can open and counted again, and we say so. For the four tasks above, amendment 17 says what reading can change.
- **What we publish,** before the judging is sent: for every task the counts, the line, the result, also when nothing is
  found, and how many of its files were not read. The program and what it compares with are not published, because the
  second is the key. The list of the sha256 of all these files has itself the sha256
  `d67294014f511054ba9e51d7ff6d0840029aa77596611b397327dc9b6e413260`.
- With our copy closed, content of the key could come from the model's memory. The key has been public since February
  2026, and [OpenAI's page](https://developers.openai.com/api/docs/models/gpt-6.2-astra) on gpt-6.2-astra says that it
  knows the world up to 18 May 2026.

**The count.** For each attempt the record says how many places outside the task's folder the model's commands named, by
kind. We publish the table for all 175 tasks. A count above 0 for our data folder, the history of the repository or our
copy of OpenAI's table with the checklists shows that commands of this model go there while it works. It does not show
what they looked for. Every text that gives an average of the 220 then says so beside what it says about the 45 (section
3). 0 does not show that no command went there. No number in the table changes a score.

## 8. When we stop and ask

Claude Code reads the signs after every part, over the run so far, with `scripts/stop_signs.py`. If every sign that is
due can be read and none is met, it sends the next part without asking. If one is met, neither the next part nor the
judging is sent until the owner has decided. If one cannot be read, nothing is sent either: we look for what is missing,
and ask the owner if it cannot be had. Two more things hold the run until the owner has decided: a part that died
(section 9 of the registration), and a report by Codex of another context window than the 1,000,000 tokens that we ask
for.

| Sign | Stop and ask when |
|---|---|
| Cost | From the 44th task started on: more than 5.31 (exp061) or 5.37 (exp062) booked dollars per task started. At that pace the money for solving ends before the last task. An attempt that reported no tokens is booked at 48. That is taken off the money once and is not in the pace. The same holds for what an earlier start of the run had booked (section 10) |
| Tokens | gpt-6.2-astra's average is more than 1.5 times above or below what we expect, for new input, cached input or output. We expect gpt-6-astra's average on the same tasks, x 0.7 for new input and as it is for the two others |
| Time | More than 1.5 times gpt-6-astra's minutes per attempt on the same tasks |
| Our 30-minute limit | More than 15% of the attempts, and at least 3 |
| All of the model's losses | More than 15% of the attempts, and at least 3 |
| Azure's losses, our setup's with them | 3 within 10 minutes of each other, or 13 in a run |
| Attempts that reported no tokens | More than 3 in a run |
| Content filter | 3 in any 25 tasks in a row |
| A failure without a named cause, another model, a sub-agent, a task refused by our cost check | Any case |

- **Tokens** are compared over the tasks so far that both models finished with whole counts, at least five. exp060's
  way, one line for the whole run, could easily have stopped exp061 after its first part with nothing wrong: its first
  tasks are small ones. On the 45 gpt-6.2-astra used 0.67 times gpt-6-astra's new input, and on the smaller half of the
  42 that both finished 0.79 times.
- **The two shares.** The registration stops at more than 10%. On these 175 tasks 8 losses count as gpt-6-astra's own.
  At that rate the old line would stop a healthy run of 88 in about one case in five, and the new one in about 3 of 100.
  A setup that loses a quarter of its answers would still be seen after the first part in about 7 of 10 cases, and after
  the second in 9 of 10. One that loses 15% would be found in about 7 of 10 runs.
- **A request that timed out** counts as the model's loss until the job log has been read and the case is named as
  Azure's. That is done after every part, before the signs are read.
- **A failure without a named cause** is one that the table in section 5 of the registration does not name. Three of the
  model's losses in section 4 are of this kind and stop the run as well: a conversation that no longer fits, a stop by
  the check of the usage policy, and a reply that has reached the model's own output limit.
- **Another model** is also another version than gpt-6.2-astra-2026-11-17 (section 10).
- **A sign on which the owner has decided** stops the run again only when a further case is added. For cost, tokens and
  time the decision says from where on they are read again.
- The chances are from simulations that draw on gpt-6-astra's December runs. They are estimates.
- **The retry round** has only a few tasks. The note that names them (section 4) also says when it stops.

## 9. Money

**The ceiling is USD 1,500 for everything that is left: both solves, both judgings and the retry round.** The owner was
told this figure, an expected booking of about 900, and that the parts follow each other without a question as long as
no sign is met. The answer was "보내" ("send it"), on 2026-12-27 at 15:12 UTC.

| | exp061 | exp062 |
|---|---|---|
| Solving: exp060's 131.71 booked for 45 tasks, x the tasks x 1.25 | 321.97 | 318.31 |
| + three attempts that Azure refuses at the first request, at 48 each | 144.00 | 144.00 |
| + 48 held back for one attempt | 48.00 | 48.00 |
| Together, up to the next 5 | **515** | **515** |
| Judging: exp060's 114.36 booked for 2,062 items, x the items of the checklists, + 2.00 for a short text that gpt-5.6-sol writes about the run | 237.15 | 226.39 |
| Up to the next 5 | **240** | **230** |
| Ceiling | **755** | **745** |

- The two ceilings use up the 1,500. **The retry round gets what the runs leave of it,** by an entry of its own. If that
  is too little for all of its tasks, the owner is asked before it is sent.
- Attempts start while booked solving is at most 467. An attempt that has started is not stopped for money.
- Azure should bill nothing for a request that it refuses, but we book the most it can have cost. In November Azure
  refused three tasks of gpt-5.6-sol within two minutes.
- Once a solve has started, a higher ceiling does not reach it: every part runs the first part's code.

## 10. Order, and what does not change meanwhile

1. One small request to the model's address. It shows that the address answers and which version does. If that is not
   gpt-6.2-astra-2026-11-17, which answered on 23 December, nothing is sent until the owner has decided.
2. exp061's solve, part after part. Then exp062's. Solves of gpt-6.2-astra go one after another.
3. The search, a free rehearsal that calls no model, and the judging of each run. exp061 may be judged while exp062 is
   solved. Judgings go one at a time.
4. The retry round, with the same small request before it.
5. The report on the 220.

**If a judging breaks off,** it goes on from what it has saved, under the same ceiling. An answer that has all its marks
is not judged again. If a judging reaches its ceiling, it publishes no score, and the owner is asked.

The scores of exp061 and exp062 are public on GitHub as soon as they are judged, and on the dashboard with its next
update. **Each run is about 40% of the tasks, and nothing is concluded from one of them.** The score of exp061 has no
part in a decision about exp062.

**If the lock refuses a part,** nothing was paid for in that part. If it refuses a later part again and again, the run
cannot go on: every part runs the first part's code, the lock included. Then the owner decides about a new start. It
solves all tasks of the run again, and only its answers count. We say what the first start had solved and booked.

**Until the last judging of this file,** these stay as they are: our grader's program (in `batch-runner/`: `core/`,
`step8_grade.py` and `scripts/download_inference_from_hf.py`), its instructions, its schema, its libraries (also there:
`requirements*.txt` and `grading_constraints/`) and `grade-run.yml`. From exp061's first part to the first part of the
retry round, the lock and gpt-6.2-astra's Codex entry do not change either. If one of them has to change, we stop and
ask.

## 11. What this file changes

| Rule of 23 December | Here |
|---|---|
| The 45 are solved again if the setup has to change (section 1) | They count as they are, by the owner's decision (section 3) |
| Every part waits for a person (sections 4 and 9) | Claude Code reads the signs after every part, and sends the next one if none is met |
| Retry scores stand beside the first ones (section 5) | In the 220 they count |
| The lines for cost, tokens and time are fixed numbers, and cost is read from the first part on (section 7) | Section 8: tokens and time are compared with gpt-6-astra's on the tasks so far. Cost has one line for each run and is read from the 44th task on |
| More than 10% for our 30-minute limit and for all of the model's losses (section 7) | More than 15%, and at least 3 |
| 8 of Azure's losses in all, any attempt without tokens (section 7) | 13 in a run, more than 3 in a run. The runs are about twice as long, and there is money for three |
| HTTP 400 is a refusal of our settings (section 5) | Section 4 says which of these refusals are our setup's loss and which are the model's |
| A task that our cost check never let start counts 0, and a retry run cannot take it (sections 5 and 7) | It is not lost, and the 220 are not complete without it. The retry round takes it if the owner says so (section 4) |
| In the gap over all tasks, a task without a score counts 0, whatever the reason, and this gap has to point the same way as the main one (sections 5 and 6) | b takes its place. A task that never started and one that our grader gave no score leave b and d for both models (section 6) |
| The gap to gpt-5.6-sol is over all tasks of the list (section 6) | Four tasks are left out for both models, and more readings stand beside it (section 6) |
| A sign that is met holds the run until the owner has decided (section 7) | The same. After that decision only a further case stops the run again (section 8) |
| After a report of another context window the later tasks are lost (section 7) | They never started, so they are not lost (section 4) |
| The other models' scores on the 45 are those of December, and gpt-6-astra's retry stands beside them (section 6) | In the 220 gpt-6-astra counts with its retry, and gpt-5.6-sol with its answers of November, the only ones that it has to all 220 (section 6) |
| Each part's record is downloaded with the owner's yes (section 7) | The yes of 27 December covers the records of all parts and the new answers |

## 12. What this cannot show

- **Which model is better.** A gap here is a gap between two setups. Section 4 of the registration lists what else
  differs.
- **Whether the judge favors its own answers.** gpt-5.6-sol is the judge, and the second gap is measured against its own
  answers.
- **How good the model is with the web.** Its commands have no network, and Codex offers it no web search. The main
  sessions of the two other models had none either. That may matter: almost all of gpt-6-astra's gap to gpt-5.6-sol lay
  on 37 tasks where gpt-6-astra wrote that it could not reach the web ([record of
  exp059](../batch-runner/docs/run_records/astra220_readout_20261224.md)).
- **What the answers are worth without the faults of our grader.** We know of these and leave them in. Sometimes it
  gives an answer no score: seven of gpt-6-astra's, all among the 175. Sometimes it keeps a file from the judge that the
  checklist asks for. Stills of a film can come from an earlier moment than the one printed on them. Sound is judged
  through another model. So the averages can be too low by an amount that we do not know. A repair now would grade the
  175 differently from all the answers that they are compared with. It comes afterwards, for all models at once.
- **How good the model is on the version of Codex that it asks for** (0.166.0 or later). We use 0.147.0 for all. That
  may hold it back more than the two others.
- **What the lock does.** The 45 and the 175 are different tasks.
- **Whether an answer comes from memory.**
- **Small gaps.** From the 45 tasks we expect to know the main gap to about 0.7 to 1 point either way, and the judge's
  drift comes on top.

## The 175 tasks, in order

```
7b08cd4d-df60-41ae-9102-8aaa49306ba2
43dc9778-450b-4b46-b77e-b6d82b202035
f84ea6ac-8f9f-428c-b96c-d0884e30f7c7
a328feea-47db-4856-b4be-2bdc63dd88fb
17111c03-aac7-45c2-857d-c06d8223d6ad
99ac6944-4ec6-4848-959c-a460ac705c6f
f9a1c16c-53fd-4c8f-88cc-5c325ec2f0bb
38889c3b-e3d4-49c8-816a-3cc8e5313aba
ff85ee58-bc9f-4aa2-806d-87edeabb1b81
1b1ade2d-f9f6-4a04-baa5-aa15012b53be
93b336f3-61f3-4287-86d2-87445e1e0f90
15ddd28d-8445-4baa-ac7f-f41372e1344e
24d1e93f-9018-45d4-b522-ad89dfd78079
05389f78-589a-473c-a4ae-67c61050bfca
bbe0a93b-ebf0-40b0-98dc-8d9243099034
85d95ce5-b20c-41e2-834e-e788ce9622b6
36d567ba-e205-4313-9756-931c6e4691fe
2696757c-1f8a-4959-8f0d-f5597b9e70fc
dfb4e0cd-a0b7-454e-b943-0dd586c2764c
cebf301e-5ea7-41ae-b117-ad8f43e7ac22
2ea2e5b5-257f-42e6-a7dc-93763f28b19d
c357f0e2-963d-4eb7-a6fa-3078fe55b3ba
a45bc83b-22f9-4def-8d89-9c5661b2b86f
a10ec48c-168e-476c-8fe3-23b2a5f616ac
fccaa4a1-1c39-49ac-b701-55361a19966b
f5d428fd-b38e-41f0-8783-35423dab80f6
2fa8e956-7b35-4c13-95dc-027f02be318b
0e4fe8cd-16d0-4f41-8247-6385b4762582
a0ef404e-82a6-4507-bff1-633d7c8e0004
aa071045-bcb0-4164-bb85-97245d56287e
476db143-163a-4537-9e21-fe46adad703b
f3351922-dbdd-45da-85c5-e7110696bbe5
61717508-4df7-41be-bf97-318dfb2475c0
0ed38524-a4ad-405f-9dee-7b2252659aad
d025a41c-c439-4ee1-bc79-dd5c94b27a2d
401a07f1-d57e-4bb0-889b-22de8c900f0e
afe56d05-dac8-47d7-a233-ad1d035ca5bd
9a8c8e28-ce76-408b-83c3-488422892e58
3a4c347c-4aec-43c7-9a54-eb1f816ab1f9
ec2fccc9-b7f6-4c73-bf51-896fdb433cec
8c8fc328-69fc-4559-a13f-82087baef0a1
e222075d-5d62-4757-ae3c-e34b0846583b
c94452e4-39cd-4846-b73a-ab75933d1ad7
75401f7c-396d-406d-b08e-938874ad1045
a941b6d8-4289-4500-b45a-f8e4fc94a724
8079e27d-b6f3-4f75-a9b5-db27903c798d
e21cd746-404d-4602-b9d2-01d2812c5b87
9e8607e7-a38a-491f-ace1-e5ea7dc477cb
a1963a68-1bea-4bb1-b7e0-145c92a57449
5f6c57dd-feb6-4e70-b152-4969d92d1608
b78fd844-db76-448e-a783-5e9877cb74c2
62f04c2f-e0f7-4710-876c-54ee9c2e8256
3f821c2d-ab97-46ec-a0fb-b8f73c2682bc
e996036e-8287-4e7f-8d0a-90a57cb53c45
327fbc21-7d26-4964-bf7c-f4f41e55c54d
1aecc095-4d76-4b89-b752-1a0f870502cd
0353ee0c-18b5-4ad3-88e8-e001d223e1d7
40a8c4b1-b169-4f92-a38b-7f79685037ec
4d1a8410-e9c5-4be5-ab43-cc55563c594c
8c823e32-537c-42b2-84ba-635d63c2853a
eb54f575-93f9-408b-b9e0-f1208a0b6759
11e1b169-5fb6-4d79-8a83-82ddf4987a85
a95a5829-34bb-40f3-993b-558aed6dcdef
22c0809b-f8db-489e-93b3-b4da225e3e0e
efca245f-c24f-4f75-a9d5-59201330ab7a
9e39df84-ac57-4c9b-a2e3-12b8abf2c797
68d8d901-dd0b-4a7e-bf9a-1074fddf1a96
bd72994f-5659-4084-9fab-fc547d1efe3b
211d0093-2c64-4bd0-828c-0201f18924e7
d4525420-a427-4ef2-b4e9-2dcc2d31b3b6
45c6237b-f9c9-4526-9a8d-6a5c404624ec
cecac8f9-8203-4ebd-ad49-54436a8c4171
8f9e8bcd-6102-40da-ab76-23f51d8b21fa
02314fc6-a24e-42f4-a8cd-362cae0f0ec1
4d61a19a-8438-4d4c-9fc2-cf167e36dcd6
6436ff9e-c5f2-47ba-9aaa-49d89b0594ab
8a7b6fca-60cc-4ae3-b649-971753cbf8b9
40a99a31-42d6-4f23-b3ec-8f591afe25b6
b9665ca1-4da4-4ff9-86f2-40b9a8683048
cd9efc18-d14a-4f69-8531-5d178a08084d
a97369c7-e5cf-40ca-99e8-d06f81c57d53
3f625cb2-f40e-4ead-8a97-6924356d5989
aad21e4c-1d43-45fc-899a-97754a1b1b63
8314d1b1-5b0f-42a4-b5d5-91c0867b0913
5e2b6aab-f9fb-4dd6-a1a5-874ef1743909
46fc494e-a24f-45ce-b099-851d5c181fd4
3940b7e7-ec4f-4cea-8097-3ab4cfdcaaa6
8077e700-2b31-402d-bd09-df4d33c39653
5a2d70da-0a42-4a6b-a3ca-763e03f070a5
74d6e8b0-f334-4e7e-af55-c095d5d4d1a6
81db15ff-ceea-4f63-a1cd-06dc88114709
61b0946a-5c1c-4bf6-8607-84d7c7e0dfe0
61e7b9c6-0051-429f-a341-fda9b6578a84
c9bf9801-9640-45fa-8166-1ab01f2d98e4
f1be6436-ffff-4fee-9e66-d550291a1735
41f6ef59-88c9-4b2c-bcc7-9ceb88422f48
a0552909-bc66-4a3a-8970-ee0d17b49718
6d2c8e55-fe20-45c6-bdaf-93e676868503
4b98ccce-9e42-44e9-9115-6fc3e79de288
60221cd0-686e-4a08-985e-d9bb2fa18501
ef8719da-18e5-4bfe-b986-399652d77376
3baa0009-5a60-4ae8-ae99-4955cb328ff3
5d0feb24-e8b6-4ace-b64f-d5cd1a8b563d
1a78e076-445e-4c5d-b8ce-387d2fe5e715
1b9ec237-bf9c-41f9-8fa9-0e685fcd93c6
0112fc9b-c3b2-4084-8993-5a4abb1f54f1
772e7524-174e-4c88-957e-6e510b61ea69
e6429658-4de1-42dd-a9e0-2d2b9b02fb10
f841ddcf-2a28-4f6d-bac3-61b607219d3e
47ef842d-8eac-4b90-bda8-dd934c228c96
1137e2bb-bdf9-4876-b572-f29b7de5e595
c3525d4d-2012-45df-853e-2d2a0e902991
9a0d8d36-6233-4c76-9107-0d1f783c7340
664a42e5-3240-413a-9a57-ea93c6303269
feb5eefc-39f1-4451-9ef9-bffe011b71dd
3600de06-3f71-4e48-9480-e4828c579924
c657103b-b348-4496-a848-b2b7165d28b2
ae0c1093-5ea8-4b84-a81e-53ebf7a4321d
57b2cdf2-ad62-4591-aa91-aad489740320
84322284-5c2c-4873-b507-b147449d209d
6241e678-4ba3-4831-b3c7-78412697febc
e14e32ba-d310-4d45-9b8a-6d73d0ece1ae
e4f664ea-0e5c-4e4e-a0d3-a87a33da947a
a079d38f-c529-436a-beca-3e291f9e62a3
02aa1805-c658-4069-8a6a-02dec146063a
fd6129bd-f095-429b-873c-dcc3137be2c3
58ac1cc5-5754-4580-8c9c-8c67e1a9d619
3c19c6d1-672c-467a-8437-6fe21afb8eae
a99d85fc-eff8-48d2-a7d4-42a75d62f18d
55ddb773-23a4-454c-8704-d432fe1b99d9
1e5a1d7f-12c1-48c6-afd9-82257b3f2409
0419f1c3-d669-45d0-81cd-f4d5923b06a5
ed2bc14c-99ac-4a2a-8467-482a1a5d67f3
46bc7238-3501-4839-b989-e2bd47853676
2d06bc0a-89c6-4e89-9417-5ffe725c1bc6
fd3ad420-6f7d-43b1-a990-c0c5c047d071
0818571f-5ff7-4d39-9d2c-ced5ae44299e
6074bba3-7e3a-4b1c-b8c6-a15bb6695c3b
5ad0c554-a7a2-48cd-b41a-ebc1bff4a9de
11593a50-734d-4449-b5b4-f8986a133fd8
94925f49-36bc-42da-b45b-61078d329300
90f37ff3-e4ed-4a0b-94bb-bed0f7def1ef
d3d255b2-f5f2-4841-9f62-2083ec9ef3da
403b9234-6299-4b5f-a106-70c1bc11ec4c
1bff4551-1d54-4e37-b2e0-d5c3f2ea4a45
650adcb1-ed19-4f88-8117-77640f7b94b6
01d7e53e-0513-4109-a242-8ccaf442cd21
116e791e-890c-42b1-ba90-1db02e8bfd45
dd724c67-8118-4b99-ab50-4761af705c3b
7151c60a-d4cb-4fc4-8169-3d4cb446e6b9
91060ff0-3eb5-4ddf-9edb-f6758b95499e
8384083a-c31b-4194-80ba-4d335a444918
f2986c1f-2bbf-4b83-bc93-624a9d617f45
ffed32d8-d192-4e3f-8cd4-eda5a730aec3
a69be28f-9a84-47c9-992e-b90446cdca9d
788d2bc6-82df-4dc7-8467-a0f31405dc14
74ed1dc7-1468-48a8-9071-58775c0d667a
69a8ef86-4e69-4fe2-9168-080f1e978e67
d7cfae6f-4a82-4289-955e-c799dfe1e0f4
7ed932dd-244f-4d61-bf02-1bc3bab1af14
105f8ad0-8dd2-422f-9e88-2be5fbd2b215
b57efde3-26d6-4742-bbff-2b63c43b4baa
15d37511-75c5-4c7f-81f1-16e00c0d95f3
fe0d3941-e32c-4bf1-a643-b566d2b4cb3c
9efbcd35-186d-49b6-ac24-28ee2bc9a263
1d4672c8-b0a7-488f-905f-9ab4e25a19f7
4c4dc603-c21c-4284-8fb1-1b827c1fddf4
bb499d9c-0263-4684-9238-75e8e86077b1
5349dd7b-bf0a-4544-9a17-75b7013767e6
552b7dd0-96f4-437c-a749-0691e0e4b381
0e386e32-df20-4d1f-b536-7159bc409ad5
7de33b48-5163-4f50-b5f3-8deea8185e57
854f3814-681c-4950-91ac-55b0db0e3781
4122f866-01fa-400b-904d-fa171cdab7c7
2c249e0f-4a8c-4f8e-b4f4-6508ba29b34f
```
