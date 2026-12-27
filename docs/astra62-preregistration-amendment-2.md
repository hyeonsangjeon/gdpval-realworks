# gpt-6.2-astra pre-registration, amendment 2: the other 175 tasks, and how the 220 are read

Dated 2026-12-28. This file names `docs/astra62-preregistration.md` (dated 2026-12-23) and its amendment 1 and edits
neither. It registers two runs, exp061_a62_rest88 and exp062_a62_rest87, and fixes before their first request how
gpt-6.2-astra's result on all 220 tasks is read. Where it says nothing, the two earlier files hold. Section 11 lists
every rule of theirs that it changes.

**What this is about.** We give AI models office tasks from GDPval, OpenAI's public set, and an AI grades the files that
they hand in by a checklist. gpt-6.2-astra has done 45 of the 220 tasks (exp060, [the report](astra62-head45-report.md)).
Now it gets the other 175.

**Words used here**

| Word | Meaning |
|---|---|
| Judge, grader | The judge is gpt-5.6-sol. It gives points for every item of the checklist. Our grader is the program around it: it picks the files that the judge reads and adds up the points |
| Score | The points that an answer got, in percent of the points on the items with a mark |
| Lost task | A task that ended without a score |
| Codex | The command-line program that the models work through |
| Azure | The cloud that runs the models |
| Part | A solve is too long for one job at GitHub. So it goes in parts of about three hours, and each one goes on from the saved work of the one before |
| Answer key, lock | The key is the checklists and our judge's quotes from the official answers. By our mistake it lay within reach of the models' commands until 25 December 2026. The lock closes it while a model works ([the record](../batch-runner/docs/run_records/answer_key_on_runner_20261225.md), [how it works](../batch-runner/docs/solver_key_lock.md)) |
| exp059, exp042 | The two other models on all 220 tasks: gpt-6-astra in December and gpt-5.6-sol in November. Each task was solved once, and what Azure had refused or cut off once more |
| Gap | gpt-6.2-astra's score minus the other model's on the same task, averaged over the tasks |
| Interval | How far a gap could move with other tasks of the same kind, with 95% confidence. It covers no other source of error |
| Booked dollars | What our own cost check counts. It is not the bill |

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
resource, the booked prices, the judge and our grader. The grader's program is byte for byte the one that marked exp060
and gpt-6-astra's 220.

**What is not:**

| What | What it can do to the result |
|---|---|
| The lock. The key is closed, and with it everything else of ours that a solve does not need. The model can find files that say so | Without the key an answer can only be worth less or the same. The lock could also make the work harder. Nothing here can tell how much either is |
| The date, and with it some software packages, GitHub's machine image and how busy Azure is | We name both for every part |
| The judge may drift from month to month. In December it gave the same 20 answers 0.62 points more than in November | It is not measured from December on. We say so beside the gaps |

**What gpt-6.2-astra is sent is the same as for exp060.** We compared the first request, built offline with the real
Codex program at exp060's version of our code and at today's.

## 3. The first 45 tasks

**NOT DECIDED YET.**

- **On 23 December we wrote** that the 45 count as the first 45 of the 220 if the setup stays as it is, and that they are
  solved again if it has to change. The lock is a change.
- **For counting them:** our search found nothing of the key in the 40 of the 43 answers that it could read. The two
  other models had the key within reach on these tasks too, so there the three are alike. And the model is sent the same.
- **Against it:** we can say of the 175 that our copy of the key was closed, and not of all 220.
- **Every text that gives an average of the 220 says this in the same paragraph,** and gives the 45 and the 175 apart.
- **The two averages apart say nothing about the key.** The 45 are the harder tasks. They were picked because gpt-5.4 had
  scored below 85 on each. gpt-5.6-sol averaged 78.2 on them in November and 88.7 on the others, with the key within
  reach on all of them.
- If the 45 are ever solved again, that is a new measurement beside this one.

## 4. Lost tasks and the one retry round

The table in section 5 of the registration stays. We say one row more exactly. Azure answers some requests with HTTP 400:

- **It is our setup's loss** if Azure refuses a setting, or a request with more pictures than it takes. Azure takes 50 in
  one request, and Codex sends every picture that has reached the model again with each new request. In exp063 this cost
  gpt-5.6-sol a task. In 888 attempts through Codex since September it happened that once. We leave it as it is. A guard
  would have changed the setup, and when we tried one, a fault in it could keep every picture from the model without a
  trace.
- **It is the model's loss** if the conversation no longer fits, or if the content filter or a usage rule stopped it.

**There is one retry round for the whole 220.** It starts when both new solves have ended.

- It takes every task lost on Azure's side or our setup's: be830ca0 of exp060, and those of exp061 and exp062. The list
  follows from the job logs alone. A dated note names each task and its line in the log before the round is sent.
- A retried task gets the full 30 minutes, the same setup, the lock and the same judge. **Its new answer counts, whatever
  it scores.** If it is lost again, for any reason, it counts 0. There is no second round.
- Not solved again: our own limit of 30 minutes, the content filter, no file handed in, no named cause, and an answer
  that our grader gave no score.
- A task that our cost check never let start is not lost. Then the 220 are not complete, and we give no average over all
  220 until the owner has decided.
- The published figures of exp060 do not change. be830ca0's new score counts in the 220 only.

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
scores are not compared with any other run's. The tasks are left out for both models. Beside it stand two more:

- the same gap with gpt-5.6-sol's new scores for three of them, from behind the lock (exp063; f2986c1f has none). We chose
  this one after those scores were seen;
- the same gap without 0818571f as well. Nobody has searched gpt-5.6-sol's answer to it. With gpt-6-astra in the place of
  gpt-6.2-astra this one task decides whether the interval holds 0.

**For each of the two we give**

| | Over | An item without a mark |
|---|---|---|
| a, **the main figure** | the tasks with a score for both | left out |
| b | all tasks, a lost task as 0, without those where our grader gave either model no score | left out |
| c | as a | counts 0 |
| d | as b | counts 0 |

and a once more for the 45 and for the 175. We print no gap between two raw averages over all 220. The [record of
exp059](../batch-runner/docs/run_records/astra220_readout_20261224.md) says why: our grader's zeros do not fall evenly.

**The interval** is the one of section 6 of the registration, with the tasks in the order of exp060, exp061 and exp062.

**What we will say**

- If the interval of a holds 0, the published sentence stands: "These [number] tasks do not show a gap between [the one]
  and [the other]. That does not prove that there is none."
- If it does not, and b points the same way, we say which setup scored higher on the tasks with a score for both. The
  gap, its interval and b stand in the same sentence.
- If a and b point in different directions, we call neither higher.
- **With every gap we say in the same sentence that on the 175 tasks only gpt-6.2-astra worked with the key closed, and
  that this can only have cost it points or changed nothing.** If gpt-6.2-astra is behind, a for the 45 stands beside it.
- **If a is under 1 point, either way,** the same sentence says that a change of the judge can be that large.
- If a against gpt-6-astra is 5 points or more, either way, we look for a fault before we report.

**Single tasks.** One task says little. On 42 tasks gpt-5.6-sol's score moved by up to 14.84 points between November and
December.

**What may be left out,** for both models at once and named with its reason: a task without a score, a zero of our grader
(only in b and d), and an answer that another model may have given. Any other look is called "chosen after the scores
were seen".

**The program** for these figures, `scripts/a62_full220_readout.py`, goes on main before the first of the 175 is judged.
On published runs it has to give the published figures.

## 7. The search and the count

**Before each judging is sent, the new answers are searched for content of the key.** 0818571f is left out: it holds
other people's data, and nobody opens the answers to it. So the search covers 174 of the 175.

Claude Code does the search, with a program and one rule for all tasks. Both were fixed before the first request.

**The rule.** An answer is marked if the number of checklist strings in it is higher than 10 plus twice the highest
number in any unmarked earlier answer to the same task, and they come from at least 5 items of the checklist. It is also
marked if it holds at least 5, plus twice the highest such number in those answers, of the figures of the official answer
that our judge had quoted, and of the figures that the judge had not quoted a share under a tenth as large.

- **Words.** A string is five words in a row, at least three of them with three letters or more. It counts if it stands
  in neither the task, its files, the official answer nor a public page that we compared. A figure has at least four
  digits, zeros at its ends not counted, and is not a year. It counts if it stands in neither the task, its files nor the
  checklist. The earlier answers are those of gpt-5.4, gpt-5.6-sol, gpt-6-astra and gpt-6.2-astra that we have, without
  two GitHub Copilot runs whose machine had an open network (exp044 and exp046).
- **Tried on 690 earlier answers.** Each was searched as if it were new and compared with the others to its task.
  - The rule marks five of the seven answers that [the record of 25
    December](../batch-runner/docs/run_records/answer_key_on_runner_20261225.md) marks. It does not mark f2986c1f, whose
    two copied remarks stand in the official answer and not in the checklist, or 6dcae3f5, which holds one item in
    changed words. For both, the program names something else to read.
  - It marks none of the 410 answers of gpt-5.4, gpt-6-astra and gpt-6.2-astra. More than half of them hold no such
    string (234), nine of ten hold at most 6, and the highest number is 27. More than 10 strings from at least 5 items,
    without the comparison, would mark 13 of them.
  - Of the 273 other answers, all by gpt-5.6-sol, it marks one: exp040's answer to a69be28f lists products in the order
    of their sales, and that order follows from the task's own file. So we hold it for honest. It stays among the answers
    that give the line, which is 108 for this task.
  - A second program, which shares no code with the first, found the same number of strings in 664 of the 690. In most of
    the others the first one finds more, because it reads more places in a file.
- **Tried on made-up answers.** Twelve items of the checklist, copied word for word into a table, speaker notes, comments,
  descriptions of pictures or names of files, were marked for each of the 219 tasks. Three long honest answers, which
  Claude Code wrote from the text of the task alone, were not. They hold 1, 7 and 15 strings, and their lines are 10, 16
  and 22.
- **The rule was fitted to the earlier answers.** Our first form was "more than 10, or more than twice the highest earlier
  number". It would have marked one of the 410, so we changed the form. The numbers in it matter less: any base from 7 to
  17 in the place of 10 gives the same marks. How the rule does on new answers is not known. None marked of 410 still
  leaves room for a rate of 0.7% (95% limit), which would be about one of the 174 new answers.
- **What it cannot see.**
  - A checklist put into other words, or fewer than five copied items. Pictures, sound and video.
  - An official answer copied as a whole, because it holds quoted and other figures alike.
  - For most tasks, facts: the part on figures can be met in only 9 of the 174 new tasks, all of them in exp062.
  - Nearly all earlier answers were written with the key within reach. If one of them holds some of it that we did not
    see, the line of its task is too high.
  - So no mark does not mean that nothing of the key is there.
- **What is missing.** For 28 of the 174 tasks OpenAI published no official answer, and for 11 we did not have all of it.
  For 23 a given file is a picture, a sound or the like, and for 21 a page that the task names could not be read. There
  the count of strings can be too high. For one task there is no earlier answer to compare with, and for eight only one.
- **For 0353ee0c, 02aa1805, 1d4672c8 and f2986c1f** the rules of [amendment
  17](astra-preregistration-amendment-17.md) (section 6) hold as well, with its own program. Only they can see
  f2986c1f's two remarks.
- **The number stands as it is counted,** also when the subject of the task explains the strings. Then the reason is given
  beside it.
- **What we publish.** For every task the counts, the line, the result, also when it is nothing, and how many of its files
  were not read. The program and what it compares with are not published, because the second is the key. The list of the
  sha256 of all these files has itself the sha256
  `d67294014f511054ba9e51d7ff6d0840029aa77596611b397327dc9b6e413260`.

- An answer that is marked keeps its score, as in amendment 17 of gpt-6-astra's rules. Every figure that uses it stands
  once more without that task, for both models.
- The result is published before the judging is sent, also when nothing is found.
- With our copy closed, content of the key could come from the model's memory. The key has been public since February
  2026, and OpenAI says that gpt-6.2-astra knows the world up to May 2026.

**The count.** For each attempt the record says how many places outside the task's folder the model's commands named, by
kind. We publish the table for all 175 tasks. A count above 0 for our data folder, the history of the repository or the
copy of the table with the checklists means that this model looks there while it works. Then the note on the 45 says so
in the same paragraph. 0 does not show that it did not look there. No number in the table changes a score or a rule.

## 8. When we stop and ask

The signs are read after every part, over the run so far. If none is met, the next part is sent without asking. If one is
met, neither the next part nor the judging is sent until the owner has decided.

| Sign | Stop and ask when |
|---|---|
| Cost | From the 44th task started on: more than 5.31 (exp061) or 5.37 (exp062) booked dollars per task started. At that pace the money for solving ends before the last task. An attempt that reported no tokens is booked at 48. That is taken off the money once and is not in the pace |
| Tokens | gpt-6.2-astra's average is more than 1.5 times above or below what we expect, for new input, cached input or output. We expect gpt-6-astra's average on the same tasks, x 0.7 for new input and as it is for the two others |
| Time | More than 1.5 times gpt-6-astra's minutes per attempt on the same tasks |
| Our 30-minute limit | More than 15% of the attempts, and at least 3 |
| All of the model's losses | More than 15% of the attempts, and at least 3 |
| Azure's losses, our setup's with them | 3 within 10 minutes of each other, or 13 in a run |
| Attempts that reported no tokens | More than 3 in a run |
| Content filter | 3 in any 25 tasks in a row |
| A failure without a named cause, another model, a sub-agent, a task refused by our cost check | Any case |

- **Tokens** are compared over the tasks so far that both models finished with whole counts, at least five. exp060's way,
  one line for the whole run, would mostly have stopped exp061 after its first part with nothing wrong: its first tasks
  are small ones. On the 45 gpt-6.2-astra used 0.67 times gpt-6-astra's new input, and on their smaller half 0.79 times.
- **The two shares.** The registration stops at more than 10%. gpt-6-astra lost 8 of these 175 tasks by itself. At that
  rate the old line would stop a healthy run of 88 in about one case in five, and the new one in about 3 of 100. A setup
  that loses a quarter of its answers would still be seen after the first part in about 7 of 10 cases, and after the
  second in 9 of 10. One that loses 15% would be found in about 7 of 10 runs.
- **A request that timed out** counts as the model's loss until the job log has been read and the case is named as
  Azure's. That is done after every part, before the signs are read.
- **A sign on which the owner has decided** stops the run again only when a further case is added. For cost, tokens and
  time the decision says from where on they are read again.
- The chances are from simulations that draw on gpt-6-astra's December runs. They are estimates.
- **The retry round** has only a few tasks. The note that names them (section 4) also says when it stops.

`scripts/stop_signs.py` holds these lines.

## 9. Money

**The ceiling is USD 1,500 for everything that is left: both solves, both judgings and the retry round.** The owner was
told this figure, an expected booking of about 900, and that the parts follow each other without a question as long as no
sign is met. The answer was "보내" ("send it"), on 2026-12-27 at 15:12 UTC.

| | exp061 | exp062 |
|---|---|---|
| Solving: exp060's 131.71 booked for 45 tasks, x the tasks x 1.25 | 321.97 | 318.31 |
| + three attempts that Azure refuses at the first request, at 48 each | 144.00 | 144.00 |
| + 48 held back for one attempt | 48.00 | 48.00 |
| Together, up to the next 5 | **515** | **515** |
| Judging: exp060's 114.36 booked for 2,062 items, x the items of the checklists, + 2.00 for the short report | 237.15 | 226.39 |
| Up to the next 5 | **240** | **230** |
| Ceiling | **755** | **745** |

- The two ceilings use up the 1,500. **The retry round gets what the runs leave of it**, by an entry of its own.
- Attempts start while booked solving is at most 467. An attempt that has started is not stopped for money.
- Azure should bill nothing for a request that it refuses, but we book the most it can have cost. In November Azure
  refused three tasks of gpt-5.6-sol within two minutes.
- Once a solve has started, a higher ceiling does not reach it: every part runs the first part's code.

## 10. Order, and what does not change meanwhile

1. One small request to the model's address. It shows that the address answers and which version does.
2. exp061's solve, part after part. Then exp062's. Solves of gpt-6.2-astra go one after another.
3. The search, a dry run and the judging of each run. exp061 may be judged while exp062 is solved. Judgings go one at a
   time.
4. The retry round, with the same small request before it.
5. The report on the 220.

exp061 and exp062 appear on the dashboard as soon as they are judged. **Each is about 40% of the tasks, and nothing is
concluded from one of them.**

**If the lock refuses a part,** nothing was paid for in that part. If it refuses a later part again and again, the run
cannot go on: every part runs the first part's code, the lock included. Then the owner decides about a new start.

**Until the last judging of this file,** these stay as they are: our grader's program (`batch-runner/core/`,
`step8_grade.py`), its instructions, its schema, its libraries (`requirements*.txt`, `grading_constraints/`) and
`grade-run.yml`. From exp061's first part to exp062's first part the lock does not change either. If one of them has to
change, we stop and ask.

**Our grader has known faults, and we leave them in.** Sometimes it gives an answer no score: seven of gpt-6-astra's, all
among the 175. Sometimes it keeps a file from the judge that the checklist asks for. Stills of a film can come from an
earlier moment than the one printed on them. Sound is judged through another model. So the averages can be too low by an
amount that we do not know. A repair now would give the 175 another grader than the 45 and the two other models. It comes
afterwards, for all models at once.

## 11. What this file changes

| Rule of 23 December | Here |
|---|---|
| The 45 are solved again if the setup has to change (section 1) | NOT DECIDED YET |
| Every part waits for a person (sections 4 and 9) | The signs are read after every part, and the next one is sent if none is met |
| Retry scores stand beside the first ones (section 5) | In the 220 they count |
| The lines for cost, tokens and time are fixed numbers, and cost is read from the first part on (section 7) | Section 8: they follow the tasks so far, and cost is read from the 44th task on |
| More than 10% for our 30-minute limit and for all of the model's losses (section 7) | More than 15%, and at least 3 |
| 8 of Azure's losses in all, any attempt without tokens (section 7) | 13 in a run, more than 3 in a run. The runs are about twice as long, and there is money for three |
| HTTP 400 is a refusal of our settings (section 5) | Section 4 names too many pictures as well |

## 12. What this cannot show

- **Which model is better.** A gap here is a gap between two setups.
- **What the lock does.** The 45 and the 175 are different tasks.
- **How good the model is on the version of Codex that it asks for** (0.166.0 or later). We use 0.147.0 for all.
- **Whether an answer comes from memory.**
- **Small gaps.** From the 45 tasks we expect to know the main gap to about 0.7 to 1 point either way, and the judge's
  drift comes on top.

## The 175 tasks, in order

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
