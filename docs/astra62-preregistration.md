# gpt-6.2-astra on 45 tasks: pre-registration

Dated 2026-12-23. This file fixes the rules before gpt-6.2-astra has solved any task here. Once the run has started,
nothing in it changes. A later change is a new dated file that names this one.

**In short**

- gpt-6.2-astra solves 45 tasks of GDPval, OpenAI's public set of 220 work tasks. gpt-6-astra and gpt-5.6-sol solved the
  same 45 in December 2026. The new model is set up as gpt-6-astra was, and the same judge marks the answers.
- We report its score, its gap to the other two models, and what it used. This is a measurement. It has no pass mark.
- The run is `exp060_a62_head45`. The owner approved it on 2026-12-22, with a ceiling of USD 475 for solving and judging
  together (section 8).
- These 45 are a first step. The other 175 of the 220 tasks are not registered here. They need a registration, a
  ceiling and a yes of their own. So does a second try of lost tasks.

**Words used here**

| Word | Meaning |
|---|---|
| Codex | A command-line program. The model works through it: it reads and writes files and runs commands. |
| Codex entry | What Codex knows about one model: its name, its context window, its effort levels and its instructions. |
| Solve | The model works on a task and hands in files. |
| Judge | gpt-5.6-sol. It reads the files and marks every item of the task's checklist (a *rubric item*). |
| Score | The points a task got, as a percentage of the points on the items that got a mark. |
| Part | One GitHub job of a run. It solves for 170 minutes, finishes the task it is on and saves its work. |
| Sub-agent | A helper session that the model can start by itself. |
| Short report | A text about the finished run. gpt-5.6-sol writes it before the answers are published. |
| Dry run | The judging workflow without any request to a model. It checks the files, the approval and the money. It is free. |
| Booked dollars | What our own cost check counts: Azure's list price plus 5%, and the worst case where a request does not report its tokens. The bill should be lower. |

Where this file says "as for gpt-6-astra", the rule is in `docs/astra-preregistration.md` and its amendments 1 to 12.
Amendment 13 adds the rule for time-outs in section 5. It comes in a pull request of its own.

## 1. The question

**What does gpt-6.2-astra score on these 45 tasks when it is run and judged the way gpt-6-astra was?**

The answer has five parts:

1. the average over the tasks that have a score;
2. the average over all 45, where a task without a score counts 0;
3. the gap to gpt-6-astra and to gpt-5.6-sol, each with a 95% interval (section 6);
4. tokens, minutes and booked dollars per task;
5. every task that was lost, and why (section 5).

What we do with it:

- **If the setup works and stays as it is**, the 45 count as the first 45 of the 220. Their token use then sets the
  ceiling to ask for the other 175.
- **If the setup has to change**, the 45 are solved again, with a registration, a ceiling and a yes of their own. The
  first results stay public.
- **The score alone** starts nothing and stops nothing. If it is far from gpt-6-astra's, we look for a fault first
  (section 7).

## 2. What it cannot answer

- **What the model scores on all 220 tasks.** These 45 are harder than the rest. They were picked because gpt-5.4 had
  scored below 85 on each of them. In November gpt-5.6-sol averaged 78.2 on them, and 88.7 on the 168 other tasks for
  which it has a score.
- **Which model is better.** On the tasks with a score for both, a gap is known only to about 2 to 3 points either way.
  A true gap has to be about 3 to 4 points before we would see it four times out of five. Over all 45 tasks these
  figures are about 6 to 7 and 9 to 10, because one lost task moves that average by almost 2 points.
- **How good the model is without Codex, or on a newer Codex.** We measure both together, on one version.
- **Whether it can hear.** No sound reaches the model. One of the 45 tasks, 4b894ae3, comes with audio files. The other
  two models did not hear them either.
- **Whether it should become our default model.** That needs a rule fixed in advance, and this file has none.

## 3. The tasks

The 20 tasks of `exp048_astra_head20`, then the 25 of `exp050_astra_ext25`, in the order of those runs. The list is at
the end of this file. gpt-5.6-sol solved the same tasks in `exp049_sol_ctl20` and `exp051_sol_ctl25`. How they were
picked is in `docs/astra-preregistration.md`, section 4.

- Rubric items: 2,167 (977 + 1,190).
- Digest of the list, which `sol_batch_controls.RUNS` pins:
  `431445866c61a815b0562268ad7324d68580ecc24c1732a2c873c27eb7b0ea71`.
- sha256 of the ids joined by newlines: `cb3415511bbc88431ae5fe5d4aa1689d6ec352c5c92cd552891d92de91754ed1`.

## 4. What is the same, and what is not

**The same as for gpt-6-astra:**

| What | Setting |
|---|---|
| Program | Codex 0.147.0 through Azure AI Foundry, with the same GitHub workflow |
| Reasoning effort | max, asked for in every request |
| Context window | 1,000,000 tokens asked for, 1,050,000 in the model's Codex entry |
| Time | 30 minutes (1,800 seconds) per attempt |
| Prompt | The same words. No self-check |
| Sub-agents | The Codex entry file lists one model, so a sub-agent on another model is refused |
| Azure deployment | Global Standard, the same limits per minute and the same content filter |
| Judge | gpt-5.6-sol at effort max, with the same instructions, checklists and file renderer |
| Booking | List price plus 5%, with the same rules for long requests and for requests that are cut off |

**Not the same:**

| What | What it can do to the result | What we do |
|---|---|---|
| The Azure region (below) | Answers may come faster or slower, and Azure may fail more or less often | Minutes, time-outs and Azure's faults are reported apart |
| The date. gpt-6-astra's answers were made and judged between 18 and 20 December | The judge may drift. From November to December it gave the same 20 answers of gpt-5.6-sol 0.62 points more on average | We say so beside the gap. The interval does not cover it |
| The age of our Codex. gpt-6.2-astra's entry asks for 0.166.0 or later, gpt-6-astra's for 0.153.0 | The old version may hold the newer model back more | We say so beside the gap |
| What Codex sends. Each model gets its own instructions. The tools are the same, apart from the line that names the model in the sub-agent tool's description | Part of a gap may come from the instructions | They count as part of the model, as for gpt-6-astra |
| The price. Per token, gpt-6.2-astra costs 20% less for new input and output and 60% less for cached input | It costs less even if it uses as much | We compare tokens and minutes, not only dollars |
| Every part waits for a person (section 9) | None that we know of. Every task starts a new session | |
| Two rules for lost tasks (section 5): a request that got no answer in time, and a refusal of our own settings or sign-in | Nothing in the December figures. None of those losses ended that way | Amendment 13 gives gpt-6-astra the first rule too. The second is new, because this Azure resource is new to us |

So a gap here is a gap between two setups. It does not isolate the model.

**The Azure region.** gpt-6.2-astra runs on a second Azure resource, in the East US region. The other models, the judge
included, stay on our first one. That one is in East US 2, where Microsoft does not offer gpt-6.2-astra
([region table](https://learn.microsoft.com/en-us/azure/foundry/foundry-models/concepts/models-sold-directly-by-azure-region-availability),
read 2026-12-23). With Global Standard, Azure may handle a request in any region where it runs the model. So the region
says where our resource is, not where an answer was computed. This repository is public, so we do not name the resource
or its address.

## 5. Lost tasks and second tries

A task is lost when it ends without a score. It then counts 0 in every average over all 45.

| How it ended | Whose loss | Solved again later? |
|---|---|---|
| Azure or the connection failed: an HTTP 5xx or 408 error, a refusal for rate or capacity (429, or "high demand"), a broken connection, or "request timed out" before our own limit | Azure's | Once |
| Our setup failed: Codex or the GitHub machine did not start or ran out of memory, or Azure refused our settings or our sign-in (HTTP 400, 401, 403 or 404) | Counted with Azure's | Once |
| It reached our own limit of 30 minutes. The log says "the Codex turn exceeded 1800 seconds and was interrupted" | The model's | No |
| The content filter stopped it | The model's | No |
| It handed in no file | The model's | No |
| It failed, and the job log names none of these causes | The model's | No |
| Our cost check did not let it start | Nobody's. It is not an attempt | Not by a retry run. It needs a new run with a yes of its own |
| The judge could mark none of its items | The judge's | No. A new judging needs a yes of its own |

**"Request timed out".** Codex writes these words when a request gets no answer in time. This can happen long before our
limit. It is a fault of Azure or of the connection, not of the model. HTTP 408 is Azure's own reply that the operation
timed out. Our records file "request timed out" under the same word as our own limit, `timeout`. So each such task is
looked up:

- If it ended on one of these messages before 1,800 seconds, it is Azure's loss.
- If it reached 1,800 seconds, it is the model's.
- Each case that counts as Azure's is named with its task, its GitHub run and its line in the job log. A time-out that
  is not named counts as the model's.
- Our script for reading a run counts every time-out as the model's until it is given these names. So it gets them
  before it reads exp060.

The owner decided this on 2026-12-22 for two tasks of gpt-6-astra that had ended on "request timed out", and was told
that gpt-6.2-astra gets the same rule. The owner was not asked about HTTP 408. That it belongs here is our reading. For
gpt-6.2-astra the rule is fixed before the first answer exists.

**During the run**, a task is started again only if Azure refused it for rate or if the attempt never began. It gets at
most four attempts. If our cost check stops it before the fourth, it is still Azure's loss.

**After the run**, a retry run may solve each of Azure's losses once more, with the full 30 minutes, the same setup and
the same judge. It is not registered here. In the figures of this file its scores are shown beside the first ones, not
in their place. The registration of the 220 says how they count there.

## 6. How the scores are compared

The other two models' scores are the ones published in December:

| Model | Runs | Tasks with a score | Average of those | Average over all 45 |
|---|---|---|---|---|
| gpt-6-astra | exp048, exp050 | 43 | 80.06 | 76.50 |
| gpt-5.6-sol | exp049, exp051 | 44 | 78.07 | 76.34 |

gpt-6-astra's own retry run may later score the two tasks it lost. That is shown beside these figures, not in their
place.

**The gap.** For each task, take gpt-6.2-astra's score minus the other model's. The gap is the average of these
differences. **The main figure is the gap to gpt-6-astra on the tasks that have a score for both.** Three more are
always shown with it:

- the gap over all 45 tasks, where a lost task counts 0;
- both of these again, with every rubric item that got no mark counted as 0.

The same four are given against gpt-5.6-sol.

**The interval.** It shows how far the gap could move with other tasks of the same kind. We draw as many tasks from the
list as it has, repeats allowed, and take the average of their differences. We do this 100,000 times and sort the
averages. The 95% interval runs from the 2,500th smallest to the 2,500th largest. The draws are made as for gpt-6-astra:
for each gap a fresh `random.Random(20261217)` of Python and one `randrange(n)` per draw, over the tasks in the order of
the list.

**What we will say.** If the interval of the main figure includes 0, we say that these 45 tasks do not show a gap. That
does not prove that there is none. If it does not include 0, we say which setup scored higher on the tasks that have a
score for both, and give the gap over all 45 in the same sentence. If these two gaps point in different directions, we
call neither setup higher. We say nothing about the 220.

**Why four figures.** In December the choice mattered. gpt-6-astra minus gpt-5.6-sol was:

| Over | Gap | 95% interval |
|---|---|---|
| the 42 tasks with a score for both | +1.32 | -1.68 to +4.12 |
| all 45 tasks | +0.17 | -6.25 to +6.61 |
| the 42 tasks, items without a mark as 0 | +2.55 | -0.96 to +6.25 |
| all 45 tasks, items without a mark as 0 | +1.32 | -5.42 to +8.09 |

Most of the step from the first line to the third comes from one task, a73fbc98. There 34 of the 63 items of
gpt-5.6-sol's answer got no mark.

**A single task says little.** gpt-5.6-sol solved these tasks in November and again in December. On the 44 with both
scores, the average moved by 0.19 points. Half of the tasks moved by 2.7 points or less, and one by 33.

The script that computes these figures goes on main before exp060 is judged. On December's scores it must give the
figures above.

## 7. When we stop and ask

After each part, these signs are read over the run so far. If one of them is met, neither the next part nor the judging
is sent until the owner has decided. The saved work stays.

**The choice is then to go on or to stop.** More money does not reach a solve that has started: every part runs the
code of the first one, its ceiling included. A higher ceiling needs a new run with its own registration.

| Sign | Stop and ask when | Why there |
|---|---|---|
| Cost | More than 5.71 booked dollars per task started | At that pace the 45 tasks book 257, and above 257 no attempt starts (section 8) |
| Tokens per task | New input outside 54,035 to 121,579, cached input outside 762,210 to 1,714,973, or output outside 26,901 to 60,527 | 1.5 times gpt-6-astra's average on these tasks, either way |
| Time | More than 17 minutes per attempt on average | 1.5 times gpt-6-astra's 11.5 |
| Our 30-minute limit | More than 10% of the attempts reach it | As for gpt-6-astra |
| All of the model's losses | More than 10% of the attempts | A broken setup shows here first |
| A failure for which the job log names no cause | Any case | As for gpt-6-astra. It counts as the model's |
| Azure's losses | 3 within 10 minutes of each other, or 8 in all | The first is as for gpt-6-astra. The budget plans for 5 |
| Content filter | 3 in any 25 tasks in a row | As for gpt-6-astra |
| Another model answered | Any case | As for gpt-6-astra |
| A sub-agent started | Any case | It books 48, and its tokens reach none of our records |
| An attempt reported no tokens | Any case | It books 48 too. There is room for one booking of 48, not for two (section 8) |
| Our cost check refused a task | Any case | It then refuses every later task too, so this sign saves none of them. They count 0, and a retry run cannot take them. What can still wait is the judging |

- **Cost and tokens are read as averages.** One request that is cut off, by Azure or by our own limit, books about 7. So
  a single failure looks like an expensive task.
- **Where we read them.** Outcomes and dollars are in the job log. The tokens and minutes of every task are in the work
  that each part saves on Hugging Face, and after the last part in the published answers. A change of model is only in
  the part's own record, which GitHub keeps for 30 days. That record is downloaded, with the owner's yes, before
  anything more is sent.
- **Another model.** The dated name gpt-6.2-astra-2026-11-17 is the model itself. Codex reports a change of model only
  if Azure's reply names one, and none of December's records has such a report. So no report does not prove that
  gpt-6.2-astra answered every request.
- **The window.** If Codex reports another context window than 1,000,000 tokens, no further attempt starts. The later
  tasks are then lost, as with the cost check.
- **No part is cancelled while it runs.** Its work would not be saved, and its last attempt would not be booked. So a
  sign can be three hours old before we act on it. A part should book about 60 dollars.

**One check reads the score.** If gpt-6.2-astra's average is 5 points or more above or below gpt-6-astra's, on the tasks
with a score for both, we look for a fault in the files and the tool calls before we report. The line is the same in
both directions, so that the check favours no model.

## 8. Money

**The ceiling is USD 475: 305 for solving and 170 for judging.** The owner was told these figures, an expected booking
of about 300, and that every part waits to be checked. The answer was "보내" ("send it"), on 2026-12-22 at 16:56 UTC. Both
registries carry the approval.

| Step | Booked dollars |
|---|---|
| gpt-6-astra's tokens on the same 45 tasks, at gpt-6.2-astra's prices | 136.17 |
| Five requests that are cut off, at 6.708 each | 33.54 |
| Expected solving, 3.77 per task | 169.71 |
| x 1.5, because nobody has measured this model's token use on our tasks | 254.57 |
| + 48 held back for one attempt | 302.57, so **305** |
| Judging: 0.06559 per rubric item x 2,167 items x 1.15 + 2.00 for the short report | 165.45, so **170** |

Where the figures come from:

- **Tokens.** gpt-6-astra used 81,053 new input, 1,143,315 cached input and 40,352 output tokens per task (exp048 and
  exp050). gpt-6.2-astra's booked prices per million are 10.50, 0.42 and 42.00.
- **Cut-off requests.** If Azure or our own limit ends a request before it reports its tokens, we book the most it can
  have cost. gpt-6-astra had two of these on the 45 tasks. At gpt-6.2-astra's prices they book 6.708 on average. We plan
  for five. Two are too few to plan on, and gpt-6-astra's later runs, which have no report yet, give us reason to expect
  more.
- **Judging.** The judgings of exp048 and exp050 booked 133.34 for the 43 tasks they scored, which have 2,033 items.

How the ceiling works:

- **It is checked before an attempt, not during it.** New attempts start only while booked solving is at most 257. An
  attempt that has started is not stopped for money. Once the check refuses a task, it refuses every later one too, and
  the run publishes what it has at once.
- **Two kinds of attempt book much more than others.** One that reports no tokens books 48, and each sub-agent books 48.
  gpt-6-astra had neither on these tasks. At the expected pace there is room for one of them, not for two. Above 4.75
  per task there is no room even for one.
- **An attempt also books 48 if Azure refuses its first request**, for rate (HTTP 429) or because it is busy, although
  Azure should bill nothing for that. After a refusal for rate the task is tried up to four times, so one task can book
  192. If that is the first task, only 19 of the 45 start at the expected pace. In November Azure refused 3 of
  gpt-5.6-sol's 220 tasks at the first request, all within a few minutes.
- **If Azure refused every request**, for example because it does not take effort max from this model, six attempts
  would start and book 288, although Azure should bill nothing for them. The other tasks would be refused, and a new
  start would need a new yes.
- **Judging is checked before every request.** If it reaches the ceiling, it stops and publishes no score.

## 9. Order

1. **One or two small requests to the new address**, in a pull request of its own. They show that our sign-in works,
   which model answers, and that Azure takes effort max from it.
2. **The change that sends this model's solves to the new address**, also in a pull request of its own. It changes
   `batch-run.yml`, so it is merged while no solve is under way. Without it the requests would go to our first resource,
   which does not have this model, and every refused attempt would book 48. No part of exp060 is sent before both of
   these steps are done.
3. **The first part.** It is the first real test of the whole path: effort max, the files and the tool calls.
   gpt-6-astra had a paid check and a run of five tasks for this. Here the first part takes their place.
4. **The wait.** The run file sets `relay_max_runs: 0`. So a part saves its work and then refuses to send the next one.
   GitHub shows it in red. It is the wait only if the step "Retrigger relay run" says "Max relay runs reached (0)".
5. **The signs of section 7 are read.** Then a person sends the next part. The head of
   `batch-runner/experiments/exp060_a62_head45.yaml` says how. At gpt-6-astra's pace there are three parts.
6. **The last part publishes the answers** in a dataset on Hugging Face, as for every run.
7. **The signs are read once more. Then a dry run of the judging, then the judging.** It takes about 10.5 hours and does
   not wait in between.

**Every part is sent once**, and only when no other part of exp060 is queued or running. Nothing in our code stops a
second copy. Both copies would solve the same tasks, and the money of one of them would be missing from our count. A
second first part would count from zero.

**Any other red part is not the wait.**

- GitHub put it on a machine outside Azure. The workflow has then sent it again by itself, so we send nothing.
- It stopped before it began to solve. It booked nothing, so it is sent again.
- Anything else is a fault, and what the part spent may be missing from our count. Nothing is sent until the owner has
  decided.

**A solve of another model may run at the same time.** gpt-6-astra's runs go one after another (amendment 9, section 4),
so that its deployment serves one of them at a time. gpt-6.2-astra has a deployment and limits of its own. So exp060 may
solve while a run of gpt-6-astra or gpt-5.6-sol solves. The workflow allows it: `batch-run.yml` sets no limit on runs at
the same time, and every run has its own dataset, saved work and cost record. For exp060 this replaces the sentence "No
two solves run at once" in amendment 10 (section 5) and amendment 12 (section 6). Between the other runs it stays.

These still go one at a time:

- **Solves of gpt-6.2-astra.**
- **Judgings.** They all use gpt-5.6-sol's deployment. So exp060's judging waits for its turn, and it does not run
  beside a solve of gpt-5.6-sol.

**`batch-run.yml` must not change while a solve is under way.** A part refuses to start if that file has changed since
the first part. So a change waits until the last part of every running solve has started.

## 10. What was known when this was written

- **The other two models' scores** on all 45 tasks (section 6). No answer of gpt-6.2-astra existed, so nothing here was
  fitted to one.
- **gpt-6-astra's later runs**, on the other 175 tasks, are under way and have no report yet. They shaped three things
  here: the five cut-off requests (section 8), the line of 8 for Azure's losses (section 7), and the rule for "request
  timed out" (section 5). The owner decided that rule after tasks of those runs had ended this way. Their counts are
  left out. They come with gpt-6-astra's own results.
- **The judge is one of the three models.** It could favour its own answers. In December a second judge, gpt-6.3-astra,
  marked both models' answers to 11 of these tasks as well. It gave gpt-6-astra's answers 2.54 points less than
  gpt-5.6-sol had given them, and gpt-5.6-sol's own answers 3.07 less (amendment 7). So gpt-5.6-sol was half a point
  kinder to its own answers. Favour would look like that, but 11 tasks are far too few to tell.
- **Each task is solved once.** Nothing fixes the model's choices, so a second solve would give another answer.
- **What Azure accepts from this model is not known.** Offline tests with the real Codex program show what it sends:
  effort max in every request, and the same tools as for gpt-6-astra. They cannot show what Azure answers.
- **A run keeps no raw replies.** gpt-6-astra's paid check kept Azure's replies, which name the model and the effort.
  This run has no such check. So we know which effort was asked for, and not which one Azure says it used.

## The 45 tasks, in order

```
b7a5912e-0e63-41f5-8c22-9cdb8f46ab01
1752cb53-5983-46b6-92ee-58ac85a11283
a46d5cd2-55fe-48fa-a4c6-6aaf6b9991b5
90edba97-74f0-425a-8ff6-8b93182eb7cb
be830ca0-b352-4658-a5bd-57139d6780ba
b1a79ce1-86b0-41fb-97dc-9206dfd7b044
76d10872-9ffa-4ede-83ee-e0f1ec5e2b8d
0ec25916-1b5c-4bfe-93d3-4e103d860f3a
46b34f78-6c06-4416-87e2-77b6d8b20ce9
ce864f41-8584-49ba-b24f-9c9104b47bf0
b39a5aa7-cd1b-47ad-b249-90afd22f8f21
ab81b076-e5d8-473a-9bdb-7ea7c38f6ebc
bf68f2ad-eac5-490a-adec-d847eb45bd6f
4de6a529-4f61-41a1-b2dc-64951ba03457
6a900a40-8d2b-4064-a5b1-13a60bc173d8
6974adea-8326-43fa-8187-2724b15d9546
ee09d943-5a11-430a-b7a2-971b4e9b01b5
045aba2e-4093-42aa-ab7f-159cc538278c
575f8679-b4c1-47a2-8e96-d570d4ed9269
19403010-3e5c-494e-a6d3-13594e99f6af
76418a2c-a3c0-4894-b89d-2493369135d9
87da214f-fd92-4c58-9854-f4d0d10adce0
4520f882-715a-482d-8e87-1cb3cbdfe975
11dcc268-cb07-4d3a-a184-c6d7a19349bc
c44e9b62-7cd8-4f72-8ad9-f8fbddb94083
4b894ae3-1f23-4560-b13d-07ed1132074e
7bbfcfe9-132d-4194-82bb-d6f29d001b01
0fad6023-767b-42c1-a1b3-027cd4f583cb
27e8912c-8bd5-44ba-ad87-64066ea05264
a4a9195c-5ebe-4b8d-a0c2-4a6b7a49da8b
f9f82549-fdde-4462-aff8-e70fba5b8c66
bb863dd9-31c2-4f64-911a-ce11f457143b
83d10b06-26d1-4636-a32c-23f92c57f30b
a74ead3b-f67d-4b1c-9116-f6bb81b29d4f
7d7fc9a7-21a7-4b83-906f-416dea5ad04f
61f546a8-c374-467f-95cc-d0d9b5656eb6
c2e8f271-7858-412f-b460-472463ad81d9
a73fbc98-90d4-4134-a54f-2b1d0c838791
c6269101-fdc8-4602-b345-eac7597c0c81
c7d83f01-2874-4876-b7fd-52582ec99e1a
4c18ebae-dfaa-4b76-b10c-61fcdf26734c
b5d2e6f1-62a2-433a-bcdd-95b260cdd860
b3573f20-5d3e-4954-948f-9461fda693d2
6dcae3f5-bf1c-48e0-8b4b-23e6486a934c
ec591973-04d5-48c0-981c-1ab2fcec2dc1
```
